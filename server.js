const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');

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
      return { profiles: {}, assignments: {}, tracking: {}, lrs: {}, leads: {}, billingSettings: null, invoices: {}, invoiceSeq: 1 };
    }
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8'));
    return {
      profiles: parsed.profiles || {},
      assignments: parsed.assignments || {},
      tracking: parsed.tracking || {},
      lrs: parsed.lrs || {},
      leads: parsed.leads || {},
      billingSettings: parsed.billingSettings || null,
      invoices: parsed.invoices || {},
      invoiceSeq: Number.isFinite(Number(parsed.invoiceSeq)) && Number(parsed.invoiceSeq) >= 1 ? Math.floor(Number(parsed.invoiceSeq)) : 1,
    };
  } catch {
    return { profiles: {}, assignments: {}, tracking: {}, lrs: {}, leads: {}, billingSettings: null, invoices: {}, invoiceSeq: 1 };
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
    hsnCode: cleanStr(item?.hsnCode, 32),
    description: cleanStr(item?.description, 240),
    packagingType: cleanStr(item?.packagingType, 120),
    articles: cleanStr(item?.articles, 40),
    weight: cleanStr(item?.weight, 40),
    freightRate: cleanStr(item?.freightRate, 40),
    freightAmount: cleanStr(item?.freightAmount, 40),
  })) : [];
  const snapRaw = b.sellerSnapshot && typeof b.sellerSnapshot === 'object' ? b.sellerSnapshot : null;
  const sellerSnapshot = snapRaw ? {
    companyName: cleanStr(snapRaw.companyName, 140),
    logoUrl: safeLogoUrl(snapRaw.logoUrl),
    address: cleanStr(snapRaw.address, 420),
    cin: cleanStr(snapRaw.cin, 32).toUpperCase(),
    pan: cleanStr(snapRaw.pan, 16).toUpperCase(),
    gstin: cleanStr(snapRaw.gstin, 20).toUpperCase(),
    udyam: cleanStr(snapRaw.udyam, 40).toUpperCase(),
    phone: cleanStr(snapRaw.phone, 80),
    email: cleanEmail(snapRaw.email),
  } : null;
  const store = readStore();
  const lr = {
    leadId,
    loadId: cleanStr(b.loadId, 80),
    lrDate: cleanStr(b.lrDate, 40),
    lrNo: cleanStr(b.lrNo, 60),
    vehicleNo: cleanStr(b.vehicleNo, 40).toUpperCase(),
    copyCode: cleanStr(b.copyCode || 'A', 6).toUpperCase(),
    pageLabel: cleanStr(b.pageLabel || '1 of 1', 20),
    otpNote: cleanStr(b.otpNote, 80),
    transportMode: cleanStr(b.transportMode || 'By Road', 40),
    from: cleanStr(b.from, 160),
    to: cleanStr(b.to, 160),
    deliveryType: cleanStr(b.deliveryType, 60),
    paymentStatus: cleanStr(b.paymentStatus, 60),
    toPay: cleanStr(b.toPay || 'No', 12),
    eWayBillNo: cleanStr(b.eWayBillNo || b.consignor?.eWayBillNo, 60),
    eWayBillDate: cleanStr(b.eWayBillDate, 40),
    eWayBillExpiry: cleanStr(b.eWayBillExpiry, 40),
    invoiceNo: cleanStr(b.invoiceNo || b.consignor?.invoiceNo, 60),
    invoiceDate: cleanStr(b.invoiceDate, 40),
    invoiceAmount: cleanStr(b.invoiceAmount, 40),
    deliveryAt: cleanStr(b.deliveryAt, 400),
    freightToBeBilled: cleanStr(b.freightToBeBilled, 80),
    sellerSnapshot,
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

// ================= GST BILLING & PAYMENT COLLECTION =================
const ADMIN_EMAILS_SET = new Set(['mdevarajofficial@gmail.com']);

const DEFAULT_BILLING_SETTINGS = {
  companyName: 'Nivinnya Transport and Logistics',
  tradeName: 'Verified Trucks',
  tagline: 'PTL & FTL Road Freight Specialists',
  logoUrl: '/assets/logo-128.png',
  gstin: '29GJUPD9836C1ZL',
  pan: 'GJUPD9836C',
  udyam: 'UDYAM-KR-02-0125116',
  cin: '',
  address: '170/7, No 15, 2nd Floor, JS Building, JS Layout, Sarjapur Road, Attibele',
  city: 'Bengaluru',
  state: 'Karnataka',
  stateCode: '29',
  pincode: '562107',
  phone: '9113265599, 6363655596',
  email: 'nivinnyatransportandlogistics@gmail.com',
  website: 'https://verifiedtrucks.com',
  invoicePrefix: 'NVL/26-27/',
  nextSeq: 1,
  defaultHsnSac: '996511',
  defaultGstRate: 5,
  defaultDueDays: 15,
  defaultTerms: '1. Payment due as per due date mentioned above.\n2. Interest @ 18% p.a. may be charged on overdue invoices.\n3. Goods carried at owner’s risk unless insured.\n4. Subject to Bengaluru jurisdiction only.',
  bankName: '',
  accountName: 'Nivinnya Transport and Logistics',
  accountNumber: '',
  ifsc: '',
  branch: '',
  upiId: '',
  upiPayeeName: 'Nivinnya Transport and Logistics',
  signatureLabel: 'Authorized Signatory',
};

function getFirebaseApiKey() {
  if (process.env.FIREBASE_API_KEY) return process.env.FIREBASE_API_KEY;
  try {
    const raw = fs.readFileSync(path.join(ROOT_DIR, 'firebase-config.json'), 'utf-8');
    const cfg = JSON.parse(raw);
    return cfg.apiKey || '';
  } catch {
    return '';
  }
}

async function verifyFirebaseIdToken(idToken) {
  const apiKey = getFirebaseApiKey();
  if (!apiKey || !idToken || typeof idToken !== 'string' || idToken.length > 4096) return null;
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!resp.ok) return null;
  const data = await resp.json();
  const user = data?.users?.[0];
  if (!user || !user.email) return null;
  return {
    uid: String(user.localId || ''),
    email: String(user.email || '').trim().toLowerCase(),
    emailVerified: user.emailVerified !== false,
  };
}

