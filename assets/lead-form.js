import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
import {
  collection,
  addDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";
import {
  auth,
  db,
  signInGoogle,
  completeGoogleRedirect,
  explainAuthError,
} from "/assets/firebase.js";
import { showerConfetti, MARKET_MS, MEASURE_MAX_FT, vehiclesFor, vehicleSrc, vehicleCaption, sizeClass } from "/assets/booking-common.js";
import { attachPlaceSearch, drivingRoute, formatTravelTime, searchPlaces } from "/assets/mappls.js";
import { initRouteMap, paintRouteMap, revealRouteMap } from "/assets/route-map.js";
import { t } from "/assets/i18n.js?v=home1";

const PENDING_KEY = "vt_pending_lead_draft";

let signedInUser = null;
let autoSubmittingPending = false;

const form = document.getElementById("lead-form");
const formHeading = document.getElementById("form-heading");
const submitBtn = document.getElementById("submit-btn");
const formMessage = document.getElementById("form-message");
const authGate = document.getElementById("booking-auth-gate");
const authSummary = document.getElementById("booking-auth-summary");
const authGoogleBtn = document.getElementById("booking-google-btn");
const authEditBtn = document.getElementById("booking-edit-btn");
const authError = document.getElementById("booking-auth-error");
const statusCard = document.getElementById("status-card");
const statusTitle = document.getElementById("status-title");
const statusCopy = document.getElementById("status-copy");
const truckImage = document.getElementById("truck-image");
const truckCaption = document.getElementById("truck-caption");
const sizeInput = document.getElementById("size-feet");
const bodyInput = document.getElementById("body-type");
const measureFill = document.getElementById("measure-fill");
const measureValue = document.getElementById("measure-value");
const measureSlider = document.getElementById("measure-slider");
const modelPicks = document.getElementById("model-picks");
const truckPreview = document.getElementById("truck-preview");
const routePreview = document.getElementById("route-preview");
const bookingStage = document.getElementById("booking-stage");
const tonnageInput = document.getElementById("tonnage");
const routeStats = document.getElementById("route-stats");
const routeKmEl = document.getElementById("route-km");
const routeTimeEl = document.getElementById("route-time");
const routeBufferNote = document.getElementById("route-buffer-note");

let lastAutoTonnage = null;
let pickupPlace = null;
let dropPlace = null;
let routeKm = null;

const STEPS = [
  { id: "loading-location", ready: (v) => v.length >= 2 },
  { id: "unloading-location", ready: (v) => v.length >= 2 },
  {
    id: "size-feet",
    ready: (v) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 7 && n <= 40;
    },
  },
  { id: "body-type", ready: (v) => v === "open" || v === "container" },
  {
    id: "tonnage",
    ready: (v) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 1 && n <= 100;
    },
  },
  { id: "contact-phone", ready: (v) => /^\d{10}$/.test(v) },
];

function fieldReady(step) {
  return step.ready(value(step.id));
}

function revealAllSteps() {
  document.querySelectorAll("#lead-form .form-step").forEach((el) => {
    el.classList.add("is-open");
  });
  if (submitBtn) submitBtn.hidden = false;
}

function focusNextStep(currentId) {
  const idx = STEPS.findIndex((s) => s.id === currentId);
  if (idx < 0 || idx >= STEPS.length - 1) return;
  const next = STEPS[idx + 1];
  document.getElementById(next.id)?.focus();
}

let tickId = null;
let leadUnsub = null;
let booked = false;
let celebrated = false;

function showMessage(text, type) {
  formMessage.textContent = text;
  formMessage.className = `form-message ${type}`;
}

function showAuthError(text) {
  if (!authError) return;
  authError.hidden = !text;
  authError.className = text ? "form-message error" : "form-message";
  authError.textContent = text || "";
}

function value(id) {
  return document.getElementById(id)?.value.trim() || "";
}

const DEFAULT_ROUTE_ART = "/src/assets/images/bangalore_hyderabad_route_1797308434377.jpg";
let lastTruckSrc = truckImage?.getAttribute("src") || DEFAULT_ROUTE_ART;

