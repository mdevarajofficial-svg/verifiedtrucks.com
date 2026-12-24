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
import {
  MARKET_MS,
  TEN_MIN,
  formatMmSs,
  sizeClass,
  vehicleSrc,
  vehiclesFor,
} from "/assets/booking-common.js";
import {
  attachPlaceSearch,
  drivingRoute,
  formatTravelTime,
  searchPlaces,
} from "/assets/mappls.js";

const DISPATCH_WA = "919113265599";
const ALERT_EMAIL = "mdevarajofficial@gmail.com";

const FEET_OPTIONS = [
  { value: "7", label: "7 ft (Mini · ~0.75 T)", defaultTon: 0.75 },
  { value: "8", label: "8 ft (Pickup · ~1.5 T)", defaultTon: 1.5 },
  { value: "9", label: "9 ft (Pickup · ~1.7 T)", defaultTon: 1.7 },
  { value: "10", label: "10 ft (V70 / Bada Dost · ~2 T)", defaultTon: 2 },
  { value: "12", label: "12 ft (Eicher · ~2.5 T)", defaultTon: 2.5 },
  { value: "14", label: "14 ft (Tata 407 · ~4 T)", defaultTon: 4 },
  { value: "17", label: "17 ft (1109 · ~6 T)", defaultTon: 6 },
  { value: "19", label: "19 ft (LPT · ~7 T)", defaultTon: 7 },
  { value: "20", label: "20 ft (LPT · ~9 T)", defaultTon: 9 },
  { value: "22", label: "22 ft (LCV · ~10 T)", defaultTon: 10 },
  { value: "24", label: "24 ft (LCV · ~12 T)", defaultTon: 12 },
  { value: "32", label: "32 ft (Container · ~15 T)", defaultTon: 15 },
  { value: "40", label: "40 ft (Trailer · ~25 T)", defaultTon: 25 },
];

const PER_KM_RATE = {
  7: 16, 8: 18, 9: 19, 10: 21, 12: 24, 14: 27,
  17: 33, 19: 36, 20: 38, 22: 42, 24: 46, 32: 54, 40: 68,
};

const MIN_FTL_BASE = {
  7: 1500, 8: 1800, 9: 1900, 10: 2200, 12: 3000, 14: 3800,
  17: 5500, 19: 6500, 20: 7000, 22: 8500, 24: 9500, 32: 12500, 40: 17000,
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
  ["bengaluru", "kolkata", 1870],
  ["bangalore", "coimbatore", 365],
  ["bengaluru", "coimbatore", 365],
  ["bangalore", "kochi", 550],
  ["bengaluru", "kochi", 550],
  ["bangalore", "mysore", 145],
  ["bengaluru", "mysuru", 145],
  ["bangalore", "ahmedabad", 1490],
  ["bengaluru", "ahmedabad", 1490],
  ["bangalore", "bhubaneswar", 1420],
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
  ["kolkata", "bhubaneswar", 440],
  ["indore", "pune", 600],
];

const RATE_DATA = {
  ptl: {
    headers: ["PTL Corridor", "Distance", "Normal FTL Est.", "PTL Rate (Save 50%)", "Action"],
    rows: [
      { from: "Bangalore", to: "Hyderabad", dist: "570 km", ftl: "₹15,500", ptl: "₹7,750", mode: "PTL", feet: "14", body: "container" },
      { from: "Bangalore", to: "Chennai", dist: "345 km", ftl: "₹9,500", ptl: "₹4,750", mode: "PTL", feet: "14", body: "container" },
      { from: "Bangalore", to: "Mumbai", dist: "985 km", ftl: "₹26,500", ptl: "₹13,250", mode: "PTL", feet: "14", body: "container" },
      { from: "Bangalore", to: "Pune", dist: "840 km", ftl: "₹22,500", ptl: "₹11,250", mode: "PTL", feet: "14", body: "container" },
      { from: "Delhi", to: "Mumbai", dist: "1,415 km", ftl: "₹38,000", ptl: "₹19,000", mode: "PTL", feet: "14", body: "container" },
      { from: "Chennai", to: "Hyderabad", dist: "630 km", ftl: "₹17,000", ptl: "₹8,500", mode: "PTL", feet: "14", body: "container" },
    ],
  },
  ftl: {
    headers: ["FTL Corridor", "Distance", "Est. Transit", "Indicative FTL (14 ft)", "Action"],
    rows: [
      { from: "Bangalore", to: "Hyderabad", dist: "570 km", col3: "12–16 hrs", col4: "₹14,500 – ₹17,500", mode: "FTL", feet: "14", body: "container" },
      { from: "Bangalore", to: "Chennai", dist: "345 km", col3: "8–11 hrs", col4: "₹8,500 – ₹11,500", mode: "FTL", feet: "14", body: "container" },
      { from: "Bangalore", to: "Mumbai", dist: "985 km", col3: "22–28 hrs", col4: "₹24,500 – ₹29,500", mode: "FTL", feet: "14", body: "container" },
      { from: "Delhi", to: "Mumbai", dist: "1,415 km", col3: "34–42 hrs", col4: "₹35,000 – ₹42,000", mode: "FTL", feet: "14", body: "container" },
      { from: "Mumbai", to: "Ahmedabad", dist: "525 km", col3: "11–14 hrs", col4: "₹13,500 – ₹16,500", mode: "FTL", feet: "14", body: "container" },
      { from: "Chennai", to: "Kolkata", dist: "1,670 km", col3: "42–52 hrs", col4: "₹41,000 – ₹48,000", mode: "FTL", feet: "14", body: "container" },
    ],
  },
  fleet: {
    headers: ["Truck Category", "Deck Size", "Payload Capacity", "Body Options", "Action"],
    rows: [
      { label: "Tata Ace Mini Truck", col2: "7 ft", col3: "0.75 T", col4: "Closed / Open", mode: "PTL", feet: "7", body: "open" },
      { label: "Tata Intra / Bolero Pickup", col2: "8–9 ft", col3: "1.5 – 1.7 T", col4: "Closed / Open", mode: "PTL", feet: "8", body: "open" },
      { label: "Intra V70 / Bada Dost", col2: "10–12 ft", col3: "2 – 2.5 T", col4: "Closed / Open", mode: "PTL", feet: "10", body: "container" },
      { label: "Tata 407 / Eicher 2049", col2: "14 ft", col3: "3.5 – 4.5 T", col4: "Closed / Open", mode: "PTL", feet: "14", body: "container" },
      { label: "Tata 1109 / Eicher 2059", col2: "17 ft", col3: "5 – 7 T", col4: "Closed / Open", mode: "FTL", feet: "17", body: "container" },
      { label: "Tata LPT 20–24 ft", col2: "20–24 ft", col3: "9 – 12 T", col4: "Closed / Open", mode: "FTL", feet: "20", body: "container" },
      { label: "32 ft Multi-Axle Container", col2: "32 ft", col3: "15 T", col4: "Closed / Open", mode: "FTL", feet: "32", body: "container" },
      { label: "40 ft Heavy Trailer", col2: "40 ft", col3: "25 T", col4: "Open / Container", mode: "FTL", feet: "40", body: "open" },
    ],
  },
};