async function requireAdminAuth(req, res, next) {
  try {
    const header = String(req.headers.authorization || '');
    const m = header.match(/^Bearer\s+(.+)$/i);
    if (!m) {
      return res.status(401).json({ error: 'Admin sign-in required. Please sign in with your authorized Google account.' });
    }
    const verified = await verifyFirebaseIdToken(m[1].trim());
    if (!verified || !verified.emailVerified) {
      return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    }
    if (!ADMIN_EMAILS_SET.has(verified.email)) {
      return res.status(403).json({ error: 'Only authorized admin accounts can manage GST billing.' });
    }
    req.adminUser = verified;
    return next();
  } catch {
    return res.status(503).json({ error: 'Unable to verify admin sign-in right now. Please try again.' });
  }
}

function safeLogoUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(s) && s.length <= 220000) {
    return s;
  }
  if (s.startsWith('/') && !s.startsWith('//') && s.length <= 240 && !/[<>"']/.test(s)) {
    return s;
  }
  try {
    const parsed = new URL(s);
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && s.length <= 500) {
      return parsed.toString();
    }
  } catch {
    /* ignore */
  }
  return '';
}

function safeWebsiteUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const parsed = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    /* ignore */
  }
  return '';
}

function getEffectiveBillingSettings(store) {
  const saved = store.billingSettings && typeof store.billingSettings === 'object' ? store.billingSettings : {};
  return {
    ...DEFAULT_BILLING_SETTINGS,
    ...saved,
    nextSeq: Number.isFinite(Number(saved.nextSeq)) && Number(saved.nextSeq) >= 1
      ? Math.floor(Number(saved.nextSeq))
      : (store.invoiceSeq || 1),
  };
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

const ALLOWED_GST_RATES = new Set([0, 5, 12, 18, 28]);
const ALLOWED_PAY_METHODS = new Set(['UPI', 'NEFT / RTGS', 'IMPS', 'Bank Transfer', 'Cash', 'Cheque', 'Card']);

function computeInvoice(raw, fallbackSettings) {
  const supplyType = raw.supplyType === 'inter' ? 'inter' : 'intra';
  const reverseCharge = Boolean(raw.reverseCharge);

  const rawItems = Array.isArray(raw.items) ? raw.items.slice(0, 40) : [];
  const items = rawItems.map((it, idx) => {
    const qty = Math.max(0, Math.min(1000000, Number(it?.qty) || 0));
    const rate = Math.max(0, Math.min(100000000, Number(it?.rate) || 0));
    const gross = round2(qty * rate);
    const discount = Math.max(0, Math.min(gross, Number(it?.discount) || 0));
    const taxableValue = round2(Math.max(0, gross - discount));
    const parsedRate = Number(it?.gstRate);
    const gstRate = ALLOWED_GST_RATES.has(parsedRate) ? parsedRate : Number(fallbackSettings.defaultGstRate || 5);
    const cgstRate = supplyType === 'intra' ? round2(gstRate / 2) : 0;
    const sgstRate = supplyType === 'intra' ? round2(gstRate / 2) : 0;
    const igstRate = supplyType === 'inter' ? gstRate : 0;
    const cgstAmt = supplyType === 'intra' ? round2((taxableValue * cgstRate) / 100) : 0;
    const sgstAmt = supplyType === 'intra' ? round2((taxableValue * sgstRate) / 100) : 0;
    const igstAmt = supplyType === 'inter' ? round2((taxableValue * igstRate) / 100) : 0;
    const lineTax = round2(cgstAmt + sgstAmt + igstAmt);
    const lineTotal = reverseCharge ? taxableValue : round2(taxableValue + lineTax);
    return {
      srNo: idx + 1,
      description: cleanStr(it?.description, 240),
      hsnSac: cleanStr(it?.hsnSac || fallbackSettings.defaultHsnSac || '996511', 20),
      qty,
      unit: cleanStr(it?.unit || 'Trip', 20),
      rate,
      discount,
      gstRate,
      taxableValue,
      cgstRate,
      cgstAmt,
      sgstRate,
      sgstAmt,
      igstRate,
      igstAmt,
      lineTax,
      lineTotal,
    };
  }).filter((it) => it.description || it.taxableValue > 0);

  const extraLabel = cleanStr(raw.extraChargeLabel, 80);
  const extraAmount = round2(Math.max(0, Math.min(100000000, Number(raw.extraChargeAmount) || 0)));

  const subtotal = round2(items.reduce((s, it) => s + round2(it.qty * it.rate), 0));
  const totalDiscount = round2(items.reduce((s, it) => s + it.discount, 0));
  const itemsTaxable = round2(items.reduce((s, it) => s + it.taxableValue, 0));
  const extraGstRate = extraAmount > 0 && items.length ? items[0].gstRate : (ALLOWED_GST_RATES.has(Number(fallbackSettings.defaultGstRate)) ? Number(fallbackSettings.defaultGstRate) : 5);
  const extraCgst = extraAmount > 0 && supplyType === 'intra' ? round2((extraAmount * (extraGstRate / 2)) / 100) : 0;
  const extraSgst = extraAmount > 0 && supplyType === 'intra' ? round2((extraAmount * (extraGstRate / 2)) / 100) : 0;
  const extraIgst = extraAmount > 0 && supplyType === 'inter' ? round2((extraAmount * extraGstRate) / 100) : 0;

  const taxableTotal = round2(itemsTaxable + extraAmount);
  const cgstTotal = round2(items.reduce((s, it) => s + it.cgstAmt, 0) + extraCgst);
  const sgstTotal = round2(items.reduce((s, it) => s + it.sgstAmt, 0) + extraSgst);
  const igstTotal = round2(items.reduce((s, it) => s + it.igstAmt, 0) + extraIgst);
  const taxTotal = round2(cgstTotal + sgstTotal + igstTotal);

  const preRoundTotal = reverseCharge ? taxableTotal : round2(taxableTotal + taxTotal);
  const grandTotal = Math.round(preRoundTotal);
  const roundOff = round2(grandTotal - preRoundTotal);

  const payments = Array.isArray(raw.payments)
    ? raw.payments.slice(0, 100).map((p) => ({
      id: validId(p?.id) ? String(p.id) : `pay_${crypto.randomBytes(6).toString('hex')}`,
      amount: round2(Math.max(0, Number(p?.amount) || 0)),
      date: cleanStr(p?.date, 20) || new Date().toISOString().slice(0, 10),
      method: ALLOWED_PAY_METHODS.has(p?.method) ? p.method : 'UPI',
      reference: cleanStr(p?.reference, 80),
      notes: cleanStr(p?.notes, 200),
      createdAtMs: Number(p?.createdAtMs) || Date.now(),
    })).filter((p) => p.amount > 0)
    : [];

  const paidAmount = round2(payments.reduce((s, p) => s + p.amount, 0));
  const balanceDue = round2(Math.max(0, grandTotal - paidAmount));
  let paymentStatus = 'unpaid';
  if (grandTotal > 0 && balanceDue <= 0.01) paymentStatus = 'paid';
  else if (paidAmount > 0 && balanceDue > 0.01) paymentStatus = 'partial';

  return {
    items,
    extraChargeLabel: extraLabel,
    extraChargeAmount: extraAmount,
    supplyType,
    reverseCharge,
    subtotal,
    totalDiscount,
    taxableTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    taxTotal,
    preRoundTotal,
    roundOff,
    grandTotal,
    payments,
    paidAmount,
    balanceDue,
    paymentStatus,
  };
}

function buildUpiLink(settings, invoice) {
  const upiId = cleanStr(settings?.upiId, 100);
  if (!upiId || !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(upiId)) return '';
  const pn = cleanStr(settings?.upiPayeeName || settings?.companyName || 'Verified Trucks', 60);
  const am = Number(invoice?.balanceDue || 0) > 0 ? Number(invoice.balanceDue).toFixed(2) : '';
  const tn = cleanStr(`Invoice ${invoice?.invoiceNo || ''}`, 48);
  const params = new URLSearchParams();
  params.set('pa', upiId);
  params.set('pn', pn);
  if (am) params.set('am', am);
  params.set('cu', 'INR');
  if (tn) params.set('tn', tn);
  return `upi://pay?${params.toString()}`;
}

async function makeUpiQrDataUrl(upiLink) {
  if (!upiLink) return '';
  try {
    return await QRCode.toDataURL(upiLink, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b1f3a', light: '#ffffff' },
    });
  } catch {
    return '';
  }
}