function hasTypedSize() {
  const n = Number(sizeInput?.value);
  return Number.isFinite(n) && n >= 7 && n <= MEASURE_MAX_FT;
}

function syncRightPane() {
  const showVehicle = hasTypedSize();
  const showMap = !showVehicle && routeKm?.km != null;
  if (truckPreview) {
    truckPreview.hidden = showMap;
    truckPreview.classList.toggle("is-waiting", !showVehicle);
    truckPreview.classList.toggle("has-pick", showVehicle);
  }
  if (routePreview) {
    const wasHidden = routePreview.hidden;
    routePreview.hidden = !showMap;
    if (showMap) {
      paintRouteMap(pickupPlace, dropPlace, routeKm?.coordinates || []);
      if (wasHidden) revealRouteMap();
    }
  }
}

function selectedVehicle(feet, bodyType) {
  return vehiclesFor(feet, bodyType)[0] || null;
}

function updateTruckPreview() {
  const bodyType = bodyInput.value || "open";
  const typedSize = Number(sizeInput.value);
  const hasSize = Number.isFinite(typedSize) && typedSize >= 7;
  const feet = Math.max(7, Math.min(MEASURE_MAX_FT, hasSize ? typedSize : 10));
  if (hasSize && typedSize > MEASURE_MAX_FT) sizeInput.value = String(feet);
  if (measureSlider) measureSlider.value = String(feet);
  const vehicle = selectedVehicle(feet, bodyType);
  if (!vehicle) {
    syncRightPane();
    return;
  }
  const hasBody = bodyInput.value === "open" || bodyInput.value === "container";
  if (truckImage) {
    truckImage.hidden = false;
    truckImage.classList.toggle("is-route-art", !hasSize);
    const nextSrc = hasSize ? vehicleSrc(vehicle, bodyType) : DEFAULT_ROUTE_ART;
    if (lastTruckSrc !== nextSrc) {
      lastTruckSrc = nextSrc;
      truckImage.src = nextSrc;
    }
  }
  if (truckCaption) {
    if (hasSize) {
      truckCaption.hidden = false;
      truckCaption.textContent = vehicleCaption(vehicle, feet, hasBody ? bodyType : vehicle.bodies[0]);
    } else {
      truckCaption.hidden = true;
      truckCaption.textContent = "";
    }
  }
  if (vehicle.defaultTonnage != null) {
    const cur = tonnageInput.value.trim();
    if (!cur || cur === String(lastAutoTonnage)) {
      tonnageInput.value = String(vehicle.defaultTonnage);
      lastAutoTonnage = vehicle.defaultTonnage;
    }
  } else if (tonnageInput.value.trim() === String(lastAutoTonnage)) {
    tonnageInput.value = "";
    lastAutoTonnage = null;
  }
  if (modelPicks) modelPicks.innerHTML = "";
  if (measureFill) {
    measureFill.style.width = `${(feet / MEASURE_MAX_FT) * 100}%`;
  }
  if (measureValue) {
    measureValue.textContent = `${feet} ft`;
  }
  syncRightPane();
}

function stopTick() {
  if (tickId) {
    clearInterval(tickId);
    tickId = null;
  }
}

function celebrateBooked() {
  if (celebrated) return;
  celebrated = true;
  booked = true;
  stopTick();
  if (statusCard) {
    statusCard.hidden = false;
    statusCard.classList.remove("is-waiting");
    statusCard.classList.add("is-premium", "is-confirmed");
  }
  if (statusTitle) statusTitle.textContent = t("bookedTitle");
  if (statusCopy) statusCopy.textContent = t("bookedCopy");
  showerConfetti();
}

function watchLead(id) {
  if (leadUnsub) leadUnsub();
  leadUnsub = onSnapshot(doc(db, "leads", id), (snap) => {
    const data = snap.data();
    if (!data) return;
    if (data.booked) celebrateBooked();
  });
}

sizeInput.addEventListener("input", updateTruckPreview);
bodyInput.addEventListener("change", updateTruckPreview);
measureSlider?.addEventListener("input", () => {
  sizeInput.value = measureSlider.value;
  updateTruckPreview();
});

