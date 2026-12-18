const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const app = express();
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const STORE_PATH = path.join(DATA_DIR, 'vt-store.json');
const PORT = Number(process.env.PORT) || 3000;
const MAPPLS_TOKEN = process.env.MAPPLS_ACCESS_TOKEN || 'oggqjtedwcvuqeuylaldmmpaauqupyuakduc';

app.set('trust proxy', 1);
app.use(express.json({ limit: '512kb' }));

const LEAD_RATE_WINDOW_MS = 10 * 60 * 1000;
const LEAD_RATE_MAX = 40;
const leadRateBuckets = new Map();

function checkLeadRateLimit(ip) {
  const key = String(ip || 'unknown').slice(0, 64);
  const now = Date.now();
  if (leadRateBuckets.size > 2000) {
    for (const [k, entry] of leadRateBuckets.entries()) {
      if (now - entry.start > LEAD_RATE_WINDOW_MS) leadRateBuckets.delete(k);
    }
  }
  const cur = leadRateBuckets.get(key);
  if (!cur || now - cur.start > LEAD_RATE_WINDOW_MS) {
    leadRateBuckets.set(key, { start: now, count: 1 });
    return true;
  }
  if (cur.count >= LEAD_RATE_MAX) return false;
  cur.count += 1;
  return true;
}

const ALLOWED_SERVICE_MODES = new Set([
  'road',
  'courier',
  'air',
  'sea',
  'rail',
  'warehouse',
  'callback',
]);

app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

// Block access to server/config/data internals
app.use((req, res, next) => {
  const forbidden = ['/server.js', '/package.json', '/package-lock.json', '/.env', '/.env.example'];
  if (forbidden.includes(req.path) || req.path.startsWith('/data')) {
    return res.status(404).send('Not found');
  }
  next();
});

function readStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { profiles: {}, assignments: {}, tracking: {}, lrs: {}, leads: {} };
    }
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8'));
    return {
      profiles: parsed.profiles || {},
      assignments: parsed.assignments || {},
      tracking: parsed.tracking || {},
      lrs: parsed.lrs || {},
      leads: parsed.leads || {},
    };
  } catch {
    return { profiles: {}, assignments: {}, tracking: {}, lrs: {}, leads: {} };
  }
}

function writeStore(store) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
}

function cleanStr(v, max = 240) {
  return String(v ?? '').trim().slice(0, max);
}

function cleanDigits(v) {
  return String(v ?? '').replace(/\D/g, '');
}

function cleanEmail(v) {
  return String(v ?? '').trim().toLowerCase().slice(0, 160);
}

function validId(v) {
  return /^[a-zA-Z0-9_-]{3,80}$/.test(String(v || ''));
}

function parseMapplsRev(data) {
  const r = data && (data.results?.[0] || data.result || data);
  if (!r || typeof r !== 'object') return null;
  const address = String(
    r.formatted_address
    || r.formattedAddress
    || [r.houseNumber, r.street, r.subLocality, r.locality, r.city || r.district, r.state, r.pincode]
      .filter(Boolean)
      .join(', ')
  ).trim();
  if (!address) return null;
  const shortParts = [r.subLocality || r.locality || r.street, r.city || r.district].filter(Boolean);
  return {
    address,
    shortPlace: shortParts.join(', ') || address,
    locality: r.subLocality || r.locality || '',
    city: r.city || r.district || '',
    state: r.state || '',
    source: 'mappls',
  };
}

app.get('/api/reverse-geocode', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'Invalid coordinates' });
  }
  try {
    const mapplsUrl = `https://apis.mappls.com/advancedmaps/v1/${MAPPLS_TOKEN}/rev_geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`;
    const r = await fetch(mapplsUrl);
    if (r.ok) {
      const data = await r.json();
      const parsed = parseMapplsRev(data);
      if (parsed) return res.json(parsed);
    }
  } catch {
    /* Fall through to Photon reverse geocode */
  }
  try {
    const photonUrl = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
    const r = await fetch(photonUrl);
    if (r.ok) {
      const data = await r.json();
      const p = data?.features?.[0]?.properties;
      if (p) {
        const address = [p.name, p.street, p.district || p.suburb, p.city || p.town || p.village, p.state, p.postcode].filter(Boolean).join(', ');
        const shortPlace = [p.name || p.district || p.suburb, p.city || p.town || p.village || p.state].filter(Boolean).join(', ');
        if (address) {
          return res.json({
            address,
            shortPlace: shortPlace || address,
            locality: p.district || p.suburb || p.name || '',
            city: p.city || p.town || p.village || '',
            state: p.state || '',
            source: 'fallback',
          });
        }
      }
    }
  } catch {
    /* ignore */
  }
  res.json({
    address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    shortPlace: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    locality: '',
    city: '',
    state: '',
    source: 'gps',
  });
});