function sanitizeCompanySnapshot(s) {
  return {
    companyName: cleanStr(s?.companyName, 140) || DEFAULT_BILLING_SETTINGS.companyName,
    tradeName: cleanStr(s?.tradeName, 100),
    tagline: cleanStr(s?.tagline, 120),
    logoUrl: safeLogoUrl(s?.logoUrl),
    gstin: cleanStr(s?.gstin, 20).toUpperCase(),
    pan: cleanStr(s?.pan, 16).toUpperCase(),
    udyam: cleanStr(s?.udyam, 40).toUpperCase(),
    cin: cleanStr(s?.cin, 32).toUpperCase(),
    address: cleanStr(s?.address, 360),
    city: cleanStr(s?.city, 80),
    state: cleanStr(s?.state, 80),
    stateCode: cleanStr(s?.stateCode, 4),
    pincode: cleanDigits(s?.pincode).slice(0, 6),
    phone: cleanStr(s?.phone, 80),
    email: cleanEmail(s?.email),
    website: safeWebsiteUrl(s?.website),
    bankName: cleanStr(s?.bankName, 100),
    accountName: cleanStr(s?.accountName, 120),
    accountNumber: cleanStr(s?.accountNumber, 40),
    ifsc: cleanStr(s?.ifsc, 20).toUpperCase(),
    branch: cleanStr(s?.branch, 100),
    upiId: cleanStr(s?.upiId, 100),
    upiPayeeName: cleanStr(s?.upiPayeeName || s?.companyName, 80),
    signatureLabel: cleanStr(s?.signatureLabel || 'Authorized Signatory', 80),
  };
}