attachPlaceSearch(document.getElementById("loading-location"), (place) => {
  pickupPlace = place;
  refreshRoute();
});
attachPlaceSearch(document.getElementById("unloading-location"), (place) => {
  dropPlace = place;
  refreshRoute();
});

async function resolveTypedPlace(id, current) {
  if (current && Number.isFinite(current.lat) && Number.isFinite(current.lng)) return current;
  const typed = value(id);
  if (typed.length < 2) return null;
  return (await searchPlaces(typed))[0] || null;
}

document.getElementById("loading-location")?.addEventListener("blur", async () => {
  pickupPlace = await resolveTypedPlace("loading-location", pickupPlace);
  refreshRoute();
});
document.getElementById("unloading-location")?.addEventListener("blur", async () => {
  dropPlace = await resolveTypedPlace("unloading-location", dropPlace);
  refreshRoute();
});

form.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.target.tagName === "TEXTAREA") return;
  const id = e.target.id;
  const step = STEPS.find((s) => s.id === id);
  if (!step) return;
  if (id !== "contact-phone" || !fieldReady(step)) {
    e.preventDefault();
    focusNextStep(id);
  }
});

function paintRouteFacts() {
  const hasTrip = routeKm?.km != null;
  if (routeStats) routeStats.hidden = !hasTrip;
  if (routeBufferNote) routeBufferNote.hidden = !hasTrip;
  if (routeKmEl) routeKmEl.textContent = hasTrip ? `${routeKm.km} km` : "—";
  if (routeTimeEl) {
    const time = formatTravelTime(routeKm?.durationSec);
    routeTimeEl.textContent = time || "—";
  }
  if (hasTrip) paintRouteMap(pickupPlace, dropPlace, routeKm?.coordinates || []);
  syncRightPane();
}

async function refreshRoute() {
  if (!pickupPlace || !dropPlace) {
    routeKm = null;
    paintRouteFacts();
    return;
  }
  routeKm = await drivingRoute(pickupPlace, dropPlace);
  paintRouteFacts();
}

function setPostedFact(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text || "—";
}

function fillPostedFacts(details = {}) {
  const km = details.km ?? details.distanceKm;
  const durationSec = details.durationSec;
  const size = details.sizeFeet ?? details.sizeFt;
  const weight = details.tonnage;
  setPostedFact("posted-from", details.from || details.loadingLocation);
  setPostedFact("posted-to", details.to || details.unloadingLocation);
  setPostedFact("posted-distance", km != null && km !== "" ? `${km} km` : "—");
  setPostedFact("posted-time", details.travelTime || formatTravelTime(durationSec) || "—");
  setPostedFact("posted-size", size != null && size !== "" ? `${size} ft` : "—");
  setPostedFact("posted-weight", weight != null && weight !== "" ? `${weight} T` : "—");
}

function showPosted(endsAt, leadId, details) {
  form.hidden = true;
  if (authGate) authGate.hidden = true;
  if (formHeading) formHeading.hidden = true;
  if (routePreview) routePreview.hidden = true;
  if (truckPreview) truckPreview.hidden = true;
  if (bookingStage) bookingStage.hidden = true;
  document.querySelector(".booking")?.classList.add("is-posted");
  fillPostedFacts(details || {});
  if (statusCard) {
    statusCard.hidden = false;
    statusCard.classList.remove("is-waiting", "is-confirmed");
    statusCard.classList.add("is-premium");
  }
  if (statusTitle) statusTitle.textContent = t("preparingQuote");
  if (statusCopy) statusCopy.textContent = t("preparingCopy");
  requestAnimationFrame(() => {
    (statusCard || document.getElementById("book"))?.scrollIntoView({ block: "start", behavior: "smooth" });
  });
  if (leadId) watchLead(leadId);
}

function postedParams() {
  const q = new URLSearchParams(location.search);
  return { leadId: q.get("posted"), loadId: q.get("load") };
}

