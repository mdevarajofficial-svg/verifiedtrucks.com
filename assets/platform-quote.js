import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
import {
  addDoc,
  collection,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";
import { auth, db } from "/assets/firebase.js";
import { MARKET_MS, sizeClass, vehiclesFor } from "/assets/booking-common.js";
import { attachPlaceSearch, drivingRoute, formatTravelTime, searchPlaces } from "/assets/mappls.js";

const DISPATCH_WA = "919113265599";
const ALERT_EMAIL = "mdevarajofficial@gmail.com";

const MODE_META = {
  road: {
    label: "Road Freight",
    originLabel: "Pickup city or area",
    originPh: "e.g. Bangalore",
    destLabel: "Delivery city or area",
    destPh: "e.g. Hyderabad",
    destRequired: true,
    cta: "Get Free Road Quote",
  },
  courier: {
    label: "Express Courier",
    originLabel: "Pickup city or pincode",
    originPh: "e.g. Bangalore 560001",
    destLabel: "Delivery city or pincode",
    destPh: "e.g. Mumbai 400001",
    destRequired: true,
    cta: "Get Free Courier Quote",
  },
  air: {
    label: "Air Cargo",
    originLabel: "Origin airport or city",
    originPh: "e.g. Bengaluru (BLR)",
    destLabel: "Destination airport or city",
    destPh: "e.g. Delhi (DEL) or Dubai",
    destRequired: true,
    cta: "Get Free Air Cargo Quote",
  },
  sea: {
    label: "Sea Freight",
    originLabel: "Origin port or city",
    originPh: "e.g. Nhava Sheva / Chennai",
    destLabel: "Destination port or city",
    destPh: "e.g. Jebel Ali / Singapore",
    destRequired: true,
    cta: "Get Free Sea Freight Quote",
  },
  rail: {
    label: "Rail Freight",
    originLabel: "Origin city or rail hub",
    originPh: "e.g. Delhi NCR",
    destLabel: "Destination city or hub",
    destPh: "e.g. Mumbai / Bengaluru",
    destRequired: true,
    cta: "Get Free Rail Quote",
  },
  warehouse: {
    label: "Warehousing & 3PL",
    originLabel: "City / preferred area",
    originPh: "e.g. Attibele, Bangalore",
    destLabel: "Drop city (if shifting)",
    destPh: "Optional for storage",
    destRequired: false,
    cta: "Get Free Storage Quote",
  },
};

const KNOWN_DISTANCES = [
  ["bangalore", "hyderabad", 570],
  ["bengaluru", "hyderabad", 570],
  ["bangalore", "chennai", 345],
  ["bengaluru", "chennai", 345],
  ["bangalore", "mumbai", 985],
  ["bengaluru", "mumbai", 985],
  ["bangalore", "pune", 840],
  ["bengaluru", "pune", 840],
  ["bangalore", "delhi", 2150],
  ["bengaluru", "delhi", 2150],
  ["bangalore", "kolkata", 1870],
  ["bangalore", "coimbatore", 365],
  ["bangalore", "kochi", 550],
  ["bangalore", "mysore", 145],
  ["bangalore", "ahmedabad", 1490],
  ["delhi", "mumbai", 1415],
  ["delhi", "pune", 1450],
  ["delhi", "hyderabad", 1580],
  ["delhi", "chennai", 2200],
  ["delhi", "kolkata", 1530],
  ["delhi", "jaipur", 280],
  ["delhi", "ahmedabad", 940],
  ["mumbai", "pune", 150],
  ["mumbai", "ahmedabad", 525],
  ["mumbai", "hyderabad", 710],
  ["mumbai", "chennai", 1335],
  ["mumbai", "surat", 285],
  ["chennai", "hyderabad", 630],
  ["chennai", "kolkata", 1670],
  ["chennai", "coimbatore", 505],
  ["hyderabad", "pune", 560],
  ["hyderabad", "vijayawada", 275],
  ["hyderabad", "visakhapatnam", 620],
  ["pune", "ahmedabad", 660],
  ["ahmedabad", "chennai", 1820],
];

const RATE_DATA = {
  road: {
    headers: ["Corridor", "Distance", "Typical Transit", "Indicative FTL (14 ft)", "Action"],
    rows: [
      { from: "Bangalore", to: "Hyderabad", c2: "570 km", c3: "12–16 hrs", c4: "₹14,500 – ₹18,000", mode: "road" },
      { from: "Bangalore", to: "Chennai", c2: "345 km", c3: "8–11 hrs", c4: "₹10,500 – ₹13,500", mode: "road" },
      { from: "Bangalore", to: "Mumbai", c2: "985 km", c3: "22–28 hrs", c4: "₹24,000 – ₹29,500", mode: "road" },
      { from: "Bangalore", to: "Pune", c2: "840 km", c3: "18–24 hrs", c4: "₹21,000 – ₹26,000", mode: "road" },
      { from: "Delhi", to: "Mumbai", c2: "1,415 km", c3: "34–42 hrs", c4: "₹34,000 – ₹42,000", mode: "road" },
      { from: "Chennai", to: "Kolkata", c2: "1,670 km", c3: "42–52 hrs", c4: "₹39,000 – ₹48,000", mode: "road" },
    ],
  },
  air: {
    headers: ["Air Cargo Lane", "Service Scope", "Typical Transit", "Min. Chargeable", "Action"],
    rows: [
      { from: "Bengaluru (BLR)", to: "Delhi (DEL)", c2: "Domestic Air", c3: "Same / Next day", c4: "From ₹95 / kg", mode: "air", scope: "Domestic Air" },
      { from: "Bengaluru (BLR)", to: "Mumbai (BOM)", c2: "Domestic Air", c3: "Same / Next day", c4: "From ₹75 / kg", mode: "air", scope: "Domestic Air" },
      { from: "Mumbai (BOM)", to: "Dubai (DXB)", c2: "International Air", c3: "1–2 days", c4: "From ₹185 / kg", mode: "air", scope: "International Air" },
      { from: "Chennai (MAA)", to: "Singapore (SIN)", c2: "International Air", c3: "1–3 days", c4: "From ₹210 / kg", mode: "air", scope: "International Air" },
      { from: "Delhi (DEL)", to: "Frankfurt (FRA)", c2: "International Air", c3: "2–4 days", c4: "From ₹295 / kg", mode: "air", scope: "International Air" },
    ],
  },
  sea: {
    headers: ["Ocean Trade Lane", "Container Options", "Typical Sailing", "Indicative Reference", "Action"],
    rows: [
      { from: "Nhava Sheva (INNSA)", to: "Jebel Ali (AEJEA)", c2: "20 ft / 40 ft FCL, LCL", c3: "5–8 days", c4: "Custom port rate", mode: "sea" },
      { from: "Chennai (INMAA)", to: "Singapore (SGSIN)", c2: "20 ft / 40 ft FCL, LCL", c3: "6–10 days", c4: "Custom port rate", mode: "sea" },
      { from: "Mundra (INMUN)", to: "Rotterdam (NLRTM)", c2: "20 ft / 40 ft FCL, LCL", c3: "22–30 days", c4: "Custom port rate", mode: "sea" },
      { from: "Nhava Sheva (INNSA)", to: "Felixstowe (GBFXT)", c2: "20 ft / 40 ft FCL", c3: "24–32 days", c4: "Custom port rate", mode: "sea" },
      { from: "Tuticorin (INTUT)", to: "Colombo (LKCMB)", c2: "20 ft / 40 ft FCL, LCL", c3: "2–4 days", c4: "Custom port rate", mode: "sea" },
    ],
  },
  rail: {
    headers: ["Rail Freight Corridor", "Service Type", "Typical Transit", "Best Suited For", "Action"],
    rows: [
      { from: "Delhi NCR", to: "Mumbai", c2: "Intermodal Container", c3: "2–3 days", c4: "10–30 MT FMCG & industrial", mode: "rail" },
      { from: "Bengaluru", to: "Delhi NCR", c2: "Container / Parcel", c3: "4–5 days", c4: "Long-haul economy cargo", mode: "rail" },
      { from: "Ahmedabad", to: "Chennai", c2: "Intermodal Container", c3: "3–5 days", c4: "Textiles, chemicals, spares", mode: "rail" },
      { from: "Kolkata", to: "Bengaluru", c2: "Container / Bulk", c3: "4–6 days", c4: "Heavy & weather-safe loads", mode: "rail" },
    ],
  },
  fleet: {
    headers: ["Vehicle Category", "Deck Size", "Payload Capacity", "Body Options", "Action"],
    rows: [
      { label: "Tata Ace / Dost", c2: "7–8 ft", c3: "0.75 – 1.25 T", c4: "Open / Container", mode: "road", size: "7", body: "open" },
      { label: "Bolero Pickup / Intra V70", c2: "8–10 ft", c3: "1.5 – 2.5 T", c4: "Open / Container", mode: "road", size: "10", body: "open" },
      { label: "Tata 407 / Eicher 14 ft", c2: "14 ft", c3: "3.5 – 4.5 T", c4: "Open / Container", mode: "road", size: "14", body: "container" },
      { label: "Tata 1109 / Eicher 17 ft", c2: "17 ft", c3: "5 – 7 T", c4: "Open / Container", mode: "road", size: "17", body: "container" },
      { label: "LPT / Eicher 20–22 ft", c2: "20–22 ft", c3: "7 – 10 T", c4: "Open / Container", mode: "road", size: "20", body: "container" },
      { label: "32 ft SXL / MXL Container", c2: "32 ft", c3: "7 – 15 T", c4: "Closed Container", mode: "road", size: "32", body: "container" },
      { label: "40 ft High-Bed Trailer", c2: "40 ft", c3: "20 – 32 T", c4: "Flatbed / Semi-Low", mode: "road", size: "40", body: "trailer" },
    ],
  },
};

let currentUser = null;
let activeMode = "road";
let roadType = "FTL";
let activeRateTab = "road";
let pickupPlace = null;
let dropPlace = null;
let resolvedRoute = null;
let lastEstimate = null;
let lastTrackingCode = "";
let routeSeq = 0;

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function digitsOnly(s) {
  return String(s ?? "").replace(/\D/g, "");
}

async function parseJsonIfOk(res) {
  if (!res || !res.ok) return null;
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (!ct.includes("application/json")) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function formatInr(n) {
  return `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
}

function makeTrackingCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  let code = "VT-";
  for (let i = 0; i < 6; i += 1) code += alphabet[bytes[i] % alphabet.length];
  return code;
}

function lookupKnownDistance(origin, dest) {
  const a = String(origin || "").toLowerCase();
  const b = String(dest || "").toLowerCase();
  if (!a || !b) return null;
  for (const [c1, c2, km] of KNOWN_DISTANCES) {
    if ((a.includes(c1) && b.includes(c2)) || (a.includes(c2) && b.includes(c1))) {
      return km;
    }
  }
  return null;
}

function formatRelativeOrDate(ms) {
  if (!ms) return "";
  try {
    return new Date(ms).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function trackGtagLead(category, label) {
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", "generate_lead", {
        event_category: category,
        event_label: label,
      });
    }
  } catch {
    /* ignore */
  }
}

// ==================== AUTH LINK SYNC ====================
function hasManualSession() {
  try {
    return Boolean(localStorage.getItem("vt_manual_session_v1"));
  } catch {
    return false;
  }
}

function syncAuthLinks() {
  const signedIn = Boolean(currentUser) || hasManualSession();
  document.querySelectorAll("[data-auth-link]").forEach((el) => {
    el.textContent = signedIn ? "Profile" : "Login";
  });
}

syncAuthLinks();
onAuthStateChanged(auth, (user) => {
  currentUser = user;
  syncAuthLinks();
});

// ==================== MOBILE MENU ====================
const menuBtn = document.getElementById("vt-menu-btn");
const mobileDrawer = document.getElementById("vt-mobile-drawer");

function setMenuOpen(open) {
  if (!menuBtn || !mobileDrawer) return;
  mobileDrawer.hidden = !open;
  menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
}

menuBtn?.addEventListener("click", () => {
  setMenuOpen(mobileDrawer.hidden);
});

mobileDrawer?.querySelectorAll("a").forEach((a) => {
  a.addEventListener("click", () => setMenuOpen(false));
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") setMenuOpen(false);
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 900) setMenuOpen(false);
});

// ==================== QUOTE FORM ELEMENTS ====================
const quoteFormWrap = document.getElementById("vt-quote-form-wrap");
const quoteSuccessWrap = document.getElementById("vt-quote-success");
const quoteForm = document.getElementById("vt-quote-form");
const originInput = document.getElementById("q-origin");
const destInput = document.getElementById("q-destination");
const originLabel = document.getElementById("q-origin-label");
const destLabel = document.getElementById("q-dest-label");
const phoneInput = document.getElementById("q-phone");
const roadSizeSelect = document.getElementById("q-road-size");
const roadBodySelect = document.getElementById("q-road-body");
const roadSizeWrap = document.getElementById("q-road-size-wrap");
const roadBodyWrap = document.getElementById("q-road-body-wrap");
const roadSpecsGrid = document.getElementById("q-road-specs");
const roadWeightLabel = document.getElementById("q-road-weight-label");
const roadWeightInput = document.getElementById("q-road-weight");
const courierSpeed = document.getElementById("q-courier-speed");
const courierWeight = document.getElementById("q-courier-weight");
const courierPkgs = document.getElementById("q-courier-pkgs");
const airScope = document.getElementById("q-air-scope");
const airWeight = document.getElementById("q-air-weight");
const airService = document.getElementById("q-air-service");
const seaType = document.getElementById("q-sea-type");
const seaQty = document.getElementById("q-sea-qty");
const railType = document.getElementById("q-rail-type");
const railWeight = document.getElementById("q-rail-weight");
const whType = document.getElementById("q-wh-type");
const whSize = document.getElementById("q-wh-size");
const moreToggle = document.getElementById("q-more-toggle");
const moreFields = document.getElementById("q-more-fields");
const estBar = document.getElementById("q-estimate");
const estSummary = document.getElementById("q-est-summary");
const estTransit = document.getElementById("q-est-transit");
const estRange = document.getElementById("q-est-range");
const qMsg = document.getElementById("q-msg");
const qSubmitBtn = document.getElementById("q-submit-btn");
const qSubmitArrowTpl = qSubmitBtn?.querySelector("svg")?.cloneNode(true) || null;

function setSubmitLabel(text, withArrow = true) {
  if (!qSubmitBtn) return;
  qSubmitBtn.textContent = text;
  if (withArrow && qSubmitArrowTpl) {
    qSubmitBtn.appendChild(document.createTextNode(" "));
    qSubmitBtn.appendChild(qSubmitArrowTpl.cloneNode(true));
  }
}

function setQuoteMsg(text, type = "error") {
  if (!qMsg) return;
  if (!text) {
    qMsg.hidden = true;
    qMsg.textContent = "";
    qMsg.className = "vt-form-msg";
    return;
  }
  qMsg.hidden = false;
  qMsg.textContent = text;
  qMsg.className = `vt-form-msg ${type === "ok" ? "is-ok" : "is-error"}`;
}

function syncRoadSubType() {
  const isPtl = roadType === "PTL";
  if (roadSizeWrap) roadSizeWrap.hidden = isPtl;
  if (roadBodyWrap) roadBodyWrap.hidden = isPtl;
  if (roadSpecsGrid) {
    roadSpecsGrid.classList.toggle("is-single", isPtl);
    roadSpecsGrid.classList.toggle("is-three", !isPtl);
  }
  if (roadWeightLabel) roadWeightLabel.textContent = isPtl ? "Approx. shipment weight (kg)" : "Weight (T)";
  if (roadWeightInput) roadWeightInput.placeholder = isPtl ? "e.g. 450 kg" : "Optional";
  document.querySelectorAll("[data-road-type]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.roadType === roadType);
  });
}

function setMode(mode) {
  if (!MODE_META[mode]) return;
  activeMode = mode;
  const meta = MODE_META[mode];

  document.querySelectorAll(".vt-mode-tab").forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  });

  document.querySelectorAll("[data-mode-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.modePanel !== mode;
  });

  if (originLabel) originLabel.textContent = meta.originLabel;
  if (originInput) originInput.placeholder = meta.originPh;
  if (destLabel) {
    destLabel.textContent = mode === "warehouse" && whType?.value === "Packers & Movers"
      ? "Drop city / area"
      : meta.destLabel;
  }
  if (destInput) {
    destInput.placeholder = mode === "warehouse" && whType?.value === "Packers & Movers"
      ? "e.g. Hyderabad"
      : meta.destPh;
    destInput.required = meta.destRequired || (mode === "warehouse" && whType?.value === "Packers & Movers");
  }

  if (qSubmitBtn && !qSubmitBtn.disabled) {
    setSubmitLabel(meta.cta);
  }

  syncRoadSubType();
  setQuoteMsg("");
  updateEstimate();
}

document.querySelectorAll(".vt-mode-tab").forEach((tab) => {
  tab.addEventListener("click", () => setMode(tab.dataset.mode));
});

document.querySelectorAll("[data-road-type]").forEach((btn) => {
  btn.addEventListener("click", () => {
    roadType = btn.dataset.roadType === "PTL" ? "PTL" : "FTL";
    syncRoadSubType();
    updateEstimate();
  });
});

whType?.addEventListener("change", () => {
  if (activeMode === "warehouse") setMode("warehouse");
});

moreToggle?.addEventListener("click", () => {
  const nextOpen = moreFields.hidden;
  moreFields.hidden = !nextOpen;
  moreToggle.setAttribute("aria-expanded", nextOpen ? "true" : "false");
  moreToggle.textContent = nextOpen
    ? "− Hide optional details"
    : "+ Add name, company or pickup date (optional)";
});

// Keep phone input digits-only
phoneInput?.addEventListener("input", () => {
  phoneInput.value = digitsOnly(phoneInput.value).slice(0, 10);
});

// Attach Mappls autocomplete cleanly
attachPlaceSearch(originInput, (place) => {
  pickupPlace = place;
  maybeFetchRoute();
  updateEstimate();
});
attachPlaceSearch(destInput, (place) => {
  dropPlace = place;
  maybeFetchRoute();
  updateEstimate();
});

async function maybeFetchRoute() {
  if (!pickupPlace || !dropPlace || !["road", "courier", "rail"].includes(activeMode)) {
    resolvedRoute = null;
    return;
  }
  const seq = ++routeSeq;
  try {
    const r = await drivingRoute(pickupPlace, dropPlace);
    if (seq === routeSeq) {
      resolvedRoute = r;
      updateEstimate();
    }
  } catch {
    if (seq === routeSeq) resolvedRoute = null;
  }
}

[
  originInput, destInput, roadSizeSelect, roadBodySelect, roadWeightInput,
  courierSpeed, courierWeight, airScope, airWeight, seaType, seaQty, railType, railWeight, whSize,
].forEach((el) => {
  el?.addEventListener("input", updateEstimate);
  el?.addEventListener("change", updateEstimate);
});

function computeEstimate() {
  const origin = originInput?.value.trim() || "";
  const dest = destInput?.value.trim() || "";
  if (origin.length < 2) return null;
  if (activeMode !== "warehouse" && dest.length < 2) return null;

  const km = resolvedRoute?.km ?? lookupKnownDistance(origin, dest);
  const shortFrom = origin.split(",")[0].trim();
  const shortTo = dest.split(",")[0].trim();

  if (activeMode === "road") {
    if (roadType === "PTL") {
      const kg = Math.max(50, Number(digitsOnly(roadWeightInput?.value)) || 250);
      const dist = km || 500;
      const base = Math.max(1200, Math.round(kg * (3.2 + dist / 420)));
      const low = Math.round((base * 0.9) / 100) * 100;
      const high = Math.round((base * 1.2) / 100) * 100;
      return {
        km,
        transit: km ? `~${Math.max(1, Math.ceil(km / 420) + 1)}–${Math.max(2, Math.ceil(km / 320) + 2)} days (PTL)` : "2–4 days (PTL)",
        summary: `${shortFrom} → ${shortTo}${km ? ` · ${km} km` : ""}`,
        low,
        high,
        text: `${formatInr(low)} – ${formatInr(high)}`,
      };
    }
    const ft = Number(roadSizeSelect?.value) || 14;
    const perKm = { 7: 16, 10: 20, 14: 27, 17: 33, 20: 38, 22: 42, 32: 54, 40: 68 }[ft] || 28;
    const minBase = { 7: 1400, 10: 1900, 14: 3800, 17: 5500, 20: 7000, 22: 8500, 32: 12000, 40: 16000 }[ft] || 3800;
    const bodyMult = roadBodySelect?.value === "open" ? 0.95 : (roadBodySelect?.value === "trailer" ? 1.1 : 1);
    const hrs = resolvedRoute?.durationSec ? formatTravelTime(resolvedRoute.durationSec) : (km ? `${Math.max(3, Math.round(km / 42))}–${Math.max(5, Math.round(km / 34))} hrs` : "Transit confirmed on call");
    if (!km) {
      return {
        km: null,
        transit: `${ft} ft ${roadBodySelect?.value || "container"} · exact route calculated`,
        summary: `${shortFrom} → ${shortTo}`,
        low: null,
        high: null,
        text: "Custom quote",
      };
    }
    const raw = Math.max(minBase, km * perKm * bodyMult);
    const low = Math.round((raw * 0.92) / 500) * 500;
    const high = Math.round((raw * 1.15) / 500) * 500;
    return {
      km,
      transit: `${hrs} · ${ft} ft ${roadBodySelect?.value || "container"}`,
      summary: `${shortFrom} → ${shortTo} · ${km} km`,
      low,
      high,
      text: `${formatInr(low)} – ${formatInr(high)}`,
    };
  }

  if (activeMode === "courier") {
    const kg = Math.max(0.5, Number(courierWeight?.value) || 2);
    const isAir = courierSpeed?.value === "Express Air";
    const base = isAir ? Math.max(220, kg * 115 + 120) : Math.max(120, kg * 38 + 80);
    const low = Math.round((base * 0.9) / 10) * 10;
    const high = Math.round((base * 1.2) / 10) * 10;
    return {
      km,
      transit: isAir ? "1–2 business days · Express Air" : "3–6 business days · Surface",
      summary: `${shortFrom} → ${shortTo} · ${kg} kg`,
      low,
      high,
      text: `${formatInr(low)} – ${formatInr(high)}`,
    };
  }

  if (activeMode === "air") {
    const kg = Math.max(5, Number(airWeight?.value) || 50);
    const intl = airScope?.value === "International Air";
    const rate = intl ? 245 : 95;
    const low = Math.round((kg * rate * 0.88) / 100) * 100;
    const high = Math.round((kg * rate * 1.22) / 100) * 100;
    return {
      km: null,
      transit: intl ? "1–4 days · Customs support included" : "Same day / Next day · Air Cargo",
      summary: `${shortFrom} → ${shortTo} · ${kg} kg`,
      low,
      high,
      text: `${formatInr(low)} – ${formatInr(high)}`,
    };
  }

  if (activeMode === "sea") {
    const t = seaType?.value || "FCL 20 ft";
    const rangeMap = {
      "FCL 20 ft": [75000, 145000],
      "FCL 40 ft": [125000, 235000],
      "LCL Shared": [18000, 48000],
    };
    const [low, high] = rangeMap[t] || [75000, 145000];
    return {
      km: null,
      transit: "5–30 days depending on port pair",
      summary: `${shortFrom} → ${shortTo} · ${t}`,
      low,
      high,
      text: `${formatInr(low)} – ${formatInr(high)}`,
    };
  }

  if (activeMode === "rail") {
    const mt = Math.max(1, Number(railWeight?.value) || 12);
    const dist = km || 1200;
    const raw = Math.max(12000, mt * dist * 1.85);
    const low = Math.round((raw * 0.88) / 500) * 500;
    const high = Math.round((raw * 1.18) / 500) * 500;
    return {
      km,
      transit: "2–5 days · Intermodal Rail",
      summary: `${shortFrom} → ${shortTo} · ${mt} MT`,
      low,
      high,
      text: `${formatInr(low)} – ${formatInr(high)}`,
    };
  }

  return {
    km: null,
    transit: whType?.value === "Packers & Movers" ? "Door-to-door survey & packing" : "Flexible monthly or pallet plans",
    summary: `${whType?.value || "Warehousing"} · ${shortFrom}`,
    low: null,
    high: null,
    text: "Custom quote",
  };
}

function updateEstimate() {
  lastEstimate = computeEstimate();
  if (!estBar) return;
  if (!lastEstimate) {
    estBar.hidden = true;
    return;
  }
  estBar.hidden = false;
  if (estSummary) estSummary.textContent = lastEstimate.summary;
  if (estTransit) estTransit.textContent = lastEstimate.transit;
  if (estRange) estRange.textContent = lastEstimate.text;
}

function buildCargoSummary() {
  if (activeMode === "road") {
    if (roadType === "PTL") {
      return `PTL · ${roadWeightInput?.value.trim() || "Weight TBD"}`;
    }
    const ft = roadSizeSelect?.value ? `${roadSizeSelect.value} ft` : "Size advice needed";
    const body = roadBodySelect?.value || "container";
    const wt = roadWeightInput?.value.trim() ? ` · ${roadWeightInput.value.trim()} T` : "";
    return `FTL · ${ft} ${body}${wt}`;
  }
  if (activeMode === "courier") {
    const wt = courierWeight?.value ? `${courierWeight.value} kg` : "Weight TBD";
    const pk = courierPkgs?.value ? ` · ${courierPkgs.value} box(es)` : "";
    return `${courierSpeed?.value || "Express Air"} · ${wt}${pk}`;
  }
  if (activeMode === "air") {
    const wt = airWeight?.value ? `${airWeight.value} kg` : "Weight TBD";
    return `${airScope?.value || "Domestic Air"} · ${airService?.value || "Door to Door"} · ${wt}`;
  }
  if (activeMode === "sea") {
    const q = seaQty?.value.trim() ? ` · ${seaQty.value.trim()}` : "";
    return `${seaType?.value || "FCL 20 ft"}${q}`;
  }
  if (activeMode === "rail") {
    const wt = railWeight?.value ? ` · ${railWeight.value} MT` : "";
    return `${railType?.value || "Intermodal Container"}${wt}`;
  }
  return `${whType?.value || "Warehouse Storage"} · ${whSize?.value || ""}`.trim();
}

function buildAlertEmailHtml(payload) {
  const waCustomer = `https://wa.me/91${payload.contactPhone}?text=${encodeURIComponent(
    `Hello! Greetings from Verified Trucks (Nivinnya Transport & Logistics).\nWe received your ${MODE_META[payload.serviceMode]?.label || "freight"} quote request (${payload.trackingCode}):\n• From: ${payload.loadingLocation}\n• To: ${payload.unloadingLocation}\n• Details: ${payload.cargoSummary}\nLet us share the confirmed rate shortly.`
  )}`;
  const rows = [
    ["Tracking ID", payload.trackingCode],
    ["Service Mode", `${MODE_META[payload.serviceMode]?.label || payload.serviceMode}${payload.subService ? ` (${payload.subService})` : ""}`],
    ["From", payload.loadingLocation],
    ["To", payload.unloadingLocation],
    ["Cargo / Specs", payload.cargoSummary || "—"],
    ["Indicative Estimate", payload.estimateText || "—"],
    ["Distance / Transit", [payload.distanceKm ? `${payload.distanceKm} km` : "", payload.travelTime].filter(Boolean).join(" · ") || "—"],
    ["Customer Phone", `+91 ${payload.contactPhone}`],
    ["Name / Company", [payload.customerName, payload.companyName].filter(Boolean).join(" · ") || "—"],
    ["Commodity", payload.commodity || "—"],
    ["Pickup Date", payload.pickupDate || "—"],
  ];
  const trs = rows.map(([k, v]) => (
    `<tr><td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;color:#475569;width:38%;font-size:14px;">${escapeHtml(k)}</td>`
    + `<td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-weight:600;font-size:14px;">${escapeHtml(v)}</td></tr>`
  )).join("");

  return `<!DOCTYPE html><html><body style="margin:0;padding:20px;background:#f8fafc;font-family:Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <tr><td style="padding:20px 24px;background:#0b1f3a;color:#fff;">
        <div style="font-size:12px;color:#7dd3fc;">Verified Trucks · ${escapeHtml(MODE_META[payload.serviceMode]?.label || payload.serviceMode)} Lead</div>
        <div style="font-size:19px;font-weight:700;margin-top:6px;">${escapeHtml(payload.loadingLocation)} → ${escapeHtml(payload.unloadingLocation)}</div>
        <div style="font-size:13px;opacity:0.9;margin-top:4px;">Ref: ${escapeHtml(payload.trackingCode)}</div>
      </td></tr>
      <tr><td style="padding:8px 12px 16px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${trs}</table></td></tr>
      <tr><td style="padding:0 20px 22px;">
        <a href="tel:+91${escapeHtml(payload.contactPhone)}" style="display:inline-block;padding:10px 16px;background:#0284c7;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;margin-right:8px;">Call ${escapeHtml(payload.contactPhone)}</a>
        <a href="${escapeHtml(waCustomer)}" style="display:inline-block;padding:10px 16px;background:#15803d;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;">WhatsApp Customer</a>
      </td></tr>
    </table>
  </body></html>`;
}