function safeEqualHex(a, b) {
  const s1 = String(a || '');
  const s2 = String(b || '');
  if (!s1 || s1.length !== s2.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(s1, 'utf8'), Buffer.from(s2, 'utf8'));
  } catch {
    return false;
  }
}

app.get('/api/billing/settings', requireAdminAuth, (req, res) => {
  const store = readStore();
  res.json({ ok: true, settings: getEffectiveBillingSettings(store) });
});

app.post('/api/billing/settings', requireAdminAuth, (req, res) => {
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const companyName = cleanStr(b.companyName, 140);
  if (companyName.length < 2) {
    return res.status(400).json({ error: 'Company legal name is required.' });
  }
  const gstin = cleanStr(b.gstin, 20).toUpperCase();
  if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) {
    return res.status(400).json({ error: 'GSTIN must be 15 alphanumeric characters (or leave blank).' });
  }
  const upiId = cleanStr(b.upiId, 100);
  if (upiId && !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(upiId)) {
    return res.status(400).json({ error: 'Enter a valid UPI ID (example: business@upi) or leave blank.' });
  }

  const store = readStore();
  const prev = getEffectiveBillingSettings(store);
  const nextSeq = Number.isFinite(Number(b.nextSeq)) && Number(b.nextSeq) >= 1
    ? Math.floor(Number(b.nextSeq))
    : prev.nextSeq;
  const gstRateNum = Number(b.defaultGstRate);
  const defaultGstRate = ALLOWED_GST_RATES.has(gstRateNum) ? gstRateNum : prev.defaultGstRate;
  const defaultDueDays = Math.max(0, Math.min(365, Math.floor(Number(b.defaultDueDays ?? prev.defaultDueDays) || 0)));

  const settings = {
    ...sanitizeCompanySnapshot(b),
    invoicePrefix: cleanStr(b.invoicePrefix, 32) || 'INV/',
    nextSeq,
    defaultHsnSac: cleanStr(b.defaultHsnSac, 20) || '996511',
    defaultGstRate,
    defaultDueDays,
    defaultTerms: cleanStr(b.defaultTerms, 1200),
    updatedAtMs: Date.now(),
    updatedBy: req.adminUser.email,
  };
  store.billingSettings = settings;
  store.invoiceSeq = nextSeq;
  writeStore(store);
  res.json({ ok: true, settings });
});