function escapeMail(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatAlertTime(ms) {
  return new Date(ms || Date.now()).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildWhatsAppConfirmUrl(details) {
  const digits = String(details.contactPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  const waPhone = digits.length === 10 ? `91${digits}` : digits;
  const lines = [
    "Hello! Greetings from Verified Trucks.",
    "We received your truck booking requirement. Please confirm these details:",
    `• Pickup: ${details.loadingLocation}`,
    `• Drop: ${details.unloadingLocation}`,
    `• Size: ${details.sizeFeet} ft`,
    `• Body type: ${details.bodyType}`,
    `• Vehicle model: ${details.vehicleName}`,
    `• Weight: ${details.tonnage} T`,
  ];
  if (details.distanceKm != null) lines.push(`• Distance: ${details.distanceKm} km`);
  if (details.travelTime) lines.push(`• Est. travel time: ${details.travelTime}`);
  lines.push("Please confirm so we can share the freight quote and assign your vehicle.");
  return `https://wa.me/${waPhone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

function loadAlertHtml(details) {
  const postedTime = formatAlertTime(details.createdAtMs);
  const waUrl = buildWhatsAppConfirmUrl(details);
  const phoneDigits = String(details.contactPhone || "").replace(/\D/g, "");
  const telHref = phoneDigits.length === 10 ? `tel:+91${phoneDigits}` : `tel:${phoneDigits}`;
  const rows = [
    ["Pickup location", details.pickupAddress && details.pickupAddress !== details.loadingLocation ? `${details.loadingLocation} (${details.pickupAddress})` : details.loadingLocation],
    ["Drop location", details.dropAddress && details.dropAddress !== details.unloadingLocation ? `${details.unloadingLocation} (${details.dropAddress})` : details.unloadingLocation],
    ["Size", `${details.sizeFeet} ft`],
    ["Body type", details.bodyType],
    ["Vehicle model", details.vehicleName],
    ["Weight", `${details.tonnage} T`],
    ["Contact number", details.contactPhone],
    ["Total distance", details.distanceKm != null ? `${details.distanceKm} km` : "—"],
    ["Travel time", details.travelTime || "—"],
    ["Posted time", postedTime],
    ["Load ID", details.loadId],
  ];
  const bodyRows = rows.map(([label, val]) => `
    <tr>
      <td style="padding:10px 12px;border-bottom:1px solid #e7e7e7;color:#555;width:38%;font-size:14px;">${escapeMail(label)}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e7e7e7;color:#111;font-weight:600;font-size:14px;">${escapeMail(val)}</td>
    </tr>`).join("");
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#f6f7f8;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #ececec;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:20px 24px;background:#0284c7;color:#fff;">
        <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;opacity:0.85;">Verified Trucks · Fresh Lead</div>
        <div style="font-size:20px;font-weight:700;margin-top:6px;">${escapeMail(details.loadingLocation)} → ${escapeMail(details.unloadingLocation)}</div>
        <div style="font-size:13px;opacity:0.9;margin-top:4px;">Posted ${escapeMail(postedTime)}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:8px 12px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${bodyRows}</table>
      </td>
    </tr>
    <tr>
      <td style="padding:0 20px 22px;">
        <a href="${escapeMail(telHref)}" style="display:inline-block;padding:10px 16px;background:#0284c7;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;margin-right:8px;">Call ${escapeMail(details.contactPhone)}</a>
        ${waUrl ? `<a href="${escapeMail(waUrl)}" style="display:inline-block;padding:10px 16px;background:#16a34a;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;">WhatsApp Confirm</a>` : ""}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendLoadAlert(details) {
  const postedTime = formatAlertTime(details.createdAtMs);
  await addDoc(collection(db, "mail"), {
    to: ["mdevarajofficial@gmail.com"],
    message: {
      subject: `Fresh lead: ${details.loadingLocation} → ${details.unloadingLocation} (${details.sizeFeet} ft ${details.bodyType})`,
      text: [
        `Fresh Lead — ${postedTime}`,
        `Pickup: ${details.loadingLocation}${details.pickupAddress ? ` (${details.pickupAddress})` : ""}`,
        `Drop: ${details.unloadingLocation}${details.dropAddress ? ` (${details.dropAddress})` : ""}`,
        `Vehicle: ${details.sizeFeet} ft · ${details.bodyType} · ${details.vehicleName}`,
        `Weight: ${details.tonnage} T`,
        `Contact: ${details.contactPhone}`,
        `Distance: ${details.distanceKm != null ? `${details.distanceKm} km` : "—"}`,
        `Travel time: ${details.travelTime || "—"}`,
        `Load ID: ${details.loadId}`,
      ].join("\n"),
      html: loadAlertHtml(details),
    },
  });
}

function getFormDraft() {
  return {
    loadingLocation: value("loading-location"),
    unloadingLocation: value("unloading-location"),
    sizeFeet: value("size-feet"),
    bodyType: value("body-type"),
    tonnage: value("tonnage"),
    contactPhone: value("contact-phone"),
    pickupPlace,
    dropPlace,
    routeKm,
  };
}

function restoreFormDraft(draft) {
  if (!draft) return;
  if (draft.loadingLocation) document.getElementById("loading-location").value = draft.loadingLocation;
  if (draft.unloadingLocation) document.getElementById("unloading-location").value = draft.unloadingLocation;
  if (draft.sizeFeet) document.getElementById("size-feet").value = draft.sizeFeet;
  if (draft.bodyType) document.getElementById("body-type").value = draft.bodyType;
  if (draft.tonnage) document.getElementById("tonnage").value = draft.tonnage;
  if (draft.contactPhone) document.getElementById("contact-phone").value = draft.contactPhone;
  if (draft.pickupPlace) pickupPlace = draft.pickupPlace;
  if (draft.dropPlace) dropPlace = draft.dropPlace;
  if (draft.routeKm) routeKm = draft.routeKm;
  updateTruckPreview();
  paintRouteFacts();
}

function savePendingDraft(draft) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(draft));
  } catch {
    /* ignore */
  }
}

function readPendingDraft() {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearPendingDraft() {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
}

function showAuthGate(draft) {
  if (!authGate) return;
  form.hidden = true;
  authGate.hidden = false;
  showAuthError("");
  if (authSummary) {
    authSummary.textContent = `${draft.loadingLocation} → ${draft.unloadingLocation} · ${draft.sizeFeet} ft ${draft.bodyType} · ${draft.tonnage} T · ${draft.contactPhone}`;
  }
  authGate.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function hideAuthGate() {
  if (authGate) authGate.hidden = true;
  form.hidden = false;
  showAuthError("");
}

async function ensureCustomerProfile(user, phone) {
  if (!user) return;
  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);
  const prev = snap.exists() ? snap.data() : {};
  const locked = prev.detailsLocked === true;
  const next = {
    email: user.email || prev.email || "",
    displayName: user.displayName || prev.displayName || "",
    photoURL: user.photoURL || prev.photoURL || "",
    updatedAt: serverTimestamp(),
  };
  if (!prev.createdAt) next.createdAt = serverTimestamp();
  if (!locked) {
    if (!prev.name && user.displayName) next.name = user.displayName;
    if (!prev.phone && phone) next.phone = phone;
  } else {
    next.name = prev.name || "";
    next.phone = prev.phone || "";
    next.detailsLocked = true;
  }
  await setDoc(userRef, next, { merge: true });
}

async function submitLeadBooking(draft, user) {
  const { loadingLocation, unloadingLocation, sizeFeet, bodyType, tonnage, contactPhone } = draft;
  const vehicle = selectedVehicle(sizeFeet, bodyType);
  if (!loadingLocation || !unloadingLocation || !sizeFeet || !bodyType || !tonnage || !contactPhone || !vehicle) {
    showMessage(t("fillAll"), "error");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.dataset.busy = "1";
  submitBtn.textContent = t("posting");
  const endsAt = Date.now() + MARKET_MS;

  let resolvedPickup = draft.pickupPlace || pickupPlace;
  let resolvedDrop = draft.dropPlace || dropPlace;
  let resolvedRoute = draft.routeKm || routeKm;

  const [p, d] = await Promise.all([
    resolvedPickup
      ? Promise.resolve(resolvedPickup)
      : searchPlaces(loadingLocation).then((hits) => hits[0] || { name: loadingLocation, address: loadingLocation }),
    resolvedDrop
      ? Promise.resolve(resolvedDrop)
      : searchPlaces(unloadingLocation).then((hits) => hits[0] || { name: unloadingLocation, address: unloadingLocation }),
  ]);
  pickupPlace = p;
  dropPlace = d;

  if (!resolvedRoute) {
    resolvedRoute = await drivingRoute(pickupPlace, dropPlace);
    routeKm = resolvedRoute;
    paintRouteFacts();
  }

  try {
    await ensureCustomerProfile(user, contactPhone).catch((err) => console.error(err));

    const createdAtMs = Date.now();
    const distanceKm = resolvedRoute?.km ?? null;
    const distanceMeters = resolvedRoute?.meters ?? null;
    const durationSec = Number.isFinite(resolvedRoute?.durationSec) ? resolvedRoute.durationSec : null;
    const travelTime = formatTravelTime(durationSec);
    const pickupAddress = pickupPlace?.address || loadingLocation;
    const dropAddress = dropPlace?.address || unloadingLocation;

    const loadRef = await addDoc(collection(db, "loads"), {
      loadingLocation,
      unloadingLocation,
      pickupAddress,
      dropAddress,
      pickupLat: pickupPlace?.lat ?? null,
      pickupLng: pickupPlace?.lng ?? null,
      dropLat: dropPlace?.lat ?? null,
      dropLng: dropPlace?.lng ?? null,
      pickupEloc: pickupPlace?.eloc || null,
      dropEloc: dropPlace?.eloc || null,
      distanceKm,
      distanceMeters,
      durationSec,
      travelTime,
      sizeFt: Number(sizeFeet),
      sizeFeet,
      bodyType,
      tonnage,
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      vehicleMake: vehicle.make,
      timerEndsAt: endsAt,
      booked: false,
      status: "open",
      bidCount: 0,
      lowestBidAmount: null,
      lowestBidderUid: null,
      lowestBidId: null,
      posterUid: user?.uid || null,
      customerUid: user?.uid || null,
      customerEmail: user?.email || null,
      customerName: user?.displayName || null,
      createdAt: serverTimestamp(),
      createdAtMs,
    });

    const leadRef = await addDoc(collection(db, "leads"), {
      loadId: loadRef.id,
      posterUid: user?.uid || null,
      customerUid: user?.uid || null,
      customerEmail: user?.email || null,
      customerName: user?.displayName || null,
      loadingLocation,
      unloadingLocation,
      pickupAddress,
      dropAddress,
      sizeFeet,
      bodyType,
      tonnage,
      contactPhone,
      pickupLat: pickupPlace?.lat ?? null,
      pickupLng: pickupPlace?.lng ?? null,
      dropLat: dropPlace?.lat ?? null,
      dropLng: dropPlace?.lng ?? null,
      distanceKm,
      distanceMeters,
      durationSec,
      travelTime,
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      vehicleMake: vehicle.make,
      sizeClass: sizeClass(sizeFeet),
      source: "home-book-truck",
      page: window.location.pathname,
      booked: false,
      status: "searching",
      timerEndsAt: endsAt,
      createdAt: serverTimestamp(),
      createdAtMs,
    });

    clearPendingDraft();

    try {
      await sendLoadAlert({
        loadingLocation,
        unloadingLocation,
        pickupAddress,
        dropAddress,
        sizeFeet,
        bodyType,
        vehicleName: vehicle.name,
        tonnage,
        contactPhone,
        distanceKm,
        travelTime,
        loadId: loadRef.id,
        leadId: leadRef.id,
        createdAtMs,
      });
    } catch (mailErr) {
      console.error(mailErr);
    }

    const url = new URL(location.href);
    url.searchParams.set("posted", leadRef.id);
    url.searchParams.set("load", loadRef.id);
    url.hash = "book";
    history.replaceState(null, "", url);
    showPosted(endsAt, leadRef.id, {
      from: loadingLocation,
      to: unloadingLocation,
      km: distanceKm,
      durationSec,
      travelTime,
      sizeFeet,
      tonnage,
    });
  } catch (err) {
    console.error(err);
    hideAuthGate();
    showMessage(err.message || t("postFail"), "error");
    submitBtn.disabled = false;
    submitBtn.dataset.busy = "";
    submitBtn.textContent = t("bookNow");
  }
}

initRouteMap(document.getElementById("route-map"));
revealAllSteps();
updateTruckPreview();
syncRightPane();

const existing = postedParams();
if (existing.leadId) {
  clearPendingDraft();
  getDoc(doc(db, "leads", existing.leadId)).then((snap) => {
    if (!snap.exists()) return;
    const data = snap.data();
    showPosted(Number(data.timerEndsAt) || Date.now() + MARKET_MS, snap.id, {
      from: data.loadingLocation,
      to: data.unloadingLocation,
      km: data.distanceKm ?? null,
      durationSec: data.durationSec ?? null,
      travelTime: data.travelTime,
      sizeFeet: data.sizeFeet ?? data.sizeFt,
      tonnage: data.tonnage,
    });
    if (data.booked) celebrateBooked();
  }).catch((err) => console.error(err));
}

onAuthStateChanged(auth, async (user) => {
  signedInUser = user;
  if (user && !existing.leadId && !autoSubmittingPending) {
    const pending = readPendingDraft();
    if (pending) {
      autoSubmittingPending = true;
      restoreFormDraft(pending);
      if (authGate && !authGate.hidden) {
        const label = authGoogleBtn?.querySelector(".google-btn-label");
        if (label) label.textContent = t("posting");
        if (authGoogleBtn) authGoogleBtn.disabled = true;
      }
      await submitLeadBooking(pending, user);
      autoSubmittingPending = false;
    }
  }
});

completeGoogleRedirect().catch((err) => {
  const pending = readPendingDraft();
  if (pending && !existing.leadId) {
    restoreFormDraft(pending);
    showAuthGate(pending);
    showAuthError(err?.friendlyMessage || explainAuthError(err));
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  formMessage.className = "form-message";

  const contactPhone = value("contact-phone");
  const firstInvalid = STEPS.find((step) => !fieldReady(step));
  if (firstInvalid) {
    showMessage(firstInvalid.id === "contact-phone" && contactPhone ? t("badPhone") : t("fillAll"), "error");
    document.getElementById(firstInvalid.id)?.focus();
    return;
  }

  const draft = getFormDraft();
  if (!signedInUser) {
    savePendingDraft(draft);
    showAuthGate(draft);
    return;
  }

  await submitLeadBooking(draft, signedInUser);
});

authGoogleBtn?.addEventListener("click", async () => {
  const pending = readPendingDraft() || getFormDraft();
  savePendingDraft(pending);
  showAuthError("");
  authGoogleBtn.disabled = true;
  const label = authGoogleBtn.querySelector(".google-btn-label");
  if (label) label.textContent = "Opening Google…";
  try {
    const user = await signInGoogle();
    if (user && !autoSubmittingPending) {
      autoSubmittingPending = true;
      if (label) label.textContent = t("posting");
      await submitLeadBooking(pending, user);
      autoSubmittingPending = false;
    }
  } catch (err) {
    showAuthError(err?.friendlyMessage || explainAuthError(err));
    authGoogleBtn.disabled = false;
    if (label) label.textContent = "Continue with Google";
  }
});

authEditBtn?.addEventListener("click", () => {
  clearPendingDraft();
  hideAuthGate();
});

document.addEventListener("vt-lang", () => {
  if (submitBtn && submitBtn.dataset.busy !== "1") submitBtn.textContent = t("bookNow");
  if (!statusCard || statusCard.hidden) return;
  if (booked) {
    if (statusTitle) statusTitle.textContent = t("bookedTitle");
    if (statusCopy) statusCopy.textContent = t("bookedCopy");
  } else {
    if (statusTitle) statusTitle.textContent = t("preparingQuote");
    if (statusCopy) statusCopy.textContent = t("preparingCopy");
  }
});