async function sendFirestoreEmail(payload, subject) {
  await addDoc(collection(db, "mail"), {
    to: [ALERT_EMAIL],
    message: {
      subject,
      text: [
        `Ref: ${payload.trackingCode}`,
        `Mode: ${payload.serviceMode} ${payload.subService || ""}`.trim(),
        `From: ${payload.loadingLocation}`,
        `To: ${payload.unloadingLocation}`,
        `Specs: ${payload.cargoSummary}`,
        `Phone: +91 ${payload.contactPhone}`,
        payload.customerName ? `Name: ${payload.customerName}` : "",
        payload.companyName ? `Company: ${payload.companyName}` : "",
      ].filter(Boolean).join("\n"),
      html: buildAlertEmailHtml(payload),
    },
  });
}

function showSuccess(payload) {
  lastTrackingCode = payload.trackingCode;
  if (quoteFormWrap) quoteFormWrap.hidden = true;
  if (quoteSuccessWrap) quoteSuccessWrap.hidden = false;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val || "—";
  };
  setText("qs-code", payload.trackingCode);
  setText("qs-mode", `${MODE_META[payload.serviceMode]?.label || payload.serviceMode}${payload.subService ? ` · ${payload.subService}` : ""}`);
  setText("qs-phone", `+91 ${payload.contactPhone}`);
  setText("qs-from", payload.loadingLocation);
  setText("qs-to", payload.unloadingLocation);
  setText("qs-specs", payload.cargoSummary);
  setText("qs-est", payload.estimateText || payload.travelTime || "Confirmed on call");

  const waLink = document.getElementById("qs-wa-link");
  if (waLink) {
    const text = [
      `Hello Verified Trucks! I just requested a quote (Ref: ${payload.trackingCode}).`,
      `Mode: ${MODE_META[payload.serviceMode]?.label || payload.serviceMode}`,
      `From: ${payload.loadingLocation}`,
      `To: ${payload.unloadingLocation}`,
      `Details: ${payload.cargoSummary}`,
      `My Phone: ${payload.contactPhone}`,
      "Please share the best confirmed rate.",
    ].join("\n");
    waLink.href = `https://wa.me/${DISPATCH_WA}?text=${encodeURIComponent(text)}`;
  }

  document.getElementById("quote")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

quoteForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  setQuoteMsg("");

  const meta = MODE_META[activeMode];
  const origin = originInput?.value.trim() || "";
  const dest = destInput?.value.trim() || "";
  const phone = digitsOnly(phoneInput?.value);
  const needDest = meta.destRequired || (activeMode === "warehouse" && whType?.value === "Packers & Movers");

  if (origin.length < 2) {
    setQuoteMsg(`Please enter the ${meta.originLabel.toLowerCase()}.`);
    originInput?.focus();
    return;
  }
  if (needDest && dest.length < 2) {
    setQuoteMsg(`Please enter the ${meta.destLabel.toLowerCase()}.`);
    destInput?.focus();
    return;
  }
  if (!/^\d{10}$/.test(phone)) {
    setQuoteMsg("Please enter a valid 10-digit Indian mobile number.");
    phoneInput?.focus();
    return;
  }

  qSubmitBtn.disabled = true;
  setSubmitLabel("Submitting request…", false);

  try {
    // Quick optional coordinate resolution for road mode without slowing down user excessively
    if (activeMode === "road" && (!pickupPlace || !dropPlace)) {
      const resolveWithTimeout = (q) => Promise.race([
        searchPlaces(q).then((hits) => hits[0] || null).catch(() => null),
        new Promise((r) => setTimeout(() => r(null), 1600)),
      ]);
      const [p, d] = await Promise.all([
        pickupPlace ? Promise.resolve(pickupPlace) : resolveWithTimeout(origin),
        dropPlace ? Promise.resolve(dropPlace) : resolveWithTimeout(dest),
      ]);
      if (p) pickupPlace = p;
      if (d) dropPlace = d;
      if (pickupPlace && dropPlace && !resolvedRoute) {
        resolvedRoute = await Promise.race([
          drivingRoute(pickupPlace, dropPlace).catch(() => null),
          new Promise((r) => setTimeout(() => r(null), 1800)),
        ]);
      }
    }

    const est = computeEstimate();
    const trackingCode = makeTrackingCode();
    const createdAtMs = Date.now();
    const endsAt = createdAtMs + MARKET_MS;
    const isRoadFtl = activeMode === "road" && roadType === "FTL";
    const sizeFeet = isRoadFtl ? (roadSizeSelect?.value || "14") : "";
    const bodyType = isRoadFtl ? (roadBodySelect?.value || "container") : "";
    const vehicle = isRoadFtl ? (vehiclesFor(Number(sizeFeet) || 14, bodyType)[0] || null) : null;
    const tonnage = isRoadFtl ? (roadWeightInput?.value.trim() || "") : (activeMode === "rail" ? (railWeight?.value || "") : "");
    const weightKg = activeMode === "courier"
      ? (Number(courierWeight?.value) || null)
      : activeMode === "air"
        ? (Number(airWeight?.value) || null)
        : (activeMode === "road" && roadType === "PTL" ? (Number(digitsOnly(roadWeightInput?.value)) || null) : null);

    const subService = activeMode === "road"
      ? roadType
      : activeMode === "courier"
        ? (courierSpeed?.value || "Express Air")
        : activeMode === "air"
          ? (airScope?.value || "Domestic Air")
          : activeMode === "sea"
            ? (seaType?.value || "FCL 20 ft")
            : activeMode === "rail"
              ? (railType?.value || "Intermodal Container")
              : (whType?.value || "Warehouse Storage");

    const finalDest = dest || (activeMode === "warehouse" ? subService : "");
    const cargoSummary = buildCargoSummary();
    const contactName = document.getElementById("q-name")?.value.trim() || currentUser?.displayName || "";
    const companyName = document.getElementById("q-company")?.value.trim() || "";
    const commodity = document.getElementById("q-commodity")?.value.trim() || "";
    const pickupDate = document.getElementById("q-date")?.value.trim() || "";

    const payload = {
      trackingCode,
      serviceMode: activeMode,
      subService,
      loadingLocation: origin,
      unloadingLocation: finalDest,
      pickupAddress: pickupPlace?.address || origin,
      dropAddress: dropPlace?.address || finalDest,
      pickupLat: Number.isFinite(pickupPlace?.lat) ? pickupPlace.lat : null,
      pickupLng: Number.isFinite(pickupPlace?.lng) ? pickupPlace.lng : null,
      dropLat: Number.isFinite(dropPlace?.lat) ? dropPlace.lat : null,
      dropLng: Number.isFinite(dropPlace?.lng) ? dropPlace.lng : null,
      distanceKm: est?.km ?? resolvedRoute?.km ?? null,
      durationSec: Number.isFinite(resolvedRoute?.durationSec) ? resolvedRoute.durationSec : null,
      travelTime: resolvedRoute?.durationSec ? formatTravelTime(resolvedRoute.durationSec) : (est?.transit || ""),
      sizeFeet,
      bodyType,
      tonnage,
      weightKg,
      containerType: activeMode === "sea" ? subService : "",
      packages: activeMode === "courier" ? (courierPkgs?.value || "") : "",
      vehicleId: vehicle?.id || null,
      vehicleName: vehicle?.name || "",
      vehicleMake: vehicle?.make || "",
      sizeClass: sizeFeet ? sizeClass(sizeFeet) : "",
      cargoSummary,
      commodity,
      pickupDate,
      estimatedPriceLow: est?.low ?? null,
      estimatedPriceHigh: est?.high ?? null,
      estimateText: est?.text || "",
      contactPhone: phone,
      customerName: contactName,
      companyName,
      customerEmail: currentUser?.email || "",
      posterUid: currentUser?.uid || null,
      customerUid: currentUser?.uid || null,
      source: "platform-hero-quote",
      createdAtMs,
    };

    // 1. Always persist to our backend API first (fast, zero-login, works offline from Firestore)
    let serverOk = false;
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await parseJsonIfOk(res);
      if (data?.ok) {
        if (data.trackingCode) payload.trackingCode = data.trackingCode;
        serverOk = true;
      }
    } catch {
      serverOk = false;
    }

    // 2. Persist to Firestore (loads + leads + mail alert) in parallel without blocking UX
    let fsOk = false;
    try {
      let loadId = payload.trackingCode;
      if (activeMode === "road") {
        // Respect firestore.rules: contactPhone MUST NOT be included on /loads
        const loadRef = await addDoc(collection(db, "loads"), {
          loadingLocation: payload.loadingLocation,
          unloadingLocation: payload.unloadingLocation,
          pickupAddress: payload.pickupAddress,
          dropAddress: payload.dropAddress,
          pickupLat: payload.pickupLat,
          pickupLng: payload.pickupLng,
          dropLat: payload.dropLat,
          dropLng: payload.dropLng,
          distanceKm: payload.distanceKm,
          durationSec: payload.durationSec,
          travelTime: payload.travelTime,
          serviceMode: payload.serviceMode,
          subService: payload.subService,
          trackingCode: payload.trackingCode,
          sizeFt: Number(sizeFeet) || 14,
          sizeFeet: sizeFeet || "",
          bodyType: bodyType || "",
          tonnage: tonnage || "",
          vehicleId: payload.vehicleId,
          vehicleName: payload.vehicleName,
          vehicleMake: payload.vehicleMake,
          cargoSummary: payload.cargoSummary,
          timerEndsAt: endsAt,
          booked: false,
          status: "open",
          bidCount: 0,
          lowestBidAmount: null,
          posterUid: payload.posterUid,
          customerUid: payload.customerUid,
          customerEmail: payload.customerEmail || null,
          customerName: payload.customerName || null,
          createdAt: serverTimestamp(),
          createdAtMs,
        });
        loadId = loadRef.id;
      }

      const leadRef = await addDoc(collection(db, "leads"), {
        ...payload,
        loadId,
        booked: false,
        status: "searching",
        timerEndsAt: endsAt,
        page: window.location.pathname,
        createdAt: serverTimestamp(),
      });
      fsOk = Boolean(leadRef?.id);

      await sendFirestoreEmail(
        payload,
        `New ${meta.label} Lead: ${payload.loadingLocation} → ${payload.unloadingLocation} (${payload.trackingCode})`
      ).catch(() => {});
    } catch {
      fsOk = false;
    }

    if (!serverOk && !fsOk) {
      setQuoteMsg("Could not submit right now due to a network error. Please call +91 91132 65599 directly.");
      return;
    }

    trackGtagLead(activeMode, `${origin} -> ${finalDest}`);
    showSuccess(payload);
  } finally {
    qSubmitBtn.disabled = false;
    setMode(activeMode);
  }
});