let currentUser = null;
const controllers = new Map();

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

function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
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

function calculateFares({ km, feet, bodyType, mode }) {
  const ft = Number(feet) || 14;
  const dist = Number(km) || 0;
  if (!dist) return null;
  const perKm = PER_KM_RATE[ft] || 27;
  const minBase = MIN_FTL_BASE[ft] || 3800;
  const bodyMult = bodyType === "open" ? 0.95 : 1;
  const ftlMid = Math.round(Math.max(minBase, dist * perKm * bodyMult) / 250) * 250;
  const ptlMid = Math.round((ftlMid * 0.5) / 100) * 100;
  if (mode === "PTL") {
    return {
      km: dist,
      ftlMid,
      ptlMid,
      low: Math.round((ptlMid * 0.92) / 100) * 100,
      high: Math.round((ptlMid * 1.1) / 100) * 100,
      savings: Math.max(0, ftlMid - ptlMid),
      label: formatInr(ptlMid),
      sub: `Save ${formatInr(ftlMid - ptlMid)} (50%)`,
    };
  }
  return {
    km: dist,
    ftlMid,
    ptlMid,
    low: Math.round((ftlMid * 0.92) / 250) * 250,
    high: Math.round((ftlMid * 1.12) / 250) * 250,
    savings: 0,
    label: formatInr(ftlMid),
    sub: `${dist} km · Full truck`,
  };
}