app.get('/api/billing/invoices', requireAdminAuth, (req, res) => {
  const store = readStore();
  const list = Object.values(store.invoices || {})
    .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
  res.json({ ok: true, invoices: list, settings: getEffectiveBillingSettings(store) });
});

app.post('/api/billing/invoices', requireAdminAuth, async (req, res) => {
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const customerName = cleanStr(b.customer?.name, 140);
  if (customerName.length < 2) {
    return res.status(400).json({ error: 'Customer / Business name is required.' });
  }
  const customerGstin = cleanStr(b.customer?.gstin, 20).toUpperCase();
  if (customerGstin && !/^[0-9A-Z]{15}$/.test(customerGstin)) {
    return res.status(400).json({ error: 'Customer GSTIN must be 15 alphanumeric characters (or leave blank).' });
  }

  const store = readStore();
  const settings = getEffectiveBillingSettings(store);
  const existingId = validId(b.id) ? String(b.id) : '';
  const prev = existingId ? store.invoices[existingId] : null;
  const id = prev ? prev.id : `inv_${crypto.randomBytes(8).toString('hex')}`;
  const shareToken = prev?.shareToken || crypto.randomBytes(18).toString('hex');

  const prefix = cleanStr(settings.invoicePrefix || 'NVL/26-27/', 32);
  const seqNum = settings.nextSeq || store.invoiceSeq || 1;
  const autoNo = `${prefix}${String(seqNum).padStart(3, '0')}`;
  const invoiceNo = cleanStr(b.invoiceNo, 48) || prev?.invoiceNo || autoNo;

  const initialPaid = !prev && Number(b.initialPaidAmount) > 0
    ? [{
      id: `pay_${crypto.randomBytes(6).toString('hex')}`,
      amount: round2(Number(b.initialPaidAmount)),
      date: cleanStr(b.invoiceDate, 20) || new Date().toISOString().slice(0, 10),
      method: ALLOWED_PAY_METHODS.has(b.initialPaidMethod) ? b.initialPaidMethod : 'UPI',
      reference: cleanStr(b.initialPaidRef, 80),
      notes: 'Advance received at invoice creation',
      createdAtMs: Date.now(),
    }]
    : (prev?.payments || []);

  const calc = computeInvoice({
    items: b.items,
    extraChargeLabel: b.extraChargeLabel,
    extraChargeAmount: b.extraChargeAmount,
    supplyType: b.supplyType,
    reverseCharge: b.reverseCharge,
    payments: initialPaid,
  }, settings);

  if (!calc.items.length) {
    return res.status(400).json({ error: 'Add at least one billable line item.' });
  }

  const seller = b.useLatestSeller !== false || !prev?.seller
    ? sanitizeCompanySnapshot(settings)
    : sanitizeCompanySnapshot(prev.seller);
  if (Object.prototype.hasOwnProperty.call(b, 'customLogoUrl')) {
    seller.logoUrl = safeLogoUrl(b.customLogoUrl);
  }

  const now = Date.now();
  const invoice = {
    id,
    shareToken,
    invoiceNo,
    invoiceDate: cleanStr(b.invoiceDate, 20) || new Date().toISOString().slice(0, 10),
    dueDate: cleanStr(b.dueDate, 20),
    leadId: validId(b.leadId) ? String(b.leadId) : (prev?.leadId || ''),
    lrNo: cleanStr(b.lrNo, 60),
    vehicleNo: cleanStr(b.vehicleNo, 32).toUpperCase(),
    routeFrom: cleanStr(b.routeFrom, 140),
    routeTo: cleanStr(b.routeTo, 140),
    eWayBillNo: cleanStr(b.eWayBillNo, 60),
    placeOfSupply: cleanStr(b.placeOfSupply, 80),
    placeOfSupplyCode: cleanStr(b.placeOfSupplyCode, 4),
    customer: {
      name: customerName,
      contactName: cleanStr(b.customer?.contactName, 100),
      gstin: customerGstin,
      phone: cleanDigits(b.customer?.phone).slice(-10),
      email: cleanEmail(b.customer?.email),
      address: cleanStr(b.customer?.address, 360),
      state: cleanStr(b.customer?.state, 80),
      stateCode: cleanStr(b.customer?.stateCode, 4),
    },
    seller,
    notes: cleanStr(b.notes, 800),
    terms: cleanStr(b.terms != null ? b.terms : settings.defaultTerms, 1200),
    ...calc,
    createdAtMs: prev?.createdAtMs || now,
    updatedAtMs: now,
    createdBy: prev?.createdBy || req.adminUser.email,
  };

  store.invoices[id] = invoice;
  if (!prev) {
    const nextSeq = seqNum + 1;
    store.invoiceSeq = nextSeq;
    store.billingSettings = { ...settings, nextSeq };
  }
  if (b.saveLogoAsDefault && Object.prototype.hasOwnProperty.call(b, 'customLogoUrl')) {
    const curSettings = getEffectiveBillingSettings(store);
    store.billingSettings = { ...curSettings, logoUrl: safeLogoUrl(b.customLogoUrl), updatedAtMs: now, updatedBy: req.adminUser.email };
  }
  writeStore(store);

  const upiLink = buildUpiLink(invoice.seller, invoice);
  const upiQrDataUrl = await makeUpiQrDataUrl(upiLink);
  res.json({ ok: true, invoice, upiLink, upiQrDataUrl, nextSeq: store.invoiceSeq, settings: getEffectiveBillingSettings(store) });
});