document.getElementById("qs-copy-btn")?.addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  if (!lastTrackingCode) return;
  try {
    await navigator.clipboard.writeText(lastTrackingCode);
    btn.textContent = "Copied";
    setTimeout(() => { btn.textContent = "Copy ID"; }, 1800);
  } catch {
    btn.textContent = lastTrackingCode;
  }
});

document.getElementById("qs-new-btn")?.addEventListener("click", () => {
  if (quoteSuccessWrap) quoteSuccessWrap.hidden = true;
  if (quoteFormWrap) quoteFormWrap.hidden = false;
  quoteForm?.reset();
  pickupPlace = null;
  dropPlace = null;
  resolvedRoute = null;
  setMode("road");
  originInput?.focus();
});

// ==================== SERVICE CARDS -> SELECT MODE ====================
function jumpToQuote({ mode = "road", from = "", to = "", size = "", body = "", scope = "" } = {}) {
  if (quoteSuccessWrap && !quoteSuccessWrap.hidden) {
    quoteSuccessWrap.hidden = true;
    quoteFormWrap.hidden = false;
  }
  setMode(mode);
  if (mode === "road") {
    roadType = "FTL";
    syncRoadSubType();
  }
  if (from && originInput) {
    originInput.value = from;
    pickupPlace = null;
  }
  if (to && destInput) {
    destInput.value = to;
    dropPlace = null;
  }
  if (size && roadSizeSelect) roadSizeSelect.value = size;
  if (body && roadBodySelect) roadBodySelect.value = body;
  if (scope && airScope) airScope.value = scope;
  resolvedRoute = null;
  updateEstimate();
  document.getElementById("quote")?.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => {
    if (from && to && phoneInput) phoneInput.focus();
    else if (originInput) originInput.focus();
  }, 320);
}