app.post('/api/profiles/manual', (req, res) => {
  const name = cleanStr(req.body?.name, 80);
  const phone = cleanDigits(req.body?.phone);
  const email = cleanEmail(req.body?.email);
  const role = 'customer';

  if (name.length < 2) return res.status(400).json({ error: 'Enter a valid name.' });
  if (!/^\d{10}$/.test(phone)) return res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email ID.' });
  if (email === 'mdevarajofficial@gmail.com' || phone === '6363655596') {
    return res.status(403).json({ error: 'Admin accounts must sign in using Continue with Google.' });
  }

  const store = readStore();
  const list = Object.values(store.profiles);
  const existing = list.find((p) => p.email === email || p.phone === phone);
  if (existing) {
    if (existing.email !== email || existing.phone !== phone) {
      return res.status(409).json({
        error: 'An account already exists with this mobile or email. Enter both your saved email and mobile number to sign in.',
      });
    }
    return res.json({ ok: true, existing: true, profile: { ...existing, role: 'customer' } });
  }

  const uid = `manual_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const profile = {
    uid,
    name,
    displayName: name,
    phone,
    email,
    role,
    vehicleNumber: '',
    detailsLocked: true,
    authMode: 'manual',
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
  store.profiles[uid] = profile;
  writeStore(store);
  res.json({ ok: true, existing: false, profile });
});

app.post('/api/profiles/sync', (req, res) => {
  const uid = cleanStr(req.body?.uid, 128);
  const email = cleanEmail(req.body?.email);
  const phone = cleanDigits(req.body?.phone);
  const name = cleanStr(req.body?.name || req.body?.displayName, 80);
  const role = req.body?.role === 'driver' ? 'driver' : (req.body?.role === 'admin' ? 'admin' : 'customer');
  const vehicleNumber = cleanStr(req.body?.vehicleNumber, 24).toUpperCase();
  if (!validId(uid)) return res.status(400).json({ error: 'Invalid profile id' });

  const store = readStore();
  const prev = store.profiles[uid] || {};
  const locked = prev.detailsLocked === true;
  store.profiles[uid] = {
    uid,
    name: locked ? (prev.name || name) : (name || prev.name || ''),
    displayName: locked ? (prev.displayName || name) : (name || prev.displayName || ''),
    phone: locked ? (prev.phone || phone) : (phone || prev.phone || ''),
    email: locked ? (prev.email || email) : (email || prev.email || ''),
    role: locked ? (prev.role || role) : role,
    vehicleNumber: vehicleNumber || prev.vehicleNumber || '',
    detailsLocked: Boolean(req.body?.detailsLocked || prev.detailsLocked),
    authMode: prev.authMode || cleanStr(req.body?.authMode || 'google', 20),
    createdAtMs: prev.createdAtMs || Date.now(),
    updatedAtMs: Date.now(),
  };
  writeStore(store);
  res.json({ ok: true, profile: store.profiles[uid] });
});

app.get('/api/profiles/lookup', (req, res) => {
  const q = cleanStr(req.query.q, 160);
  const qEmail = q.toLowerCase();
  const qPhone = cleanDigits(q);
  if (!qEmail && !qPhone) return res.json({ profile: null });
  const store = readStore();
  const match = Object.values(store.profiles).find((p) => (
    (qEmail && p.email === qEmail) || (qPhone.length === 10 && p.phone === qPhone)
  )) || null;
  res.json({ profile: match });
});

app.get('/api/profiles/partners', (req, res) => {
  const store = readStore();
  const partners = Object.values(store.profiles)
    .filter((p) => p.role === 'driver')
    .sort((a, b) => Number(b.updatedAtMs || 0) - Number(a.updatedAtMs || 0));
  res.json({ partners });
});

app.post('/api/assignments/:leadId', (req, res) => {
  const leadId = req.params.leadId;
  if (!validId(leadId)) return res.status(400).json({ error: 'Invalid lead id' });
  const b = req.body || {};
  const driverEmail = cleanEmail(b.assignedDriverEmail);
  const driverPhone = cleanDigits(b.assignedDriverPhone);
  const vehicleNumber = cleanStr(b.assignedVehicleNumber, 28).toUpperCase();
  if (!driverEmail && !/^\d{10}$/.test(driverPhone)) {
    return res.status(400).json({ error: 'Enter driver email ID or 10-digit phone number.' });
  }
  if (vehicleNumber.length < 4) {
    return res.status(400).json({ error: 'Enter a valid vehicle number.' });
  }
  const store = readStore();
  const prev = store.assignments[leadId] || {};
  const record = {
    ...prev,
    leadId,
    loadId: cleanStr(b.loadId, 80) || prev.loadId || '',
    assignedDriverUid: cleanStr(b.assignedDriverUid, 128) || prev.assignedDriverUid || '',
    assignedDriverName: cleanStr(b.assignedDriverName, 80) || prev.assignedDriverName || 'Assigned Driver',
    assignedDriverPhone: driverPhone || prev.assignedDriverPhone || '',
    assignedDriverEmail: driverEmail || prev.assignedDriverEmail || '',
    assignedDriverDlNumber: cleanStr(b.assignedDriverDlNumber, 40).toUpperCase() || prev.assignedDriverDlNumber || '',
    assignedVehicleNumber: vehicleNumber,
    quoteAmount: b.quoteAmount != null && b.quoteAmount !== '' ? Number(b.quoteAmount) : (prev.quoteAmount ?? null),
    loadingLocation: cleanStr(b.loadingLocation, 240) || prev.loadingLocation || '',
    unloadingLocation: cleanStr(b.unloadingLocation, 240) || prev.unloadingLocation || '',
    pickupAddress: cleanStr(b.pickupAddress, 320) || prev.pickupAddress || '',
    dropAddress: cleanStr(b.dropAddress, 320) || prev.dropAddress || '',
    pickupLat: Number.isFinite(Number(b.pickupLat)) ? Number(b.pickupLat) : (prev.pickupLat ?? null),
    pickupLng: Number.isFinite(Number(b.pickupLng)) ? Number(b.pickupLng) : (prev.pickupLng ?? null),
    dropLat: Number.isFinite(Number(b.dropLat)) ? Number(b.dropLat) : (prev.dropLat ?? null),
    dropLng: Number.isFinite(Number(b.dropLng)) ? Number(b.dropLng) : (prev.dropLng ?? null),
    distanceKm: b.distanceKm != null ? Number(b.distanceKm) : (prev.distanceKm ?? null),
    travelTime: cleanStr(b.travelTime, 60) || prev.travelTime || '',
    sizeFeet: cleanStr(b.sizeFeet, 20) || prev.sizeFeet || '',
    bodyType: cleanStr(b.bodyType, 30) || prev.bodyType || '',
    tonnage: cleanStr(b.tonnage, 20) || prev.tonnage || '',
    vehicleName: cleanStr(b.vehicleName, 80) || prev.vehicleName || '',
    contactPhone: cleanDigits(b.contactPhone) || prev.contactPhone || '',
    customerName: cleanStr(b.customerName, 80) || prev.customerName || '',
    customerEmail: cleanEmail(b.customerEmail) || prev.customerEmail || '',
    posterUid: cleanStr(b.posterUid, 128) || prev.posterUid || '',
    customerUid: cleanStr(b.customerUid, 128) || prev.customerUid || '',
    serviceMode: cleanStr(b.serviceMode, 24) || prev.serviceMode || 'road',
    subService: cleanStr(b.subService, 40) || prev.subService || '',
    trackingCode: cleanStr(b.trackingCode, 32).toUpperCase() || prev.trackingCode || '',
    booked: true,
    status: 'booked',
    assignedAtMs: prev.assignedAtMs || Date.now(),
    updatedAtMs: Date.now(),
  };
  store.assignments[leadId] = record;
  writeStore(store);
  res.json({ ok: true, assignment: record });
});

app.delete('/api/assignments/:leadId', (req, res) => {
  const leadId = req.params.leadId;
  if (!validId(leadId)) return res.status(400).json({ error: 'Invalid lead id' });
  const store = readStore();
  delete store.assignments[leadId];
  delete store.tracking[leadId];
  delete store.lrs[leadId];
  writeStore(store);
  res.json({ ok: true });
});

app.post('/api/tracking/:leadId', (req, res) => {
  const leadId = req.params.leadId;
  if (!validId(leadId)) return res.status(400).json({ error: 'Invalid lead id' });
  const b = req.body || {};
  const lat = b.driverLat != null ? Number(b.driverLat) : null;
  const lng = b.driverLng != null ? Number(b.driverLng) : null;
  if (lat != null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) {
    return res.status(400).json({ error: 'Invalid latitude' });
  }
  if (lng != null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) {
    return res.status(400).json({ error: 'Invalid longitude' });
  }
  const now = Date.now();
  const store = readStore();
  const prev = store.tracking[leadId] || {};
  const nextPct = Number.isFinite(Number(b.tripProgressPct))
    ? Math.max(0, Math.min(100, Math.round(Number(b.tripProgressPct))))
    : (prev.tripProgressPct ?? 0);
  const nextAddress = b.driverAddress != null ? cleanStr(b.driverAddress, 360) : (prev.driverAddress || '');
  const nextShortPlace = b.driverShortPlace != null ? cleanStr(b.driverShortPlace, 180) : (prev.driverShortPlace || '');
  const source = b.source === 'admin' ? 'admin' : (prev.trackingSource || 'driver');
  const prevHistory = Array.isArray(prev.trackingHistory) ? prev.trackingHistory : [];
  const nextHistory = Array.isArray(b.trackingHistory)
    ? b.trackingHistory.slice(-15).map((h) => ({
      pct: Math.max(0, Math.min(100, Math.round(Number(h?.pct || 0)))),
      address: cleanStr(h?.address, 360),
      updatedAtMs: Number(h?.updatedAtMs || now),
      by: cleanStr(h?.by, 32) || source,
    }))
    : (nextAddress || Number.isFinite(Number(b.tripProgressPct))
      ? [
        ...prevHistory.filter((h) => !(h.address === nextAddress && h.pct === nextPct)),
        { pct: nextPct, address: nextAddress || nextShortPlace, updatedAtMs: now, by: source },
      ].slice(-15)
      : prevHistory);

  const next = {
    ...prev,
    leadId,
    driverLat: lat ?? prev.driverLat ?? null,
    driverLng: lng ?? prev.driverLng ?? null,
    driverAddress: nextAddress,
    driverShortPlace: nextShortPlace,
    driverTrackingEnabled: typeof b.driverTrackingEnabled === 'boolean' ? b.driverTrackingEnabled : Boolean(prev.driverTrackingEnabled),
    tripProgressPct: nextPct,
    tripPhase: cleanStr(b.tripPhase, 40) || prev.tripPhase || 'assigned',
    tripStatusLabel: cleanStr(b.tripStatusLabel, 140) || prev.tripStatusLabel || '',
    remainingKm: Number.isFinite(Number(b.remainingKm)) ? Number(b.remainingKm) : (prev.remainingKm ?? null),
    trackingSource: source,
    manualTrackingUpdatedAtMs: source === 'admin' ? now : (prev.manualTrackingUpdatedAtMs || 0),
    driverLocationUpdatedAtMs: now,
    trackingHistory: nextHistory,
  };
  store.tracking[leadId] = next;
  writeStore(store);
  res.json({ ok: true, tracking: next });
});

app.post('/api/lrs/:leadId', (req, res) => {
  const leadId = req.params.leadId;
  if (!validId(leadId)) return res.status(400).json({ error: 'Invalid lead id' });
  const b = req.body || {};
  if (!cleanStr(b.lrNo, 60)) return res.status(400).json({ error: 'LR number is required.' });
  const items = Array.isArray(b.items) ? b.items.slice(0, 25).map((item, idx) => ({
    srNo: cleanStr(item?.srNo ?? (idx + 1), 16),
    description: cleanStr(item?.description, 240),
    packagingType: cleanStr(item?.packagingType, 120),
    articles: cleanStr(item?.articles, 40),
    weight: cleanStr(item?.weight, 40),
    freightRate: cleanStr(item?.freightRate, 40),
    freightAmount: cleanStr(item?.freightAmount, 40),
  })) : [];
  const store = readStore();
  const lr = {
    leadId,
    loadId: cleanStr(b.loadId, 80),
    lrDate: cleanStr(b.lrDate, 40),
    lrNo: cleanStr(b.lrNo, 60),
    vehicleNo: cleanStr(b.vehicleNo, 40).toUpperCase(),
    transportMode: cleanStr(b.transportMode || 'By Road', 40),
    from: cleanStr(b.from, 160),
    to: cleanStr(b.to, 160),
    deliveryType: cleanStr(b.deliveryType, 60),
    paymentStatus: cleanStr(b.paymentStatus, 60),
    freightToBeBilled: cleanStr(b.freightToBeBilled, 80),
    consignor: {
      name: cleanStr(b.consignor?.name, 140),
      gstNo: cleanStr(b.consignor?.gstNo, 40).toUpperCase(),
      address: cleanStr(b.consignor?.address, 360),
      eWayBillNo: cleanStr(b.consignor?.eWayBillNo, 60),
      invoiceNo: cleanStr(b.consignor?.invoiceNo, 60),
      phoneNo: cleanStr(b.consignor?.phoneNo, 40),
    },
    consignee: {
      name: cleanStr(b.consignee?.name, 140),
      gstNo: cleanStr(b.consignee?.gstNo, 40).toUpperCase(),
      phoneNo: cleanStr(b.consignee?.phoneNo, 40),
      address: cleanStr(b.consignee?.address, 360),
    },
    items,
    totals: {
      articles: cleanStr(b.totals?.articles, 40),
      weight: cleanStr(b.totals?.weight, 40),
      freight: cleanStr(b.totals?.freight, 40),
    },
    insured: Boolean(b.insured),
    insuranceCompany: cleanStr(b.insuranceCompany, 120),
    insuranceAmount: cleanStr(b.insuranceAmount, 60),
    insurancePolicyNo: cleanStr(b.insurancePolicyNo, 80),
    sentToCustomer: true,
    sentAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
  store.lrs[leadId] = lr;
  writeStore(store);
  res.json({ ok: true, lr });
});

function makeTrackingCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let out = 'VT-';
  for (let i = 0; i < 6; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function boundedNum(v, min, max) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

app.post('/api/leads', (req, res) => {
  if (!checkLeadRateLimit(req.ip)) {
    return res.status(429).json({ error: 'Too many requests. Please wait a few minutes or call 91132 65599.' });
  }
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const rawMode = cleanStr(b.serviceMode || 'road', 24).toLowerCase();
  const serviceMode = ALLOWED_SERVICE_MODES.has(rawMode) ? rawMode : 'road';
  const contactPhone = cleanDigits(b.contactPhone);
  if (!/^\d{10}$/.test(contactPhone)) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }

  const loadingLocation = cleanStr(b.loadingLocation, 240);
  const unloadingLocation = cleanStr(b.unloadingLocation, 240);
  if (serviceMode !== 'callback' && loadingLocation.length < 2) {
    return res.status(400).json({ error: 'Please enter a pickup or origin location.' });
  }
  if (['road', 'courier', 'air', 'sea', 'rail'].includes(serviceMode) && unloadingLocation.length < 2) {
    return res.status(400).json({ error: 'Please enter a delivery or destination location.' });
  }

  const store = readStore();
  const fsId = validId(b.firestoreLeadId) ? cleanStr(b.firestoreLeadId, 80) : '';
  const id = fsId || `lead_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const rawCode = cleanStr(b.trackingCode, 24).toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const trackingCode = /^VT-[A-Z0-9]{4,12}$/.test(rawCode) ? rawCode : makeTrackingCode();
  const now = Date.now();
  const prev = store.leads[id] || {};

  const record = {
    ...prev,
    id,
    loadId: validId(b.loadId) ? cleanStr(b.loadId, 80) : (prev.loadId || trackingCode),
    trackingCode: prev.trackingCode || trackingCode,
    serviceMode,
    subService: cleanStr(b.subService, 48),
    loadingLocation: loadingLocation || (serviceMode === 'callback' ? 'Callback Request' : ''),
    unloadingLocation: unloadingLocation || (serviceMode === 'warehouse' ? (cleanStr(b.subService, 48) || 'Warehousing / 3PL') : (serviceMode === 'callback' ? 'Rate Discussion' : '')),
    pickupAddress: cleanStr(b.pickupAddress || loadingLocation, 320),
    dropAddress: cleanStr(b.dropAddress || unloadingLocation, 320),
    pickupLat: boundedNum(b.pickupLat, -90, 90),
    pickupLng: boundedNum(b.pickupLng, -180, 180),
    dropLat: boundedNum(b.dropLat, -90, 90),
    dropLng: boundedNum(b.dropLng, -180, 180),
    distanceKm: boundedNum(b.distanceKm, 0, 30000),
    durationSec: boundedNum(b.durationSec, 0, 10000000),
    travelTime: cleanStr(b.travelTime, 60),
    sizeFeet: cleanStr(b.sizeFeet, 24),
    bodyType: cleanStr(b.bodyType, 32),
    vehicleName: cleanStr(b.vehicleName, 80),
    tonnage: boundedNum(b.tonnage, 0, 50000) ?? cleanStr(b.tonnage, 20),
    weightKg: boundedNum(b.weightKg, 0, 50000000),
    containerType: cleanStr(b.containerType, 40),
    packages: cleanStr(b.packages, 40),
    commodity: cleanStr(b.commodity, 120),
    pickupDate: cleanStr(b.pickupDate, 32),
    cargoSummary: cleanStr(b.cargoSummary, 240),
    customerNotes: cleanStr(b.notes, 400),
    estimatedPriceLow: boundedNum(b.estimatedPriceLow, 0, 100000000),
    estimatedPriceHigh: boundedNum(b.estimatedPriceHigh, 0, 100000000),
    contactPhone,
    customerName: cleanStr(b.contactName || b.customerName, 80),
    companyName: cleanStr(b.companyName, 120),
    customerEmail: cleanEmail(b.email || b.customerEmail),
    posterUid: cleanStr(b.posterUid, 128) || null,
    customerUid: cleanStr(b.customerUid, 128) || null,
    source: cleanStr(b.source || 'web-platform', 48),
    booked: Boolean(prev.booked),
    status: prev.status || 'searching',
    createdAtMs: prev.createdAtMs || now,
    updatedAtMs: now,
  };

  store.leads[id] = record;
  writeStore(store);
  res.json({
    ok: true,
    id: record.id,
    trackingCode: record.trackingCode,
    createdAtMs: record.createdAtMs,
  });
});