app.get('/api/billing/invoices/:id/qr', requireAdminAuth, async (req, res) => {
  const id = req.params.id;
  if (!validId(id)) return res.status(400).json({ error: 'Invalid invoice id' });
  const store = readStore();
  const inv = store.invoices[id];
  if (!inv) return res.status(404).json({ error: 'Invoice not found' });
  const upiLink = buildUpiLink(inv.seller, inv);
  const upiQrDataUrl = await makeUpiQrDataUrl(upiLink);
  res.json({ ok: true, upiLink, upiQrDataUrl });
});

app.post('/api/billing/invoices/:id/payment', requireAdminAuth, async (req, res) => {
  const id = req.params.id;
  if (!validId(id)) return res.status(400).json({ error: 'Invalid invoice id' });
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const amount = round2(Number(b.amount) || 0);
  if (!(amount > 0) || amount > 100000000) {
    return res.status(400).json({ error: 'Enter a valid payment amount greater than 0.' });
  }
  const store = readStore();
  const prev = store.invoices[id];
  if (!prev) return res.status(404).json({ error: 'Invoice not found.' });

  const payment = {
    id: `pay_${crypto.randomBytes(6).toString('hex')}`,
    amount,
    date: cleanStr(b.date, 20) || new Date().toISOString().slice(0, 10),
    method: ALLOWED_PAY_METHODS.has(b.method) ? b.method : 'UPI',
    reference: cleanStr(b.reference, 80),
    notes: cleanStr(b.notes, 200),
    createdAtMs: Date.now(),
  };

  const settings = getEffectiveBillingSettings(store);
  const calc = computeInvoice({
    ...prev,
    payments: [...(prev.payments || []), payment],
  }, settings);

  const invoice = { ...prev, ...calc, updatedAtMs: Date.now() };
  store.invoices[id] = invoice;
  writeStore(store);

  const upiLink = buildUpiLink(invoice.seller, invoice);
  const upiQrDataUrl = await makeUpiQrDataUrl(upiLink);
  res.json({ ok: true, invoice, upiLink, upiQrDataUrl });
});