document.querySelectorAll("[data-select-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    jumpToQuote({ mode: btn.dataset.selectMode });
  });
});

// ==================== CORRIDORS & FLEET TABLE ====================
const rateTableWrap = document.getElementById("vt-rate-table-wrap");

function renderRateTable(tab) {
  activeRateTab = tab;
  document.querySelectorAll("[data-rate-tab]").forEach((btn) => {
    const active = btn.dataset.rateTab === tab;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  const data = RATE_DATA[tab] || RATE_DATA.road;
  if (!rateTableWrap) return;

  const ths = data.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const trs = data.rows.map((row, idx) => {
    const firstCol = row.label
      ? `<td class="vt-route-cell">${escapeHtml(row.label)}</td>`
      : `<td class="vt-route-cell">${escapeHtml(row.from)}<span class="vt-route-arrow" aria-hidden="true">→</span>${escapeHtml(row.to)}</td>`;
    const btnText = tab === "fleet" ? "Book This Truck" : "Get Rate";
    return `<tr>
      ${firstCol}
      <td class="vt-num">${escapeHtml(row.c2)}</td>
      <td class="vt-num">${escapeHtml(row.c3)}</td>
      <td class="vt-num">${escapeHtml(row.c4)}</td>
      <td><button type="button" class="vt-row-btn" data-rate-pick="${idx}">${btnText}</button></td>
    </tr>`;
  }).join("");

  rateTableWrap.innerHTML = `<table class="vt-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
  rateTableWrap.querySelectorAll("[data-rate-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const row = data.rows[Number(btn.dataset.ratePick)];
      if (!row) return;
      jumpToQuote({
        mode: row.mode,
        from: row.from || "",
        to: row.to || "",
        size: row.size || "",
        body: row.body || "",
        scope: row.scope || "",
      });
    });
  });
}

document.querySelectorAll("[data-rate-tab]").forEach((btn) => {
  btn.addEventListener("click", () => renderRateTable(btn.dataset.rateTab));
});
renderRateTable("road");

// ==================== LIVE SHIPMENT TRACKER ====================
const trackForm = document.getElementById("vt-track-form");
const trackInput = document.getElementById("t-query");
const trackResults = document.getElementById("t-results");
const trackBtn = document.getElementById("t-submit-btn");

function safeFromFirestoreLead(id, d) {
  const pct = Number.isFinite(Number(d.tripProgressPct))
    ? Math.max(0, Math.min(100, Math.round(Number(d.tripProgressPct))))
    : (d.booked ? 10 : 5);
  let stage = "Quote Requested";
  if (pct >= 100 || d.tripPhase === "reached") stage = "Delivered / Reached";
  else if (pct >= 75) stage = "Approaching Destination";
  else if (pct >= 25 || d.driverAddress) stage = "In Transit";
  else if (d.assignedVehicleNumber) stage = "Vehicle Assigned";
  else if (d.booked) stage = "Booking Confirmed";
  return {
    id,
    trackingCode: d.trackingCode || d.loadId || id,
    serviceMode: d.serviceMode || "road",
    subService: d.subService || "",
    from: d.loadingLocation || "",
    to: d.unloadingLocation || "",
    stage,
    statusLabel: d.tripStatusLabel || stage,
    pct,
    currentAddress: d.driverAddress || d.driverShortPlace || "",
    vehicleNumber: d.assignedVehicleNumber || d.lr?.vehicleNo || "",
    hasLr: Boolean(d.lr?.lrNo || d.lrNo),
    lrNo: d.lr?.lrNo || d.lrNo || "",
    updatedAtMs: Number(d.driverLocationUpdatedAtMs || d.createdAtMs || 0),
  };
}

function renderTrackResults(items, q) {
  if (!trackResults) return;
  trackResults.hidden = false;
  if (!items.length) {
    trackResults.innerHTML = `<p class="vt-track-empty">No shipment found for <strong>${escapeHtml(q)}</strong>. Check the Tracking ID or LR number, or call our 24/7 dispatch desk at <a href="tel:+919113265599">+91 91132 65599</a>.</p>`;
    return;
  }
  trackResults.innerHTML = items.map((item) => {
    const modeLabel = MODE_META[item.serviceMode]?.label || (item.serviceMode === "callback" ? "Callback Request" : "Freight");
    const done = item.pct >= 100;
    const updated = formatRelativeOrDate(item.updatedAtMs);
    const locLine = item.currentAddress
      ? `Last reached: ${item.currentAddress}`
      : (item.pct <= 10 ? "Dispatch desk reviewing & assigning vehicle" : item.statusLabel);
    return `
      <article class="vt-track-item">
        <div class="vt-track-top">
          <div>
            <h3 class="vt-track-route">${escapeHtml(item.from || "Origin")} <span class="vt-route-arrow" aria-hidden="true">→</span> ${escapeHtml(item.to || "Destination")}</h3>
            <div class="vt-track-meta">
              <span class="vt-mono">${escapeHtml(item.trackingCode)}</span> · ${escapeHtml(modeLabel)}${item.subService ? ` (${escapeHtml(item.subService)})` : ""}${item.vehicleNumber ? ` · Vehicle <span class="vt-mono">${escapeHtml(item.vehicleNumber)}</span>` : ""}${item.lrNo ? ` · LR <span class="vt-mono">${escapeHtml(item.lrNo)}</span>` : ""}
            </div>
          </div>
          <span class="vt-track-stage ${done ? "is-done" : ""}">${escapeHtml(item.stage)} · ${item.pct}%</span>
        </div>
        <div class="vt-progress-track" role="progressbar" aria-valuenow="${item.pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="vt-progress-fill ${done ? "is-done" : ""}" style="width:${item.pct}%"></div>
        </div>
        <div class="vt-track-foot">
          <span>${escapeHtml(locLine)}</span>
          <span>${updated ? `Updated ${escapeHtml(updated)} · ` : ""}<a href="/profile.html" class="vt-section-link">Full details in Profile →</a></span>
        </div>
      </article>`;
  }).join("");
}

trackForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = trackInput?.value.trim() || "";
  if (q.length < 4) {
    trackResults.hidden = false;
    trackResults.innerHTML = `<p class="vt-track-empty">Please enter a Tracking ID (e.g. VT-84K29M), LR number, or 10-digit mobile number.</p>`;
    return;
  }
  trackBtn.disabled = true;
  trackBtn.textContent = "Checking…";

  const byKey = new Map();
  try {
    const res = await fetch(`/api/track?q=${encodeURIComponent(q)}`, { cache: "no-store" });
    const data = await parseJsonIfOk(res);
    if (data?.ok) {
      (data.results || []).forEach((item) => {
        byKey.set(String(item.trackingCode || item.id).toUpperCase(), item);
      });
    }
  } catch {
    /* ignore */
  }

  try {
    const qUpper = q.toUpperCase();
    const qDigits = digitsOnly(q);
    const leadsCol = collection(db, "leads");
    const queries = [
      query(leadsCol, where("trackingCode", "==", qUpper), limit(3)),
      query(leadsCol, where("lrNo", "==", q), limit(3)),
      query(leadsCol, where("loadId", "==", q), limit(3)),
    ];
    if (qDigits.length === 10) {
      queries.push(query(leadsCol, where("contactPhone", "==", qDigits), limit(5)));
    }
    const snaps = await Promise.allSettled(queries.map((qr) => getDocs(qr)));
    snaps.forEach((s) => {
      if (s.status !== "fulfilled") return;
      s.value.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.status === "deleted") return;
        const item = safeFromFirestoreLead(docSnap.id, d);
        const key = String(item.trackingCode || item.id).toUpperCase();
        const prev = byKey.get(key);
        if (!prev || item.updatedAtMs > prev.updatedAtMs) {
          byKey.set(key, item);
        }
      });
    });
  } catch {
    /* ignore */
  }

  const list = Array.from(byKey.values()).sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0)).slice(0, 5);
  renderTrackResults(list, q);
  trackBtn.disabled = false;
  trackBtn.textContent = "Track Shipment";
});

// ==================== INSTANT CALLBACK FORM ====================
const cbForm = document.getElementById("vt-callback-form");
const cbPhone = document.getElementById("cb-phone");
const cbName = document.getElementById("cb-name");
const cbService = document.getElementById("cb-service");
const cbBtn = document.getElementById("cb-submit-btn");
const cbMsg = document.getElementById("cb-msg");

cbPhone?.addEventListener("input", () => {
  cbPhone.value = digitsOnly(cbPhone.value).slice(0, 10);
});

cbForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const phone = digitsOnly(cbPhone?.value);
  const name = cbName?.value.trim() || "";
  const service = cbService?.value || "Road Freight";

  if (!/^\d{10}$/.test(phone)) {
    cbMsg.hidden = false;
    cbMsg.className = "vt-callback-msg is-error";
    cbMsg.textContent = "Please enter a valid 10-digit mobile number.";
    cbPhone?.focus();
    return;
  }

  cbBtn.disabled = true;
  cbBtn.textContent = "Requesting…";
  const trackingCode = makeTrackingCode();
  const createdAtMs = Date.now();

  const payload = {
    trackingCode,
    serviceMode: "callback",
    subService: service,
    loadingLocation: "Callback Request",
    unloadingLocation: service,
    cargoSummary: `Callback for ${service}${name ? ` (${name})` : ""}`,
    contactPhone: phone,
    customerName: name,
    source: "platform-callback-band",
    createdAtMs,
  };

  let ok = false;
  try {
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await parseJsonIfOk(res);
    if (data?.ok) ok = true;
  } catch { /* ignore */ }

  try {
    await addDoc(collection(db, "leads"), {
      ...payload,
      loadId: trackingCode,
      booked: false,
      status: "searching",
      createdAt: serverTimestamp(),
    });
    ok = true;
    await sendFirestoreEmail(payload, `Callback Request (${service}): +91 ${phone}`).catch(() => {});
  } catch { /* ignore */ }

  cbBtn.disabled = false;
  cbBtn.textContent = "Request Callback";
  cbMsg.hidden = false;
  if (ok) {
    cbMsg.className = "vt-callback-msg is-ok";
    cbMsg.textContent = `Callback confirmed (Ref ${trackingCode}). Our dispatch desk will call +91 ${phone} shortly.`;
    cbForm.reset();
    trackGtagLead("callback", service);
  } else {
    cbMsg.className = "vt-callback-msg is-error";
    cbMsg.textContent = "Could not send request right now. Please call +91 91132 65599 directly.";
  }
});

// ==================== URL QUERY PREFILL ====================
const params = new URLSearchParams(window.location.search);
const urlMode = (params.get("mode") || "").toLowerCase();
const urlFrom = params.get("from") || "";
const urlTo = params.get("to") || "";
const urlTrack = params.get("track") || "";

if (urlMode && MODE_META[urlMode]) setMode(urlMode);
else setMode("road");

if (urlFrom || urlTo) {
  if (originInput && urlFrom) originInput.value = urlFrom;
  if (destInput && urlTo) destInput.value = urlTo;
  updateEstimate();
}

if (urlTrack && trackInput) {
  trackInput.value = urlTrack;
  trackForm?.dispatchEvent(new Event("submit", { cancelable: true }));
}

if (window.location.pathname === "/services") {
  document.getElementById("services")?.scrollIntoView({ behavior: "smooth" });
} else if (window.location.pathname === "/track") {
  document.getElementById("track")?.scrollIntoView({ behavior: "smooth" });
}