function formatReadableDate(iso) {
  if (!iso) return "—";
  try {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function formatDateTime(ms) {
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

function trackGtagLead(subService, label) {
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", "generate_lead", {
        event_category: `road_${subService.toLowerCase()}`,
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

// ==================== ALERT EMAIL ====================
function buildAlertEmailHtml(payload) {
  const isPtl = payload.subService === "PTL";
  const waCustomer = `https://wa.me/91${payload.contactPhone}?text=${encodeURIComponent(
    `Hello! Greetings from Verified Trucks (Nivinnya Transport & Logistics).\nWe received your ${isPtl ? "PTL (50% Cost-Effective)" : "FTL (Full Truck)"} booking request (${payload.trackingCode}):\n• Loading: ${payload.loadingLocation}\n• Unloading: ${payload.unloadingLocation}\n• Truck: ${payload.sizeFeet} ft ${payload.bodyType === "open" ? "Open" : "Closed / Container"}\n• Tonnage: ${payload.tonnage} T\n• Loading Date: ${payload.pickupDate}\nCalling shortly with your confirmed rate.`
  )}`;
  const rows = [
    ["Tracking ID", payload.trackingCode],
    ["Load Type", isPtl ? "PTL (Part Truck Load — Save 50%)" : "FTL (Full Truck Load)"],
    ["Loading Location", payload.loadingLocation],
    ["Unloading Location", payload.unloadingLocation],
    ["Vehicle Feet", `${payload.sizeFeet} ft (${payload.vehicleName || "Standard"})`],
    ["Tonnage", `${payload.tonnage} T`],
    ["Body Type", payload.bodyType === "open" ? "Open Body" : "Closed / Container"],
    ["Loading Date", payload.pickupDate],
    ["Contact Phone", `+91 ${payload.contactPhone}`],
    ["Indicative Estimate", payload.estimateText || "To be confirmed"],
  ];
  const trs = rows.map(([k, v]) => (
    `<tr><td style="padding:9px 12px;border-bottom:1px solid #d5e0eb;color:#33455c;width:40%;font-size:14px;">${escapeHtml(k)}</td>`
    + `<td style="padding:9px 12px;border-bottom:1px solid #d5e0eb;color:#061326;font-weight:700;font-size:14px;">${escapeHtml(v)}</td></tr>`
  )).join("");

  return `<!DOCTYPE html><html><body style="margin:0;padding:20px;background:#f4f7fa;font-family:Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #d5e0eb;border-radius:12px;overflow:hidden;">
      <tr><td style="padding:20px 24px;background:#061326;color:#fff;">
        <div style="font-size:12px;color:#a3e635;font-weight:700;">Verified Trucks · 10-Min ${escapeHtml(payload.subService)} Lead</div>
        <div style="font-size:19px;font-weight:700;margin-top:6px;">${escapeHtml(payload.loadingLocation)} → ${escapeHtml(payload.unloadingLocation)}</div>
        <div style="font-size:13px;opacity:0.9;margin-top:4px;">Ref: ${escapeHtml(payload.trackingCode)}</div>
      </td></tr>
      <tr><td style="padding:8px 12px 16px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${trs}</table></td></tr>
      <tr><td style="padding:0 20px 22px;">
        <a href="tel:+91${escapeHtml(payload.contactPhone)}" style="display:inline-block;padding:10px 16px;background:#a3e635;color:#061326;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;margin-right:8px;">Call ${escapeHtml(payload.contactPhone)}</a>
        <a href="${escapeHtml(waCustomer)}" style="display:inline-block;padding:10px 16px;background:#16a34a;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;">WhatsApp Customer</a>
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
        `Type: ${payload.subService}`,
        `Loading: ${payload.loadingLocation}`,
        `Unloading: ${payload.unloadingLocation}`,
        `Truck: ${payload.sizeFeet} ft ${payload.bodyType}`,
        `Tonnage: ${payload.tonnage} T`,
        `Date: ${payload.pickupDate}`,
        `Phone: +91 ${payload.contactPhone}`,
      ].join("\n"),
      html: buildAlertEmailHtml(payload),
    },
  });
}

// ==================== REUSABLE STRICT 7-FIELD FORM CONTROLLER ====================
function renderSevenFieldForm(idPrefix, mode) {
  const isPtl = mode === "PTL";
  const today = todayIso();
  const optionsHtml = FEET_OPTIONS.map((o) => (
    `<option value="${o.value}"${o.value === "14" ? " selected" : ""}>${escapeHtml(o.label)}</option>`
  )).join("");

  return `
    <div class="vt-grid-2">
      <div class="vt-field form-field">
        <label for="${idPrefix}-from">Loading location</label>
        <input type="text" id="${idPrefix}-from" name="loadingLocation" required autocomplete="off" placeholder="e.g. Bangalore" />
      </div>
      <div class="vt-field form-field">
        <label for="${idPrefix}-to">Unloading location</label>
        <input type="text" id="${idPrefix}-to" name="unloadingLocation" required autocomplete="off" placeholder="e.g. Hyderabad" />
      </div>
    </div>

    <div class="vt-grid-2 is-mobile-pair">
      <div class="vt-field">
        <label for="${idPrefix}-feet">Vehicle size (ft)</label>
        <select id="${idPrefix}-feet" name="sizeFeet" required>
          ${optionsHtml}
        </select>
      </div>
      <div class="vt-field">
        <label for="${idPrefix}-ton">Tonnage (MT)</label>
        <input type="number" id="${idPrefix}-ton" name="tonnage" required min="0.1" max="50" step="0.1" inputmode="decimal" placeholder="e.g. 3.5" />
      </div>
    </div>

    <div class="vt-grid-2">
      <div class="vt-field">
        <label id="${idPrefix}-body-label">Closed or Open vehicle</label>
        <div class="vt-body-toggle" role="group" aria-labelledby="${idPrefix}-body-label">
          <button type="button" class="vt-body-opt is-active" data-body-val="container">Closed</button>
          <button type="button" class="vt-body-opt" data-body-val="open">Open</button>
        </div>
        <input type="hidden" name="bodyType" value="container" />
      </div>
      <div class="vt-field">
        <label for="${idPrefix}-date">Loading date</label>
        <input type="date" id="${idPrefix}-date" name="pickupDate" required min="${today}" value="${today}" />
      </div>
    </div>

    <div class="vt-field">
      <label for="${idPrefix}-phone">Contact phone number</label>
      <div class="vt-phone-wrap">
        <span class="vt-phone-prefix">+91</span>
        <input type="tel" id="${idPrefix}-phone" name="contactPhone" required inputmode="numeric" maxlength="10" autocomplete="tel" placeholder="10-digit mobile number" />
      </div>
    </div>

    <div class="vt-truck-preview" data-truck-preview>
      <div class="vt-truck-thumb">
        <img data-truck-img src="/assets/vehicles/tata-407-container.png" alt="Selected truck preview" referrerpolicy="no-referrer" />
      </div>
      <div class="vt-truck-info">
        <strong data-truck-name>14 ft · Tata 407 · Closed</strong>
        <span data-truck-meta>Ready for 10-min dispatch match</span>
      </div>
      <div class="vt-truck-est">
        <strong data-est-price>Enter route</strong>
        <span data-est-sub>${isPtl ? "PTL saves 50%" : "Full truck"}</span>
      </div>
    </div>

    <p class="vt-form-msg" data-form-msg hidden role="alert"></p>

    <button type="submit" class="vt-submit-btn${isPtl ? "" : " is-navy"}" data-submit-btn>
      ${isPtl ? "Book PTL — Save 50% in 10 Min" : "Book Full Truck in 10 Min"}
    </button>
    <p class="vt-form-footnote">No login required · GST invoice &amp; digital LR included</p>
  `;
}

function mountBookingWidget(card) {
  const widgetKey = card.dataset.bookingWidget || "widget";
  const fixedMode = card.dataset.fixedMode || null;
  let mode = fixedMode || card.dataset.defaultMode || "PTL";
  let bodyType = "container";
  let pickupPlace = null;
  let dropPlace = null;
  let resolvedRoute = null;
  let routeSeq = 0;
  let timerId = null;

  const formWrap = card.querySelector("[data-form-wrap]");
  const confirmWrap = card.querySelector("[data-confirm-wrap]");
  const form = card.querySelector("[data-booking-form]");
  const formTitle = card.querySelector("[data-form-title]");
  const formSubtitle = card.querySelector("[data-form-subtitle]");
  const rateBadge = card.querySelector("[data-rate-badge]");

  if (!form || !formWrap || !confirmWrap) return null;

  form.innerHTML = renderSevenFieldForm(`vt-${widgetKey}`, mode);

  const fromInput = form.querySelector('[name="loadingLocation"]');
  const toInput = form.querySelector('[name="unloadingLocation"]');
  const feetSelect = form.querySelector('[name="sizeFeet"]');
  const tonInput = form.querySelector('[name="tonnage"]');
  const bodyHidden = form.querySelector('[name="bodyType"]');
  const dateInput = form.querySelector('[name="pickupDate"]');
  const phoneInput = form.querySelector('[name="contactPhone"]');
  const msgEl = form.querySelector("[data-form-msg]");
  const submitBtn = form.querySelector("[data-submit-btn]");
  const truckImg = form.querySelector("[data-truck-img]");
  const truckName = form.querySelector("[data-truck-name]");
  const truckMeta = form.querySelector("[data-truck-meta]");
  const estPrice = form.querySelector("[data-est-price]");
  const estSub = form.querySelector("[data-est-sub]");

  function setMsg(text, kind = "error") {
    if (!msgEl) return;
    if (!text) {
      msgEl.hidden = true;
      msgEl.textContent = "";
      return;
    }
    msgEl.hidden = false;
    msgEl.textContent = text;
    msgEl.className = `vt-form-msg ${kind === "ok" ? "is-ok" : "is-error"}`;
  }

  function syncModeUi() {
    const isPtl = mode === "PTL";
    card.querySelectorAll("[data-switch-mode]").forEach((btn) => {
      const active = btn.dataset.switchMode === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (rateBadge && !fixedMode) {
      rateBadge.textContent = isPtl ? "UP TO 50% OFF" : "DEDICATED TRUCK";
    }
    if (formTitle && !fixedMode) {
      formTitle.textContent = isPtl ? "Book PTL — Save 50%" : "Book Full Truck (FTL)";
    }
    if (formSubtitle && !fixedMode) {
      formSubtitle.textContent = isPtl
        ? "7 details · Same safe transport at half the cost"
        : "7 details · Dedicated vehicle booked in 10 min";
    }
    if (submitBtn && !submitBtn.disabled) {
      submitBtn.classList.toggle("is-navy", !isPtl);
      submitBtn.textContent = isPtl
        ? "Book PTL — Save 50% in 10 Min"
        : "Book Full Truck in 10 Min";
    }
    updatePreview();
  }

  function syncBodyUi() {
    if (bodyHidden) bodyHidden.value = bodyType;
    form.querySelectorAll("[data-body-val]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.bodyVal === bodyType);
    });
    updatePreview();
  }

  function currentEstimate() {
    const km = resolvedRoute?.km ?? lookupKnownDistance(fromInput?.value, toInput?.value);
    return calculateFares({
      km,
      feet: feetSelect?.value || "14",
      bodyType,
      mode,
    });
  }

  function updatePreview() {
    const feet = Number(feetSelect?.value) || 14;
    const vehicle = vehiclesFor(feet, bodyType)[0] || { id: "tata-407", name: "Tata 407", make: "Tata", bodies: ["open", "container"], image: "tata-407" };
    const src = vehicleSrc(vehicle, bodyType);
    const bodyLabel = bodyType === "open" ? "Open" : "Closed";
    if (truckImg && truckImg.getAttribute("src") !== src) {
      truckImg.src = src;
      truckImg.alt = `${feet} ft ${vehicle.name} ${bodyLabel}`;
      truckImg.onerror = () => {
        truckImg.onerror = null;
        truckImg.src = bodyType === "open" ? "/assets/truck-open-medium.png" : "/assets/truck-container-medium.png";
      };
    }
    if (truckName) {
      truckName.textContent = `${feet} ft · ${vehicle.name} · ${bodyLabel}`;
    }
    const est = currentEstimate();
    if (est) {
      if (truckMeta) {
        truckMeta.textContent = resolvedRoute?.durationSec
          ? `${est.km} km · ~${formatTravelTime(resolvedRoute.durationSec)}`
          : `${est.km} km · 10-min dispatch target`;
      }
      if (estPrice) estPrice.textContent = est.label;
      if (estSub) estSub.textContent = est.sub;
    } else {
      if (truckMeta) truckMeta.textContent = "Ready for 10-min dispatch match";
      if (estPrice) estPrice.textContent = "Enter route";
      if (estSub) estSub.textContent = mode === "PTL" ? "PTL saves 50%" : "Full truck";
    }
  }

  async function maybeFetchRoute() {
    if (!pickupPlace || !dropPlace) {
      resolvedRoute = null;
      updatePreview();
      return;
    }
    const seq = ++routeSeq;
    try {
      const r = await drivingRoute(pickupPlace, dropPlace);
      if (seq === routeSeq) {
        resolvedRoute = r;
        updatePreview();
      }
    } catch {
      if (seq === routeSeq) {
        resolvedRoute = null;
        updatePreview();
      }
    }
  }

  // Bind mode switch (Hero only)
  card.querySelectorAll("[data-switch-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      mode = btn.dataset.switchMode === "FTL" ? "FTL" : "PTL";
      syncModeUi();
    });
  });

  // Bind body toggle
  form.querySelectorAll("[data-body-val]").forEach((btn) => {
    btn.addEventListener("click", () => {
      bodyType = btn.dataset.bodyVal === "open" ? "open" : "container";
      syncBodyUi();
    });
  });

  // Mappls place search
  attachPlaceSearch(fromInput, (place) => {
    pickupPlace = place;
    maybeFetchRoute();
    updatePreview();
  });
  attachPlaceSearch(toInput, (place) => {
    dropPlace = place;
    maybeFetchRoute();
    updatePreview();
  });

  [fromInput, toInput, feetSelect, tonInput].forEach((el) => {
    el?.addEventListener("input", updatePreview);
    el?.addEventListener("change", updatePreview);
  });

  phoneInput?.addEventListener("input", () => {
    phoneInput.value = digitsOnly(phoneInput.value).slice(0, 10);
  });

  function showConfirmation(payload) {
    if (timerId) clearInterval(timerId);
    const endsAt = Date.now() + TEN_MIN;
    const circumference = 2 * Math.PI * 30;
    const isPtl = payload.subService === "PTL";
    const waText = [
      `Hello Verified Trucks! I just booked a ${isPtl ? "PTL (Save 50%)" : "FTL (Full Truck)"} request.`,
      `Tracking ID: ${payload.trackingCode}`,
      `Loading: ${payload.loadingLocation}`,
      `Unloading: ${payload.unloadingLocation}`,
      `Vehicle: ${payload.sizeFeet} ft ${payload.bodyType === "open" ? "Open" : "Closed / Container"}`,
      `Tonnage: ${payload.tonnage} T`,
      `Loading Date: ${payload.pickupDate}`,
      `Phone: ${payload.contactPhone}`,
      "Please share the confirmed rate within 10 minutes.",
    ].join("\n");

    confirmWrap.innerHTML = `
      <div class="vt-confirm-wrap">
        <div class="vt-confirm-head">
          <div class="vt-stopwatch" aria-label="10 minute dispatch countdown">
            <svg viewBox="0 0 72 72">
              <circle class="vt-sw-track" cx="36" cy="36" r="30" />
              <circle class="vt-sw-ring" cx="36" cy="36" r="30" data-sw-ring />
            </svg>
            <div class="vt-sw-time" data-sw-time>10:00</div>
          </div>
          <div>
            <h3>Matching your truck now</h3>
            <p>Our dispatch desk is finding the best ${isPtl ? "50% lower-cost PTL" : "dedicated FTL"} vehicle for your 10-min match.</p>
          </div>
        </div>

        <div class="vt-ref-bar">
          <div>
            <span>Tracking Reference ID</span>
            <strong>${escapeHtml(payload.trackingCode)}</strong>
          </div>
          <button type="button" class="vt-copy-btn" data-copy-ref>Copy ID</button>
        </div>

        <dl class="vt-confirm-dl">
          <div><dt>Type</dt><dd>${isPtl ? "PTL (Save 50%)" : "FTL (Full Truck)"}</dd></div>
          <div><dt>Loading Date</dt><dd>${escapeHtml(formatReadableDate(payload.pickupDate))}</dd></div>
          <div><dt>Loading</dt><dd>${escapeHtml(payload.loadingLocation)}</dd></div>
          <div><dt>Unloading</dt><dd>${escapeHtml(payload.unloadingLocation)}</dd></div>
          <div><dt>Truck &amp; Body</dt><dd>${escapeHtml(payload.sizeFeet)} ft · ${payload.bodyType === "open" ? "Open" : "Closed"}</dd></div>
          <div><dt>Tonnage</dt><dd class="vt-mono">${escapeHtml(payload.tonnage)} T</dd></div>
          <div><dt>Phone</dt><dd class="vt-mono">+91 ${escapeHtml(payload.contactPhone)}</dd></div>
          <div><dt>Est. Fare</dt><dd class="vt-mono">${escapeHtml(payload.estimateText || "On call")}</dd></div>
        </dl>

        <div class="vt-confirm-actions">
          <a href="https://wa.me/${DISPATCH_WA}?text=${encodeURIComponent(waText)}" target="_blank" rel="noopener noreferrer" class="vt-btn-wa">Send Details on WhatsApp</a>
          <a href="tel:+919113265599" class="vt-btn-ghost-light">Call Dispatch: +91 91132 65599</a>
        </div>

        <div class="vt-confirm-foot">
          <button type="button" class="vt-text-btn" data-book-another>Book another shipment</button>
          <a href="/profile.html">View in Profile →</a>
        </div>
      </div>
    `;

    formWrap.hidden = true;
    confirmWrap.hidden = false;

    const ringEl = confirmWrap.querySelector("[data-sw-ring]");
    const timeEl = confirmWrap.querySelector("[data-sw-time]");
    if (ringEl) {
      ringEl.style.strokeDasharray = String(circumference);
      ringEl.style.strokeDashoffset = "0";
    }

    const tick = () => {
      const rem = Math.max(0, endsAt - Date.now());
      if (timeEl) timeEl.textContent = formatMmSs(rem);
      if (ringEl) {
        const elapsed = TEN_MIN - rem;
        ringEl.style.strokeDashoffset = String(circumference * (elapsed / TEN_MIN));
      }
      if (rem <= 0 && timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    };
    tick();
    timerId = setInterval(tick, 1000);

    confirmWrap.querySelector("[data-copy-ref]")?.addEventListener("click", async (ev) => {
      const b = ev.currentTarget;
      try {
        await navigator.clipboard.writeText(payload.trackingCode);
        b.textContent = "Copied";
        setTimeout(() => { b.textContent = "Copy ID"; }, 1800);
      } catch {
        b.textContent = payload.trackingCode;
      }
    });

    confirmWrap.querySelector("[data-book-another]")?.addEventListener("click", () => {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      confirmWrap.hidden = true;
      formWrap.hidden = false;
      form.reset();
      if (dateInput) dateInput.value = todayIso();
      bodyType = "container";
      pickupPlace = null;
      dropPlace = null;
      resolvedRoute = null;
      syncBodyUi();
      syncModeUi();
      fromInput?.focus();
    });

    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setMsg("");

    const origin = fromInput.value.trim();
    const dest = toInput.value.trim();
    const sizeFeet = feetSelect.value;
    const tonnageNum = Number(tonInput.value);
    const pickupDate = dateInput.value.trim();
    const contactPhone = digitsOnly(phoneInput.value);

    if (origin.length < 2) {
      setMsg("Please enter the loading location.");
      fromInput.focus();
      return;
    }
    if (dest.length < 2) {
      setMsg("Please enter the unloading location.");
      toInput.focus();
      return;
    }
    if (!Number.isFinite(tonnageNum) || tonnageNum <= 0 || tonnageNum > 50) {
      setMsg("Please enter a valid tonnage (0.1 to 50 MT).");
      tonInput.focus();
      return;
    }
    if (!pickupDate) {
      setMsg("Please choose your required loading date.");
      dateInput.focus();
      return;
    }
    if (!/^\d{10}$/.test(contactPhone)) {
      setMsg("Please enter a valid 10-digit contact phone number.");
      phoneInput.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Confirming your 10-min slot…";

    try {
      // Attempt fast place/distance enrichment without delaying the lead
      if (!pickupPlace || !dropPlace) {
        const quickFind = (q) => Promise.race([
          searchPlaces(q).then((hits) => hits[0] || null).catch(() => null),
          new Promise((r) => setTimeout(() => r(null), 1400)),
        ]);
        const [p, d] = await Promise.all([
          pickupPlace ? Promise.resolve(pickupPlace) : quickFind(origin),
          dropPlace ? Promise.resolve(dropPlace) : quickFind(dest),
        ]);
        if (p) pickupPlace = p;
        if (d) dropPlace = d;
        if (pickupPlace && dropPlace && !resolvedRoute) {
          resolvedRoute = await Promise.race([
            drivingRoute(pickupPlace, dropPlace).catch(() => null),
            new Promise((r) => setTimeout(() => r(null), 1600)),
          ]);
        }
      }

      const est = currentEstimate();
      const trackingCode = makeTrackingCode();
      const createdAtMs = Date.now();
      const endsAt = createdAtMs + MARKET_MS;
      const vehicle = vehiclesFor(Number(sizeFeet) || 14, bodyType)[0] || null;
      const bodyLabel = bodyType === "open" ? "Open" : "Closed / Container";

      const payload = {
        trackingCode,
        serviceMode: "road",
        subService: mode,
        loadingLocation: origin,
        unloadingLocation: dest,
        pickupAddress: pickupPlace?.address || origin,
        dropAddress: dropPlace?.address || dest,
        pickupLat: Number.isFinite(pickupPlace?.lat) ? pickupPlace.lat : null,
        pickupLng: Number.isFinite(pickupPlace?.lng) ? pickupPlace.lng : null,
        dropLat: Number.isFinite(dropPlace?.lat) ? dropPlace.lat : null,
        dropLng: Number.isFinite(dropPlace?.lng) ? dropPlace.lng : null,
        distanceKm: est?.km ?? resolvedRoute?.km ?? null,
        durationSec: Number.isFinite(resolvedRoute?.durationSec) ? resolvedRoute.durationSec : null,
        travelTime: resolvedRoute?.durationSec ? formatTravelTime(resolvedRoute.durationSec) : "",
        sizeFeet,
        bodyType,
        tonnage: String(tonnageNum),
        vehicleId: vehicle?.id || null,
        vehicleName: vehicle?.name || "",
        vehicleMake: vehicle?.make || "",
        sizeClass: sizeClass(sizeFeet),
        pickupDate,
        cargoSummary: `${mode} · ${sizeFeet} ft ${bodyLabel} · ${tonnageNum} T · ${pickupDate}`,
        estimatedPriceLow: est?.low ?? null,
        estimatedPriceHigh: est?.high ?? null,
        estimateText: est ? `${formatInr(est.low)} – ${formatInr(est.high)}` : "",
        contactPhone,
        customerEmail: currentUser?.email || "",
        posterUid: currentUser?.uid || null,
        customerUid: currentUser?.uid || null,
        source: `web-${widgetKey}-${mode.toLowerCase()}`,
        createdAtMs,
      };

      // 1. Always persist to backend API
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

      // 2. Sync to Firestore (strictly omitting contactPhone on /loads per firestore.rules)
      let fsOk = false;
      try {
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
          serviceMode: "road",
          subService: payload.subService,
          trackingCode: payload.trackingCode,
          sizeFt: Number(sizeFeet) || 14,
          sizeFeet,
          bodyType,
          tonnage: String(tonnageNum),
          pickupDate,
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
          createdAt: serverTimestamp(),
          createdAtMs,
        });

        const leadRef = await addDoc(collection(db, "leads"), {
          ...payload,
          loadId: loadRef.id,
          booked: false,
          status: "searching",
          timerEndsAt: endsAt,
          page: window.location.pathname,
          createdAt: serverTimestamp(),
        });
        fsOk = Boolean(leadRef?.id);

        await sendFirestoreEmail(
          payload,
          `New 10-Min ${payload.subService} Lead: ${payload.loadingLocation} → ${payload.unloadingLocation} (${payload.trackingCode})`
        ).catch(() => {});
      } catch {
        fsOk = false;
      }

      if (!serverOk && !fsOk) {
        setMsg("Could not submit due to a network error. Please call +91 91132 65599 directly.");
        return;
      }

      trackGtagLead(payload.subService, `${origin} -> ${dest}`);
      showConfirmation(payload);
    } finally {
      submitBtn.disabled = false;
      syncModeUi();
    }
  });

  function prefill({ targetMode, from, to, feet, body, tonnage } = {}) {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if (!confirmWrap.hidden) {
      confirmWrap.hidden = true;
      formWrap.hidden = false;
    }
    if (targetMode && !fixedMode) {
      mode = targetMode.toUpperCase() === "FTL" ? "FTL" : "PTL";
    }
    if (from && fromInput) {
      fromInput.value = from;
      pickupPlace = null;
    }
    if (to && toInput) {
      toInput.value = to;
      dropPlace = null;
    }
    if (feet && feetSelect) {
      const hasOpt = Array.from(feetSelect.options).some((o) => o.value === String(feet));
      if (hasOpt) feetSelect.value = String(feet);
    }
    if (body && (body === "open" || body === "container")) {
      bodyType = body;
      syncBodyUi();
    }
    if (tonnage && tonInput) {
      tonInput.value = String(tonnage);
    }
    resolvedRoute = null;
    syncModeUi();
    updatePreview();
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => {
      if (from && to && !tonInput.value) tonInput.focus();
      else if (from && to && phoneInput) phoneInput.focus();
      else fromInput?.focus();
    }, 340);
  }

  syncBodyUi();
  syncModeUi();
  return { prefill };
}

document.querySelectorAll("[data-booking-widget]").forEach((el) => {
  const key = el.dataset.bookingWidget;
  const ctrl = mountBookingWidget(el);
  if (ctrl) controllers.set(key, ctrl);
});

// ==================== INTERACTIVE FTL VS PTL 50% SAVINGS CALCULATOR ====================
const calcRoute = document.getElementById("calc-route");
const calcFeet = document.getElementById("calc-feet");
const calcTon = document.getElementById("calc-tonnage");
const calcTonLabel = document.getElementById("calc-ton-label");
const calcFtlPrice = document.getElementById("calc-ftl-price");
const calcPtlPrice = document.getElementById("calc-ptl-price");
const calcFtlBar = document.getElementById("calc-ftl-bar");
const calcPtlBar = document.getElementById("calc-ptl-bar");
const calcSaveAmt = document.getElementById("calc-save-amt");
const calcApplyBtn = document.getElementById("calc-apply-btn");

function updateSavingsCalc() {
  if (!calcRoute || !calcFeet || !calcTon) return;
  const [kmStr, from, to] = (calcRoute.value || "570|Bangalore|Hyderabad").split("|");
  const km = Number(kmStr) || 570;
  const ft = Number(calcFeet.value) || 14;
  const ton = Number(calcTon.value) || 3;
  if (calcTonLabel) calcTonLabel.textContent = `${ton} T`;

  const perKm = PER_KM_RATE[ft] || 27;
  const minBase = MIN_FTL_BASE[ft] || 3800;
  const tonFactor = 1 + Math.max(0, ton - 3) * 0.025;
  const ftl = Math.round((Math.max(minBase, km * perKm) * tonFactor) / 250) * 250;
  const ptl = Math.round((ftl * 0.5) / 100) * 100;
  const save = ftl - ptl;

  if (calcFtlPrice) calcFtlPrice.textContent = formatInr(ftl);
  if (calcPtlPrice) calcPtlPrice.textContent = formatInr(ptl);
  if (calcSaveAmt) calcSaveAmt.textContent = `Save ${formatInr(save)} (50%)`;
  if (calcFtlBar) calcFtlBar.style.transform = "scaleX(1)";
  if (calcPtlBar) calcPtlBar.style.transform = `scaleX(${Math.max(0.2, ptl / Math.max(1, ftl))})`;

  return { from, to, ft, ton };
}

[calcRoute, calcFeet, calcTon].forEach((el) => {
  el?.addEventListener("input", updateSavingsCalc);
  el?.addEventListener("change", updateSavingsCalc);
});
updateSavingsCalc();

calcApplyBtn?.addEventListener("click", () => {
  const vals = updateSavingsCalc();
  const target = controllers.get("ptl") || controllers.get("hero");
  if (target && vals) {
    target.prefill({
      targetMode: "PTL",
      from: vals.from,
      to: vals.to,
      feet: vals.ft,
      tonnage: vals.ton,
      body: "container",
    });
  }
});

// ==================== CORRIDOR & FLEET TABLE ====================
const rateTableWrap = document.getElementById("vt-rate-table-wrap");

function renderRateTable(tab) {
  document.querySelectorAll("[data-rate-tab]").forEach((btn) => {
    const active = btn.dataset.rateTab === tab;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  const data = RATE_DATA[tab] || RATE_DATA.ptl;
  if (!rateTableWrap) return;

  const ths = data.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const trs = data.rows.map((row, idx) => {
    if (tab === "ptl") {
      return `<tr>
        <td class="vt-route-cell">${escapeHtml(row.from)}<span class="vt-route-arrow" aria-hidden="true">→</span>${escapeHtml(row.to)}</td>
        <td class="vt-mono">${escapeHtml(row.dist)}</td>
        <td class="vt-mono vt-strike">${escapeHtml(row.ftl)}</td>
        <td class="vt-save-num">${escapeHtml(row.ptl)}</td>
        <td><button type="button" class="vt-row-btn" data-rate-pick="${idx}">Book PTL 50% Off</button></td>
      </tr>`;
    }
    if (tab === "ftl") {
      return `<tr>
        <td class="vt-route-cell">${escapeHtml(row.from)}<span class="vt-route-arrow" aria-hidden="true">→</span>${escapeHtml(row.to)}</td>
        <td class="vt-mono">${escapeHtml(row.dist)}</td>
        <td class="vt-num">${escapeHtml(row.col3)}</td>
        <td class="vt-mono">${escapeHtml(row.col4)}</td>
        <td><button type="button" class="vt-row-btn" data-rate-pick="${idx}">Book FTL</button></td>
      </tr>`;
    }
    return `<tr>
      <td class="vt-route-cell">${escapeHtml(row.label)}</td>
      <td class="vt-mono">${escapeHtml(row.col2)}</td>
      <td class="vt-num">${escapeHtml(row.col3)}</td>
      <td>${escapeHtml(row.col4)}</td>
      <td><button type="button" class="vt-row-btn" data-rate-pick="${idx}">Book This Truck</button></td>
    </tr>`;
  }).join("");

  rateTableWrap.innerHTML = `<table class="vt-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
  rateTableWrap.querySelectorAll("[data-rate-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const row = data.rows[Number(btn.dataset.ratePick)];
      if (!row) return;
      const target = row.mode === "PTL"
        ? (controllers.get("ptl") || controllers.get("hero"))
        : (controllers.get("ftl") || controllers.get("hero"));
      target?.prefill({
        targetMode: row.mode,
        from: row.from || "",
        to: row.to || "",
        feet: row.feet || "14",
        body: row.body || "container",
      });
    });
  });
}

document.querySelectorAll("[data-rate-tab]").forEach((btn) => {
  btn.addEventListener("click", () => renderRateTable(btn.dataset.rateTab));
});
renderRateTable("ptl");

// ==================== INLINE LIVE SHIPMENT TRACKER ====================
const trackForm = document.getElementById("vt-track-form");
const trackInput = document.getElementById("t-query");
const trackResults = document.getElementById("t-results");
const trackBtn = document.getElementById("t-submit-btn");

function safeFromFirestoreLead(id, d) {
  const pct = Number.isFinite(Number(d.tripProgressPct))
    ? Math.max(0, Math.min(100, Math.round(Number(d.tripProgressPct))))
    : (d.booked ? 15 : 8);
  let stage = "Matching Truck (10-Min Window)";
  if (pct >= 100 || d.tripPhase === "reached") stage = "Delivered / Reached";
  else if (pct >= 75) stage = "Approaching Destination";
  else if (pct >= 25 || d.driverAddress) stage = "In Transit";
  else if (d.assignedVehicleNumber) stage = "Vehicle Assigned";
  else if (d.booked) stage = "Booking Confirmed";
  return {
    id,
    trackingCode: d.trackingCode || d.loadId || id,
    subService: d.subService || "PTL",
    from: d.loadingLocation || "",
    to: d.unloadingLocation || "",
    stage,
    statusLabel: d.tripStatusLabel || stage,
    pct,
    currentAddress: d.driverAddress || d.driverShortPlace || "",
    vehicleNumber: d.assignedVehicleNumber || d.lr?.vehicleNo || "",
    lrNo: d.lr?.lrNo || d.lrNo || "",
    updatedAtMs: Number(d.driverLocationUpdatedAtMs || d.createdAtMs || 0),
  };
}

function renderTrackResults(items, q) {
  if (!trackResults) return;
  trackResults.hidden = false;
  if (!items.length) {
    trackResults.innerHTML = `<p class="vt-track-empty">No shipment found for <strong>${escapeHtml(q)}</strong>. Check your Tracking ID or LR number, or call <a href="tel:+919113265599">+91 91132 65599</a>.</p>`;
    return;
  }
  trackResults.innerHTML = items.map((item) => {
    const done = item.pct >= 100;
    const updated = formatDateTime(item.updatedAtMs);
    const locLine = item.currentAddress
      ? `Last reached: ${item.currentAddress}`
      : item.statusLabel;
    return `
      <article class="vt-track-item">
        <div class="vt-track-top">
          <div>
            <h3 class="vt-track-route">${escapeHtml(item.from || "Origin")} <span class="vt-route-arrow" aria-hidden="true">→</span> ${escapeHtml(item.to || "Destination")}</h3>
            <div class="vt-track-meta">
              <span class="vt-mono">${escapeHtml(item.trackingCode)}</span> · ${escapeHtml(item.subService || "Road")}${item.vehicleNumber ? ` · Vehicle <span class="vt-mono">${escapeHtml(item.vehicleNumber)}</span>` : ""}${item.lrNo ? ` · LR <span class="vt-mono">${escapeHtml(item.lrNo)}</span>` : ""}
            </div>
          </div>
          <span class="vt-track-stage${done ? " is-done" : ""}">${escapeHtml(item.stage)} · ${item.pct}%</span>
        </div>
        <div class="vt-progress-track" role="progressbar" aria-valuenow="${item.pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="vt-progress-fill${done ? " is-done" : ""}" style="width:${item.pct}%"></div>
        </div>
        <div class="vt-track-foot">
          <span>${escapeHtml(locLine)}</span>
          <span>${updated ? `Updated ${escapeHtml(updated)} · ` : ""}<a href="/profile.html" class="vt-section-link">Full details →</a></span>
        </div>
      </article>
    `;
  }).join("");
}

trackForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = trackInput?.value.trim() || "";
  if (q.length < 4) {
    trackResults.hidden = false;
    trackResults.innerHTML = `<p class="vt-track-empty">Enter a Tracking ID (e.g. VT-84K29M), LR number, or 10-digit mobile number.</p>`;
    return;
  }
  trackBtn.disabled = true;
  trackBtn.textContent = "Checking…";

  const byKey = new Map();
  try {
    const res = await fetch(`/api/track?q=${encodeURIComponent(q)}`, { cache: "no-store" });
    const data = await parseJsonIfOk(res);
    if (data?.ok && Array.isArray(data.results)) {
      data.results.forEach((item) => {
        byKey.set(item.trackingCode || item.id, item);
      });
    }
  } catch {
    /* Fall through to Firestore */
  }

  try {
    const upper = q.toUpperCase();
    const digits = digitsOnly(q);
    const snap = digits.length === 10
      ? await getDocs(query(collection(db, "leads"), where("contactPhone", "==", digits), limit(5)))
      : await getDocs(query(collection(db, "leads"), where("trackingCode", "==", upper), limit(5)));
    snap.forEach((docSnap) => {
      const item = safeFromFirestoreLead(docSnap.id, docSnap.data());
      if (!byKey.has(item.trackingCode)) byKey.set(item.trackingCode, item);
    });
  } catch {
    /* ignore */
  }

  trackBtn.disabled = false;
  trackBtn.textContent = "Track Shipment";
  renderTrackResults(Array.from(byKey.values()).slice(0, 5), q);
});

// ==================== DEEP-LINK PREFILL FROM SUBPAGES ====================
const params = new URLSearchParams(window.location.search);
if (params.has("mode") || params.has("from") || params.has("to") || params.has("feet")) {
  const modeParam = (params.get("mode") || "PTL").toUpperCase();
  const target = controllers.get("hero");
  target?.prefill({
    targetMode: modeParam === "FTL" ? "FTL" : "PTL",
    from: params.get("from") || "",
    to: params.get("to") || "",
    feet: params.get("feet") || "",
    body: params.get("body") || "",
    tonnage: params.get("tonnage") || "",
  });
}

// ==================== SUBTLE SCROLL REVEAL ====================
const revealEls = document.querySelectorAll(".vt-reveal");
if ("IntersectionObserver" in window && revealEls.length) {
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-in");
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });
  revealEls.forEach((el) => obs.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("is-in"));
}