app.delete('/api/billing/invoices/:id/payment/:payId', requireAdminAuth, async (req, res) => {
  const { id, payId } = req.params;
  if (!validId(id) || !validId(payId)) return res.status(400).json({ error: 'Invalid id' });
  const store = readStore();
  const prev = store.invoices[id];
  if (!prev) return res.status(404).json({ error: 'Invoice not found.' });

  const settings = getEffectiveBillingSettings(store);
  const remaining = (prev.payments || []).filter((p) => p.id !== payId);
  const calc = computeInvoice({ ...prev, payments: remaining }, settings);
  const invoice = { ...prev, ...calc, updatedAtMs: Date.now() };
  store.invoices[id] = invoice;
  writeStore(store);

  const upiLink = buildUpiLink(invoice.seller, invoice);
  const upiQrDataUrl = await makeUpiQrDataUrl(upiLink);
  res.json({ ok: true, invoice, upiLink, upiQrDataUrl });
});

app.delete('/api/billing/invoices/:id', requireAdminAuth, (req, res) => {
  const id = req.params.id;
  if (!validId(id)) return res.status(400).json({ error: 'Invalid invoice id' });
  const store = readStore();
  if (!store.invoices[id]) return res.status(404).json({ error: 'Invoice not found.' });
  delete store.invoices[id];
  writeStore(store);
  res.json({ ok: true });
});

app.get('/api/billing/invoices/:id/public', async (req, res) => {
  const id = req.params.id;
  const token = String(req.query.token || '').trim();
  if (!validId(id) || !token) {
    return res.status(404).json({ error: 'Invoice not found.' });
  }
  const store = readStore();
  const inv = store.invoices[id];
  if (!inv || !safeEqualHex(inv.shareToken, token)) {
    return res.status(404).json({ error: 'Invoice link is invalid or expired.' });
  }
  const upiLink = buildUpiLink(inv.seller, inv);
  const upiQrDataUrl = inv.balanceDue > 0 ? await makeUpiQrDataUrl(upiLink) : '';
  const { shareToken: _omit, createdBy: _omitBy, ...publicInv } = inv;
  res.json({ ok: true, invoice: publicInv, upiLink, upiQrDataUrl });
});

// Mirror firebase.json rewrites
app.get('/vendor/html2canvas.min.js', (_req, res) => {
  res.type('application/javascript').sendFile(path.join(ROOT_DIR, 'node_modules', 'html2canvas', 'dist', 'html2canvas.min.js'));
});
app.get('/vendor/jspdf.umd.min.js', (_req, res) => {
  res.type('application/javascript').sendFile(path.join(ROOT_DIR, 'node_modules', 'jspdf', 'dist', 'jspdf.umd.min.js'));
});

const REWRITES = {
  '/about': 'about.html',
  '/book-truck-online': 'book-truck-online.html',
  '/transporters': 'routes.html',
  '/transporters.html': 'routes.html',
  '/truck-types': 'truck-types.html',
  '/verify-truck': 'index.html',
  '/verify-truck.html': 'index.html',
  '/profile': 'profile.html',
  '/invoice': 'invoice.html',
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
