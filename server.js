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

app.use(express.json({ limit: '512kb' }));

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
      return { profiles: {}, assignments: {}, tracking: {}, lrs: {} };
    }
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8'));
    return {
      profiles: parsed.profiles || {},
      assignments: parsed.assignments || {},
      tracking: parsed.tracking || {},
      lrs: parsed.lrs || {},
    };
  } catch {
    return { profiles: {}, assignments: {}, tracking: {}, lrs: {} };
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
  const role = req.body?.role === 'driver' ? 'driver' : 'customer';
  const vehicleNumber = cleanStr(req.body?.vehicleNumber, 24).toUpperCase();

  if (name.length < 2) return res.status(400).json({ error: 'Enter a valid name.' });
  if (!/^\d{10}$/.test(phone)) return res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email ID.' });

  const store = readStore();
  const list = Object.values(store.profiles);
  const existing = list.find((p) => p.email === email || p.phone === phone);
  if (existing) {
    return res.json({ ok: true, existing: true, profile: existing });
  }

  const uid = `manual_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const profile = {
    uid,
    name,
    displayName: name,
    phone,
    email,
    role,
    vehicleNumber: role === 'driver' ? vehicleNumber : '',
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
    assignedDriverName: cleanStr(b.assignedDriverName, 80) || prev.assignedDriverName || 'Verified Truck Partner',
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

app.get('/api/state', (req, res) => {
  const store = readStore();
  res.json({
    assignments: store.assignments,
    tracking: store.tracking,
    lrs: store.lrs,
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

app.use((req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Verified Trucks server running on http://0.0.0.0:${PORT}`);
});