function buildSafeTrackItem(id, lead, assign, track, lr) {
  const from = lead?.loadingLocation || assign?.loadingLocation || lr?.from || '';
  const to = lead?.unloadingLocation || assign?.unloadingLocation || lr?.to || '';
  const pct = Number.isFinite(Number(track?.tripProgressPct))
    ? Math.max(0, Math.min(100, Math.round(Number(track.tripProgressPct))))
    : (assign?.booked ? 10 : 5);
  let stage = 'Quote Requested';
  if (pct >= 100 || track?.tripPhase === 'reached') stage = 'Delivered / Reached';
  else if (pct >= 75) stage = 'Approaching Destination';
  else if (pct >= 25 || track?.driverAddress) stage = 'In Transit';
  else if (assign?.assignedVehicleNumber) stage = 'Vehicle Assigned';
  else if (assign?.booked || lead?.booked) stage = 'Booking Confirmed';

  const history = Array.isArray(track?.trackingHistory)
    ? track.trackingHistory.slice(-4).reverse().map((h) => ({
      pct: Math.max(0, Math.min(100, Math.round(Number(h?.pct || 0)))),
      address: cleanStr(h?.address, 220),
      updatedAtMs: Number(h?.updatedAtMs || 0),
    }))
    : [];

  return {
    id,
    trackingCode: lead?.trackingCode || assign?.trackingCode || lead?.loadId || id,
    serviceMode: lead?.serviceMode || assign?.serviceMode || 'road',
    subService: lead?.subService || assign?.subService || '',
    from: cleanStr(from, 160),
    to: cleanStr(to, 160),
    stage,
    statusLabel: cleanStr(track?.tripStatusLabel, 140) || stage,
    pct,
    currentAddress: cleanStr(track?.driverAddress || track?.driverShortPlace, 240),
    vehicleNumber: cleanStr(assign?.assignedVehicleNumber || lr?.vehicleNo, 28).toUpperCase(),
    distanceKm: lead?.distanceKm ?? assign?.distanceKm ?? null,
    travelTime: cleanStr(lead?.travelTime || assign?.travelTime, 60),
    cargoSummary: cleanStr(lead?.cargoSummary, 160),
    hasLr: Boolean(lr?.lrNo),
    lrNo: cleanStr(lr?.lrNo, 48),
    createdAtMs: Number(lead?.createdAtMs || assign?.assignedAtMs || lr?.sentAtMs || 0),
    updatedAtMs: Number(track?.driverLocationUpdatedAtMs || assign?.updatedAtMs || lead?.updatedAtMs || lr?.updatedAtMs || 0),
    checkpoints: history,
  };
}

app.get('/api/track', (req, res) => {
  const rawQ = cleanStr(req.query.q, 64);
  if (rawQ.length < 4) {
    return res.status(400).json({ error: 'Enter a Tracking ID, LR number, or 10-digit mobile number.' });
  }
  const qUpper = rawQ.toUpperCase();
  const qDigits = cleanDigits(rawQ);
  const store = readStore();

  const ids = new Set([
    ...Object.keys(store.leads),
    ...Object.keys(store.assignments),
    ...Object.keys(store.lrs),
  ]);

  const matches = [];
  ids.forEach((id) => {
    const lead = store.leads[id];
    const assign = store.assignments[id];
    const track = store.tracking[id];
    const lr = store.lrs[id];
    if (lead?.status === 'deleted') return;

    const codeMatch = [
      id,
      lead?.loadId,
      lead?.trackingCode,
      assign?.loadId,
      assign?.trackingCode,
      lr?.lrNo,
    ].some((val) => val && String(val).trim().toUpperCase() === qUpper);

    const phoneMatch = qDigits.length === 10 && [
      lead?.contactPhone,
      assign?.contactPhone,
    ].some((p) => cleanDigits(p) === qDigits);

    if (codeMatch || phoneMatch) {
      matches.push(buildSafeTrackItem(id, lead, assign, track, lr));
    }
  });

  matches.sort((a, b) => (b.createdAtMs || b.updatedAtMs) - (a.createdAtMs || a.updatedAtMs));
  res.json({ ok: true, results: matches.slice(0, 5) });
});

app.get('/api/state', (req, res) => {
  const store = readStore();
  res.json({
    assignments: store.assignments,
    tracking: store.tracking,
    lrs: store.lrs,
    leads: store.leads,
  });
});

app.get('/firebase-config.json', (req, res) => {
  const configPath = path.join(ROOT_DIR, 'firebase-config.json');
  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const config = JSON.parse(raw);
    if (process.env.FIREBASE_API_KEY) {
      config.apiKey = process.env.FIREBASE_API_KEY;
    }
    res.json(config);
  } catch {
    res.status(500).json({ error: 'Unable to load Firebase config' });
  }
});

// Mirror firebase.json rewrites
const REWRITES = {
  '/about': 'about.html',
  '/book-truck-online': 'book-truck-online.html',
  '/transporters': 'routes.html',
  '/transporters.html': 'routes.html',
  '/truck-types': 'truck-types.html',
  '/verify-truck': 'index.html',
  '/verify-truck.html': 'index.html',
  '/profile': 'profile.html',
  '/routes': 'routes.html',
  '/load-market': 'index.html',
  '/load-market.html': 'index.html',
  '/app': 'index.html',
  '/vip': 'index.html',
  '/vip.html': 'index.html',
  '/services': 'index.html',
  '/track': 'index.html',
};

Object.entries(REWRITES).forEach(([route, target]) => {
  app.get(route, (req, res) => {
    res.sendFile(path.join(ROOT_DIR, target));
  });
});

app.use((req, res, next) => {
  if (req.path.endsWith('.apk')) {
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="Load-Market.apk"');
  }
  next();
});

app.use(express.static(ROOT_DIR, {
  dotfiles: 'ignore',
  setHeaders(res, filePath) {
    if (/\.(html|css|js)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

app.use((req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Verified Trucks server running on http://0.0.0.0:${PORT}`);
});
