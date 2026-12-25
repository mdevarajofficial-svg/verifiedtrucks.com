import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";
import { digits, detailsAreLocked, isAdminContact, isAdminUser } from "./admin.js";
import {
  auth,
  db,
  signInGoogle,
  signOutUser,
  completeGoogleRedirect,
  explainAuthError,
  uploadProfilePhoto,
} from "./firebase.js";
import { haversineKm } from "./mappls.js";
import {
  ensureBillingLoaded,
  getInvoicesCount,
  getSellerSettings,
  initGstBilling,
  openInvoiceFromLead,
  renderBillingSection,
  saveDefaultSellerLogo,
} from "./billing.js";
import { safeImgSrc } from "./gst-shared.js";
import { resizeLogoFileToDataUrl, runPdfButtonDownload, sanitizeLogoInput } from "./pdf-export.js";

const SEEN_KEY = "vt_admin_seen_ms";
const MANUAL_KEY = "vt_manual_session_v1";
const FRESH_WINDOW_MS = 24 * 60 * 60 * 1000;

const gate = document.getElementById("profile-gate");
const app = document.getElementById("profile-app");
const gateTitle = document.getElementById("gate-title");
const gateCopy = document.getElementById("gate-copy");
const googleBtn = document.getElementById("profile-google");
const gateErr = document.getElementById("gate-error");
const signOutBtn = document.getElementById("profile-signout");
const photoInput = document.getElementById("profile-photo-file");
const photoBtn = document.getElementById("profile-photo-btn");
const photoErr = document.getElementById("profile-photo-error");

const manualForm = document.getElementById("manual-profile-form");
const manualError = document.getElementById("manual-error");

let currentUser = null;
let manualSession = readManualSession();
let profile = null;
let activeShellKey = "";

let adminUnsub = null;
let myLeadsUnsub = null;
let loadsUnsub = null;
let bidsUnsub = null;
let serverPollId = null;

let allLeads = [];
let myRawLeads = [];
let allLoadsMap = new Map();
let bidsByLoad = new Map();
let serverState = { assignments: {}, tracking: {}, lrs: {}, leads: {} };

let adminSection = "dispatch"; // dispatch | inbox | fleet | lrs | billing
let adminFilter = "all";       // all | searching | follow_up | booked | assigned | in_transit | reached | lr
let adminModeFilter = "all";   // all | road | courier | air | sea | rail | warehouse | callback
let adminSearch = "";

let customerFilter = "all";    // all | accepted | searching | lr
let customerSearch = "";

let initialSnapshotDone = false;
const knownLeadIds = new Set();
const liveNotifiedIds = new Set();
const confirmDeleteIds = new Set();
const adminFeedbackMap = new Map(); // leadId -> { text, type }

let lastAdminSig = "";
let lastCustomerSig = "";

const customerLeafletMaps = new Map();

function readManualSession() {
  try {
    const raw = localStorage.getItem(MANUAL_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveManualSession(p) {
  manualSession = p || null;
  try {
    if (p) localStorage.setItem(MANUAL_KEY, JSON.stringify(p));
    else localStorage.removeItem(MANUAL_KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event("vt-auth-changed"));
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function cleanEmail(v) {
  return String(v || "").trim().toLowerCase();
}

function initialsFrom(name, fallback = "VT") {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return fallback;
  return parts.slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

function activeRole() {
  // Admin dashboard requires verified Firebase Google sign-in
  if (currentUser && isAdminUser(currentUser)) return "admin";
  return "customer";
}

function isEditingInside(containerId) {
  const el = document.getElementById(containerId);
  const active = document.activeElement;
  if (!el || !active || !el.contains(active)) return false;
  return /^(INPUT|TEXTAREA|SELECT)$/i.test(active.tagName) && active.type !== "search";
}

// Mobile header drawer toggle
(function initMobileDrawer() {
  const btn = document.getElementById("pf-menu-btn");
  const drawer = document.getElementById("pf-mobile-drawer");
  if (!btn || !drawer) return;
  const close = () => {
    drawer.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  };
  btn.addEventListener("click", () => {
    const nextOpen = drawer.hidden;
    drawer.hidden = !nextOpen;
    btn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
  });
  drawer.addEventListener("click", (e) => {
    if (e.target.closest("a")) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !drawer.hidden) close();
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 900 && !drawer.hidden) close();
  });
})();

["manual-phone", "profile-phone"].forEach((id) => {
  const el = document.getElementById(id);
  el?.addEventListener("input", () => {
    const clean = digits(el.value).slice(0, 10);
    if (el.value !== clean) el.value = clean;
  });
});

function showGate(title, copy) {
  gate.hidden = false;
  app.hidden = true;
  gateTitle.textContent = title;
  gateCopy.textContent = copy;
}

function showApp() {
  gate.hidden = true;
  app.hidden = false;
}

function paintLoggedOutGate() {
  activeShellKey = "";
  showGate(
    "Sign in",
    "Continue with Google or enter your details to open your account."
  );
}

function showGateError(err) {
  gateErr.hidden = false;
  gateErr.className = "form-message error";
  gateErr.textContent = typeof err === "string"
    ? err
    : (err?.friendlyMessage || explainAuthError(err) || "Sign-in failed.");
}

function showManualMsg(text, type = "error") {
  if (!manualError) return;
  manualError.hidden = !text;
  manualError.className = text ? `form-message ${type}` : "form-message";
  manualError.textContent = text || "";
}

googleBtn?.addEventListener("click", async () => {
  gateErr.hidden = true;
  gateErr.className = "form-message";
  googleBtn.disabled = true;
  const label = googleBtn.querySelector(".google-btn-label");
  if (label) label.textContent = "Opening Google…";
  try {
    await signInGoogle();
  } catch (err) {
    showGateError(err);
  } finally {
    googleBtn.disabled = false;
    if (label) label.textContent = "Continue with Google";
  }
});

manualForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  showManualMsg("");
  const name = document.getElementById("manual-name")?.value.trim() || "";
  const phone = digits(document.getElementById("manual-phone")?.value).slice(0, 10);
  const email = cleanEmail(document.getElementById("manual-email")?.value);
  const btn = document.getElementById("manual-save-btn");

  if (name.length < 2) {
    showManualMsg("Enter your full name.");
    return;
  }
  if (!/^\d{10}$/.test(phone)) {
    showManualMsg("Enter a valid 10-digit mobile number.");
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showManualMsg("Enter a valid email ID.");
    return;
  }
  if (isAdminContact(email, phone)) {
    showManualMsg("Admin accounts must sign in using Continue with Google above.");
    return;
  }

  if (btn) btn.disabled = true;
  try {
    const res = await fetch("/api/profiles/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        email,
        role: "customer",
      }),
    });
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error("Profile sign-in service is temporarily unavailable. Please use Continue with Google.");
    }
    const data = await res.json();
    if (!res.ok || !data.profile) {
      throw new Error(data.error || "Could not save profile.");
    }
    const nextProfile = { ...data.profile, role: "customer" };
    saveManualSession(nextProfile);
    profile = nextProfile;
    lastAdminSig = "";
    lastCustomerSig = "";
    renderShell(true);
    showApp();
  } catch (err) {
    showManualMsg(err.message || "Could not sign in with profile details.");
  } finally {
    if (btn) btn.disabled = false;
  }
});

signOutBtn?.addEventListener("click", async () => {
  saveManualSession(null);
  profile = null;
  activeShellKey = "";
  lastAdminSig = "";
  lastCustomerSig = "";
  if (currentUser) {
    await signOutUser();
  } else {
    stopAllListeners();
    paintLoggedOutGate();
  }
});

photoBtn?.addEventListener("click", () => photoInput?.click());
photoInput?.addEventListener("change", async () => {
  const file = photoInput.files?.[0];
  photoInput.value = "";
  if (!file || !currentUser) return;
  if (!file.type.startsWith("image/")) {
    showPhotoError("Choose a JPG or PNG photo.");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showPhotoError("Use a photo smaller than 5 MB.");
    return;
  }
  photoBtn.disabled = true;
  showPhotoError("");
  try {
    const url = await uploadProfilePhoto(currentUser.uid, file);
    await mergeProfile(currentUser.uid, { photoURL: url });
    profile = { ...profile, photoURL: url };
    renderShell(true);
  } catch (err) {
    showPhotoError(err?.friendlyMessage || err?.message || "Could not upload the photo.");
  } finally {
    photoBtn.disabled = false;
  }
});

function showPhotoError(text) {
  if (!photoErr) return;
  photoErr.hidden = !text;
  photoErr.textContent = text;
}

async function syncProfileToServer(p) {
  if (!p?.uid) return;
  try {
    await fetch("/api/profiles/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uid: p.uid,
        name: p.name || p.displayName || "",
        displayName: p.displayName || p.name || "",
        phone: p.phone || "",
        email: p.email || "",
        role: currentUser && isAdminUser(currentUser) ? "admin" : "customer",
        vehicleNumber: "",
        detailsLocked: Boolean(p.detailsLocked),
        authMode: p.authMode || "google",
      }),
    });
  } catch {
    /* ignore */
  }
}

async function mergeProfile(uid, extra) {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  const prev = snap.exists() ? snap.data() : {};
  const locked = detailsAreLocked(prev) || prev.detailsLocked === true;
  const next = {
    email: locked && prev.email ? prev.email : (extra.email || prev.email || ""),
    displayName: extra.displayName || prev.displayName || "",
    photoURL: extra.photoURL || prev.photoURL || "",
    updatedAt: serverTimestamp(),
  };
  if (!prev.createdAt) next.createdAt = serverTimestamp();
  if (!locked && extra.role) {
    next.role = extra.role;
  } else if (prev.role) {
    next.role = prev.role;
  } else if (extra.role) {
    next.role = extra.role;
  }
  if (extra.vehicleNumber != null) {
    next.vehicleNumber = String(extra.vehicleNumber).trim().toUpperCase();
  } else if (prev.vehicleNumber) {
    next.vehicleNumber = prev.vehicleNumber;
  }
  if (!locked) {
    if (extra.name != null) next.name = String(extra.name).trim();
    else if (prev.name) next.name = prev.name;
    if (extra.phone != null) next.phone = digits(extra.phone);
    else if (prev.phone) next.phone = prev.phone;
    if (extra.detailsLocked) next.detailsLocked = true;
  } else {
    next.name = prev.name || "";
    next.phone = prev.phone || "";
    next.detailsLocked = true;
  }
  await setDoc(ref, next, { merge: true });
  await syncProfileToServer({ uid, ...prev, ...next, authMode: "google" });
}

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (!user) {
    if (manualSession?.uid && !isAdminContact(manualSession.email, manualSession.phone)) {
      profile = { ...manualSession, role: "customer" };
      renderShell(false);
      showApp();
      return;
    }
    if (manualSession) saveManualSession(null);
    stopAllListeners();
    paintLoggedOutGate();
    return;
  }

  saveManualSession(null);
  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    const desiredRole = isAdminUser(user) ? "admin" : "customer";
    if (!snap.exists()) {
      await mergeProfile(user.uid, {
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        role: desiredRole,
      });
    } else if (desiredRole === "admin" && snap.data()?.role !== "admin") {
      await mergeProfile(user.uid, { role: "admin" });
    }
    profile = (await getDoc(doc(db, "users", user.uid))).data() || {};
    await syncProfileToServer({
      uid: user.uid,
      ...profile,
      email: user.email || profile.email || "",
      authMode: "google",
    });
    renderShell(true);
    showApp();
  } catch (err) {
    showGate("Could not open profile", explainAuthError(err));
    showGateError(err);
  }
});

function stopAllListeners() {
  stopAdmin();
  stopMyLeads();
  if (loadsUnsub) loadsUnsub();
  if (bidsUnsub) bidsUnsub();
  if (serverPollId) clearInterval(serverPollId);
  loadsUnsub = null;
  bidsUnsub = null;
  serverPollId = null;
}

async function fetchServerState() {
  try {
    const res = await fetch("/api/state", { cache: "no-store" });
    const ct = res.headers.get("content-type") || "";
    if (res.ok && ct.includes("application/json")) {
      const data = await res.json();
      serverState = {
        assignments: data.assignments || {},
        tracking: data.tracking || {},
        lrs: data.lrs || {},
        leads: data.leads || {},
      };
    }
  } catch {
    /* ignore */
  }
}

function startSharedSync() {
  if (!loadsUnsub) {
    loadsUnsub = onSnapshot(collection(db, "loads"), (snap) => {
      allLoadsMap = new Map(snap.docs.map((d) => [d.id, { id: d.id, ...d.data() }]));
      refreshActiveRoleView();
    }, () => {});
  }
  if (!bidsUnsub) {
    bidsUnsub = onSnapshot(collection(db, "bids"), (snap) => {
      const next = new Map();
      snap.docs.forEach((d) => {
        const b = { id: d.id, ...d.data() };
        const arr = next.get(b.loadId) || [];
        arr.push(b);
        next.set(b.loadId, arr);
      });
      next.forEach((arr) => arr.sort((a, b) => Number(a.amount || 0) - Number(b.amount || 0)));
      bidsByLoad = next;
      refreshActiveRoleView();
    }, () => {});
  }
  fetchServerState().then(() => refreshActiveRoleView());
  if (!serverPollId) {
    serverPollId = setInterval(async () => {
      await fetchServerState();
      refreshActiveRoleView();
    }, 4000);
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && activeShellKey) {
    fetchServerState().then(() => refreshActiveRoleView());
  }
});

function refreshActiveRoleView(force = false) {
  if (activeRole() === "admin") renderAdminView(force);
  else renderCustomerView(force);
}

function renderShell(forceRestart = false) {
  const role = activeRole();
  const isAdmin = role === "admin";
  const uid = currentUser?.uid || profile?.uid || "";
  const shellKey = `${role}:${uid}`;

  const isManual = !currentUser && Boolean(manualSession);
  const locked = detailsAreLocked(profile) || profile?.detailsLocked === true;
  const name = profile?.name || currentUser?.displayName || "Account";

  document.getElementById("pf-hero-card")?.classList.toggle("is-admin", isAdmin);
  document.getElementById("profile-role").textContent = isAdmin
    ? "Admin Control Center"
    : "Customer Account";

  const showLocked = locked && !isAdmin;
  const lockPill = document.getElementById("profile-lock-pill");
  const lockSep = document.getElementById("profile-lock-sep");
  if (lockPill) lockPill.hidden = !showLocked;
  if (lockSep) lockSep.hidden = !showLocked;

  document.getElementById("profile-name").textContent = isAdmin
    ? "Operations & Dispatch"
    : name;
  document.getElementById("profile-email").textContent = [
    currentUser?.email || profile?.email || "",
    profile?.phone ? `+91 ${profile.phone}` : "",
  ].filter(Boolean).join(" · ");

  const avatar = document.getElementById("profile-avatar");
  const fallbackAvatar = document.getElementById("profile-avatar-fallback");
  const photo = profile?.photoURL || currentUser?.photoURL || "";
  if (photo) {
    avatar.hidden = false;
    avatar.src = photo;
    avatar.alt = name;
    if (fallbackAvatar) fallbackAvatar.hidden = true;
  } else {
    avatar.hidden = true;
    avatar.removeAttribute("src");
    if (fallbackAvatar) {
      fallbackAvatar.hidden = false;
      fallbackAvatar.textContent = isAdmin ? "AD" : initialsFrom(name);
    }
  }
  if (photoBtn) photoBtn.hidden = isManual;
  const bookLink = document.getElementById("hero-book-link");
  if (bookLink) bookLink.hidden = isAdmin;

  const userDash = document.getElementById("user-dashboard");
  const adminPanel = document.getElementById("admin-panel");
  if (userDash) userDash.hidden = isAdmin;
  if (adminPanel) adminPanel.hidden = !isAdmin;

  if (!isAdmin) paintCustomerDetailsForm(locked);

  if (!forceRestart && activeShellKey === shellKey) {
    return;
  }
  activeShellKey = shellKey;

  if (isAdmin) {
    stopMyLeads();
    syncNotifButton();
    initGstBilling({
      getIdToken: async () => (currentUser ? currentUser.getIdToken() : ""),
      getLeads: () => combinedRawLeads(allLeads).map(mergeTripRecord),
      onCountChange: () => {
        if (activeRole() === "admin") renderAdminView(true);
      },
    });
    ensureBillingLoaded(false).then(() => {
      if (activeRole() === "admin") renderAdminView(true);
    });
    startSharedSync();
    listenAdmin();
  } else {
    stopAdmin();
    startSharedSync();
    listenMyLeads();
  }
}

function paintCustomerDetailsForm(locked) {
  const form = document.getElementById("details-form");
  const box = document.getElementById("profile-details");
  const hint = document.getElementById("details-hint");
  const nameInput = document.getElementById("profile-fullname");
  const phoneInput = document.getElementById("profile-phone");
  const emailInput = document.getElementById("profile-email-input");

  if (locked) {
    if (form) form.hidden = true;
    if (hint) hint.textContent = "Your name, mobile, and email stay locked and link all quotes, live tracking, and Lorry Receipts.";
    if (box) {
      box.hidden = false;
      box.innerHTML = `
        <div class="locked-grid locked-grid-3">
          <div class="filled-field-box"><span>Full Name</span><strong>${escapeHtml(profile?.name || "—")}</strong></div>
          <div class="filled-field-box"><span>Mobile Number</span><strong class="tabular-mono">${escapeHtml(profile?.phone || "—")}</strong></div>
          <div class="filled-field-box"><span>Email ID</span><strong>${escapeHtml(profile?.email || currentUser?.email || "—")}</strong></div>
        </div>`;
    }
    return;
  }
  if (form) form.hidden = false;
  if (box) box.hidden = true;
  if (hint) {
    hint.textContent = "Save your name, 10-digit mobile, and email ID once. After saving, these details are locked.";
  }
  if (nameInput) nameInput.value = profile?.name || currentUser?.displayName || "";
  if (phoneInput) phoneInput.value = profile?.phone || "";
  if (emailInput) emailInput.value = profile?.email || currentUser?.email || "";
}

document.getElementById("details-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("details-message");
  const name = document.getElementById("profile-fullname")?.value.trim() || "";
  const phone = digits(document.getElementById("profile-phone")?.value);
  const email = cleanEmail(document.getElementById("profile-email-input")?.value || currentUser?.email);
  const showMsg = (text, type) => {
    if (!msg) return;
    msg.hidden = false;
    msg.className = `form-message ${type || ""}`;
    msg.textContent = text;
  };
  if (detailsAreLocked(profile) || profile?.detailsLocked) {
    showMsg("Profile details are already locked.", "error");
    return;
  }
  if (name.length < 2) { showMsg("Enter your name.", "error"); return; }
  if (!/^\d{10}$/.test(phone)) { showMsg("Enter a 10-digit mobile number.", "error"); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showMsg("Enter a valid email ID.", "error"); return; }
  try {
    if (currentUser) {
      await mergeProfile(currentUser.uid, { name, phone, email, role: "customer", detailsLocked: true });
      profile = { ...profile, name, phone, email, role: "customer", detailsLocked: true };
    }
    showMsg("Details saved and locked.", "success");
    renderShell(false);
    renderCustomerView(true);
  } catch (err) {
    showMsg(err?.message || "Could not save details.", "error");
  }
});



// ================= UNIFIED LIFECYCLE & DATA MERGE =================
const SERVICE_MODE_LABELS = {
  road: "Road Freight",
  courier: "Express Courier",
  air: "Air Cargo",
  sea: "Sea Freight",
  rail: "Rail Freight",
  warehouse: "Warehousing & 3PL",
  callback: "Callback Request",
};

function formatServiceModeLabel(lead) {
  const mode = String(lead?.serviceMode || "").toLowerCase();
  if (!mode) return "";
  const base = SERVICE_MODE_LABELS[mode] || mode;
  const sub = String(lead?.subService || "").trim();
  if (mode === "road" && (!sub || sub === "FTL")) return "";
  return sub && sub.toLowerCase() !== base.toLowerCase() ? `${base} · ${sub}` : base;
}

function combinedRawLeads(primaryList) {
  const byKey = new Map();
  const seenCodes = new Set();
  (primaryList || []).forEach((l) => {
    if (!l || !l.id) return;
    byKey.set(l.id, l);
    const code = String(l.trackingCode || "").trim().toUpperCase();
    if (code) seenCodes.add(code);
  });
  Object.values(serverState.leads || {}).forEach((sl) => {
    if (!sl || !sl.id) return;
    const code = String(sl.trackingCode || "").trim().toUpperCase();
    if (byKey.has(sl.id) || (code && seenCodes.has(code))) return;
    byKey.set(sl.id, sl);
    if (code) seenCodes.add(code);
  });
  return Array.from(byKey.values());
}

function findRawLeadById(id) {
  if (!id) return null;
  const fromFs = allLeads.find((l) => l.id === id);
  if (fromFs) return fromFs;
  if (serverState.leads?.[id]) return serverState.leads[id];
  if (serverState.assignments?.[id]) return { id, ...serverState.assignments[id] };
  return null;
}

function mergeTripRecord(lead) {
  const load = lead.loadId ? allLoadsMap.get(lead.loadId) : null;
  const assign = serverState.assignments?.[lead.id] || {};
  const track = serverState.tracking?.[lead.id] || {};
  const lr = lead.lr || serverState.lrs?.[lead.id] || null;

  const bids = lead.loadId ? (bidsByLoad.get(lead.loadId) || []) : [];
  const acceptedBid = load?.acceptedBidId
    ? bids.find((b) => b.id === load.acceptedBidId)
    : null;

  const trackLeadTs = Math.max(Number(lead.manualTrackingUpdatedAtMs || 0), Number(lead.driverLocationUpdatedAtMs || 0));
  const trackServerTs = Math.max(Number(track.manualTrackingUpdatedAtMs || 0), Number(track.driverLocationUpdatedAtMs || 0));
  const trackServerNewer = trackServerTs >= trackLeadTs;
  const leadHist = Array.isArray(lead.trackingHistory) ? lead.trackingHistory : [];
  const serverHist = Array.isArray(track.trackingHistory) ? track.trackingHistory : [];

  return {
    ...lead,
    loadingLocation: lead.loadingLocation || assign.loadingLocation || load?.loadingLocation || "",
    unloadingLocation: lead.unloadingLocation || assign.unloadingLocation || load?.unloadingLocation || "",
    pickupAddress: lead.pickupAddress || assign.pickupAddress || load?.pickupAddress || "",
    dropAddress: lead.dropAddress || assign.dropAddress || load?.dropAddress || "",
    pickupLat: lead.pickupLat ?? assign.pickupLat ?? load?.pickupLat ?? null,
    pickupLng: lead.pickupLng ?? assign.pickupLng ?? load?.pickupLng ?? null,
    dropLat: lead.dropLat ?? assign.dropLat ?? load?.dropLat ?? null,
    dropLng: lead.dropLng ?? assign.dropLng ?? load?.dropLng ?? null,
    distanceKm: lead.distanceKm ?? assign.distanceKm ?? load?.distanceKm ?? null,
    travelTime: lead.travelTime || assign.travelTime || load?.travelTime || "",
    sizeFeet: lead.sizeFeet ?? lead.sizeFt ?? assign.sizeFeet ?? load?.sizeFt ?? "",
    bodyType: lead.bodyType || assign.bodyType || load?.bodyType || "",
    tonnage: lead.tonnage ?? assign.tonnage ?? load?.tonnage ?? "",
    vehicleName: lead.vehicleName || assign.vehicleName || load?.vehicleName || "",
    contactPhone: lead.contactPhone || assign.contactPhone || "",
    customerName: lead.customerName || assign.customerName || "",
    customerEmail: lead.customerEmail || assign.customerEmail || "",
    serviceMode: lead.serviceMode || assign.serviceMode || load?.serviceMode || "road",
    subService: lead.subService || assign.subService || load?.subService || "",
    trackingCode: lead.trackingCode || assign.trackingCode || load?.trackingCode || "",
    cargoSummary: lead.cargoSummary || load?.cargoSummary || "",
    companyName: lead.companyName || "",
    commodity: lead.commodity || "",
    pickupDate: lead.pickupDate || "",
    booked: Boolean(lead.booked || load?.booked || assign.booked || acceptedBid),
    status: (lead.deleted || lead.status === "deleted")
      ? "deleted"
      : ((lead.booked || load?.booked || assign.booked || acceptedBid) ? "booked" : (lead.status || "searching")),
    assignedDriverUid: lead.assignedDriverUid || assign.assignedDriverUid || acceptedBid?.bidderUid || "",
    assignedDriverName: lead.assignedDriverName || assign.assignedDriverName || acceptedBid?.bidderName || "",
    assignedDriverPhone: lead.assignedDriverPhone || assign.assignedDriverPhone || acceptedBid?.phone || acceptedBid?.bidderPhone || "",
    assignedDriverEmail: cleanEmail(lead.assignedDriverEmail || assign.assignedDriverEmail || ""),
    assignedDriverDlNumber: String(lead.assignedDriverDlNumber || assign.assignedDriverDlNumber || "").trim().toUpperCase(),
    assignedVehicleNumber: lead.assignedVehicleNumber || assign.assignedVehicleNumber || acceptedBid?.vehicleNumber || "",
    quoteAmount: lead.quoteAmount ?? assign.quoteAmount ?? acceptedBid?.amount ?? load?.lowestBidAmount ?? null,
    assignedAtMs: lead.assignedAtMs || assign.assignedAtMs || 0,
    driverLat: trackServerNewer ? (track.driverLat ?? lead.driverLat ?? null) : (lead.driverLat ?? track.driverLat ?? null),
    driverLng: trackServerNewer ? (track.driverLng ?? lead.driverLng ?? null) : (lead.driverLng ?? track.driverLng ?? null),
    driverAddress: trackServerNewer ? (track.driverAddress || lead.driverAddress || "") : (lead.driverAddress || track.driverAddress || ""),
    driverShortPlace: trackServerNewer ? (track.driverShortPlace || lead.driverShortPlace || "") : (lead.driverShortPlace || track.driverShortPlace || ""),
    driverTrackingEnabled: Boolean(
      trackServerNewer
        ? (track.driverTrackingEnabled ?? lead.driverTrackingEnabled)
        : (lead.driverTrackingEnabled ?? track.driverTrackingEnabled)
    ),
    driverLocationUpdatedAtMs: Math.max(trackServerTs, trackLeadTs),
    manualTrackingUpdatedAtMs: Math.max(Number(track.manualTrackingUpdatedAtMs || 0), Number(lead.manualTrackingUpdatedAtMs || 0)),
    trackingSource: trackServerNewer ? (track.trackingSource || lead.trackingSource || "") : (lead.trackingSource || track.trackingSource || ""),
    tripProgressPct: trackServerNewer ? (track.tripProgressPct ?? lead.tripProgressPct ?? null) : (lead.tripProgressPct ?? track.tripProgressPct ?? null),
    tripPhase: trackServerNewer ? (track.tripPhase || lead.tripPhase || "") : (lead.tripPhase || track.tripPhase || ""),
    tripStatusLabel: trackServerNewer ? (track.tripStatusLabel || lead.tripStatusLabel || "") : (lead.tripStatusLabel || track.tripStatusLabel || ""),
    remainingKm: trackServerNewer ? (track.remainingKm ?? lead.remainingKm ?? null) : (lead.remainingKm ?? track.remainingKm ?? null),
    trackingHistory: serverHist.length >= leadHist.length ? serverHist : leadHist,
    lr,
    acceptedBid,
  };
}

function milestoneLabelFromPct(pct, place) {
  if (pct >= 100) return place ? `Reached destination · ${place}` : "Reached unloading destination";
  if (pct >= 75) return place ? `Approaching destination · ${place}` : `Approaching destination (${pct}%)`;
  if (pct >= 45) return place ? `Halfway / In transit · ${place}` : `In transit (${pct}%)`;
  if (pct > 0) return place ? `En route · ${place}` : `Started trip (${pct}%)`;
  return place ? `At ${place}` : "Assigned — ready to start";
}

function computeJourneyProgress(trip, lat = trip.driverLat, lng = trip.driverLng, shortPlace = trip.driverShortPlace) {
  const place = shortPlace || trip.driverAddress || "";
  const hasDriverCoords = Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
  const hasDriverAssigned = Boolean(trip.assignedVehicleNumber || trip.assignedDriverPhone || trip.assignedDriverEmail);
  const manualTs = Number(trip.manualTrackingUpdatedAtMs || 0);
  const driverTs = Number(trip.driverLocationUpdatedAtMs || 0);
  const hasManualOverride = Number.isFinite(Number(trip.tripProgressPct))
    && (manualTs > 0 && manualTs >= driverTs || !hasDriverCoords);

  if (trip.tripPhase === "reached" || (hasManualOverride && Number(trip.tripProgressPct) >= 100)) {
    return {
      pct: 100,
      phase: "reached",
      remainingKm: 0,
      statusLabel: place ? `Reached destination · ${place}` : "Reached unloading destination",
    };
  }

  if (hasManualOverride) {
    const pct = Math.max(0, Math.min(100, Math.round(Number(trip.tripProgressPct))));
    if (pct > 0 || place) {
      const phase = pct >= 100 ? "reached" : (pct > 15 ? "in_transit" : (pct > 0 ? "pickup" : (hasDriverAssigned ? "assigned" : "booked")));
      const totalKm = Number(trip.distanceKm);
      const estRem = Number.isFinite(totalKm) ? Math.max(0, Math.round(totalKm * (1 - pct / 100))) : (trip.remainingKm ?? null);
      return {
        pct,
        phase,
        remainingKm: estRem,
        statusLabel: milestoneLabelFromPct(pct, place),
      };
    }
  }

  if (!hasDriverCoords) {
    if (trip.tripPhase === "pickup" || trip.tripPhase === "in_transit") {
      const pct = Math.max(15, Number(trip.tripProgressPct || 15));
      return {
        pct,
        phase: "pickup",
        remainingKm: trip.distanceKm ?? null,
        statusLabel: trip.tripStatusLabel || milestoneLabelFromPct(pct, place),
      };
    }
    if (hasDriverAssigned) {
      return {
        pct: 8,
        phase: "assigned",
        remainingKm: trip.distanceKm ?? null,
        statusLabel: place ? `Vehicle assigned · ${place}` : "Vehicle & driver assigned — ready to load",
      };
    }
    if (trip.booked) {
      return {
        pct: 5,
        phase: "booked",
        remainingKm: trip.distanceKm ?? null,
        statusLabel: "Booking confirmed — assigning driver",
      };
    }
    return {
      pct: 0,
      phase: "searching",
      remainingKm: trip.distanceKm ?? null,
      statusLabel: "Requirement posted — preparing quote",
    };
  }

  const pLat = Number(trip.pickupLat);
  const pLng = Number(trip.pickupLng);
  const dLat = Number(trip.dropLat);
  const dLng = Number(trip.dropLng);
  const hasEndpoints = [pLat, pLng, dLat, dLng].every(Number.isFinite);

  if (!hasEndpoints) {
    const pct = Number.isFinite(Number(trip.tripProgressPct)) ? Math.max(15, Number(trip.tripProgressPct)) : 35;
    return {
      pct,
      phase: pct >= 96 ? "reached" : "in_transit",
      remainingKm: trip.remainingKm ?? null,
      statusLabel: place ? `On the way · ${place}` : "Live GPS active",
    };
  }

  const fromPickup = haversineKm(pLat, pLng, Number(lat), Number(lng)) ?? 0;
  const toDrop = haversineKm(Number(lat), Number(lng), dLat, dLng) ?? 0;
  const totalSpan = Math.max(1, fromPickup + toDrop);
  let pct = Math.round((fromPickup / totalSpan) * 100);
  if (toDrop <= 2.0) pct = 100;
  else if (fromPickup <= 1.5 && pct < 12) pct = trip.tripPhase === "pickup" ? 15 : 10;
  pct = Math.max(8, Math.min(100, pct));

  let phase = "in_transit";
  let statusLabel = "";
  if (pct >= 96 || toDrop <= 2.0) {
    pct = 100;
    phase = "reached";
    statusLabel = place ? `Reached destination · ${place}` : "Reached unloading location";
  } else if (pct <= 16) {
    phase = "pickup";
    statusLabel = place ? `At loading location · ${place}` : "At loading point";
  } else if (pct < 42) {
    statusLabel = place ? `Started & on the way · ${place}` : `Started trip (${pct}% done)`;
  } else if (pct < 68) {
    statusLabel = place ? `Halfway through journey (${pct}%) · ${place}` : `Halfway through journey (${pct}%)`;
  } else {
    statusLabel = place
      ? `About to reach destination (${toDrop} km left) · ${place}`
      : `About to reach destination (${toDrop} km left)`;
  }

  return {
    pct,
    phase,
    remainingKm: toDrop,
    statusLabel,
  };
}

function getTripLifecycle(trip, journey = computeJourneyProgress(trip)) {
  const base = leadStatus(trip);
  const hasDriver = Boolean(trip.assignedVehicleNumber || trip.assignedDriverPhone || trip.assignedDriverEmail);
  if (base === "deleted") return { key: "deleted", label: "Deleted", badgeClass: "is-followup" };
  if (journey.phase === "reached" || journey.pct >= 100) return { key: "reached", label: "Delivered", badgeClass: "is-reached" };
  if (journey.phase === "in_transit" || journey.phase === "pickup" || trip.driverLat != null || Boolean(trip.driverAddress) || Number(trip.tripProgressPct || 0) > 0) {
    return { key: "in_transit", label: "In Transit", badgeClass: "is-transit" };
  }
  if (hasDriver) return { key: "assigned", label: "Driver Assigned", badgeClass: "is-assigned" };
  if (base === "booked") return { key: "booked", label: "Booked", badgeClass: "is-booked" };
  if (base === "follow_up") return { key: "follow_up", label: "Follow Up", badgeClass: "is-followup" };
  return { key: "searching", label: "Fresh Lead", badgeClass: "is-fresh" };
}

function postedMs(row) {
  if (Number.isFinite(row?.createdAtMs)) return row.createdAtMs;
  if (row?.createdAt?.toMillis) return row.createdAt.toMillis();
  if (Number.isFinite(row?.createdAt?.seconds)) return row.createdAt.seconds * 1000;
  if (Number.isFinite(row?.createdAt?._seconds)) return row.createdAt._seconds * 1000;
  if (Number.isFinite(row?.updatedAtMs)) return row.updatedAtMs;
  if (Number.isFinite(row?.assignedAtMs)) return row.assignedAtMs;
  return 0;
}

function formatStamp(value) {
  if (!value) return "—";
  const date = value.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatRelative(ms) {
  if (!ms) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function kmText(row) {
  const km = row.distanceKm ?? row.km;
  return km != null && km !== "" ? `${km} km` : "—";
}

function sizeText(row) {
  const size = row.sizeFeet ?? row.sizeFt;
  return size != null && size !== "" ? `${size} ft` : "—";
}

function bodyText(row) {
  const raw = String(row.bodyType || "").trim().toLowerCase();
  if (raw === "open") return "Open";
  if (raw === "container") return "Container";
  return row.bodyType || "—";
}

function leadStatus(lead) {
  if (lead.deleted || lead.status === "deleted") return "deleted";
  if (lead.booked || lead.status === "booked") return "booked";
  if (lead.status === "follow_up") return "follow_up";
  return "searching";
}

function isFreshLead(lead) {
  const status = leadStatus(lead);
  if (status !== "searching") return false;
  const ms = postedMs(lead);
  if (!ms) return false;
  if (liveNotifiedIds.has(lead.id)) return true;
  const seenMs = getSeenMs();
  return ms > seenMs && Date.now() - ms <= FRESH_WINDOW_MS;
}

function getSeenMs() {
  try { return Number(localStorage.getItem(SEEN_KEY) || 0); } catch { return 0; }
}

function setSeenMs(ms) {
  try { localStorage.setItem(SEEN_KEY, String(ms)); } catch { /* ignore */ }
}

function phoneLink(phone) {
  const d = digits(phone);
  if (!d) return "";
  return d.length === 10 ? `tel:+91${d}` : `tel:${d}`;
}

function whatsappDirectLink(phone, text) {
  const d = digits(phone);
  if (!d) return "";
  const waNumber = d.length === 10 ? `91${d}` : d;
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`;
}

function buildWhatsAppConfirmText(lead) {
  const lines = [
    "Hello! Greetings from Verified Trucks.",
    "We received your truck booking requirement. Please confirm the details below:",
    `• Pickup: ${lead.loadingLocation || "—"}${lead.pickupAddress && lead.pickupAddress !== lead.loadingLocation ? ` (${lead.pickupAddress})` : ""}`,
    `• Drop: ${lead.unloadingLocation || "—"}${lead.dropAddress && lead.dropAddress !== lead.unloadingLocation ? ` (${lead.dropAddress})` : ""}`,
    `• Size: ${sizeText(lead)}`,
    `• Body type: ${bodyText(lead)}`,
    `• Vehicle model: ${lead.vehicleName || "—"}`,
    `• Weight: ${lead.tonnage != null && lead.tonnage !== "" ? `${lead.tonnage} T` : "—"}`,
  ];
  if (lead.distanceKm != null || lead.km != null) lines.push(`• Distance: ${kmText(lead)}`);
  if (lead.travelTime) lines.push(`• Est. travel time: ${lead.travelTime}`);
  lines.push("Please confirm if these details are correct so we can share the best quote and assign your vehicle.");
  return lines.join("\n");
}

function whatsappLink(lead) {
  return whatsappDirectLink(lead.contactPhone, buildWhatsAppConfirmText(lead));
}

function leadNotes(lead) {
  const list = Array.isArray(lead.notes) ? lead.notes.slice() : [];
  if (!list.length && lead.adminNote) {
    list.push({ text: lead.adminNote, by: "", createdAtMs: postedMs(lead) });
  }
  return list.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
}

function matchesSearch(trip, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  const hay = [
    trip.id,
    trip.loadId,
    trip.loadingLocation,
    trip.unloadingLocation,
    trip.pickupAddress,
    trip.dropAddress,
    trip.customerName,
    trip.customerEmail,
    trip.contactPhone,
    trip.assignedDriverName,
    trip.assignedDriverPhone,
    trip.assignedDriverEmail,
    trip.assignedDriverDlNumber,
    trip.assignedVehicleNumber,
    trip.driverAddress,
    trip.lr?.lrNo,
    trip.lr?.consignor?.name,
    trip.lr?.consignee?.name,
  ].filter(Boolean).join(" ").toLowerCase();
  return hay.includes(q);
}

function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  } catch { /* ignore */ }
}

function fireDesktopNotification(lead) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const title = `Fresh lead: ${lead.loadingLocation || "?"} → ${lead.unloadingLocation || "?"}`;
    const body = `${sizeText(lead)} · ${bodyText(lead)} · ${lead.tonnage || "?"} T · ${lead.contactPhone || "No phone"}`;
    const n = new Notification(title, { body, icon: "/assets/logo-128.png", tag: `lead-${lead.id}` });
    n.onclick = () => { window.focus(); n.close(); };
  } catch { /* ignore */ }
}

function syncNotifButton() {
  const btn = document.getElementById("admin-notif-toggle");
  if (!btn) return;
  if (typeof Notification === "undefined") { btn.hidden = true; return; }
  btn.hidden = false;
  if (Notification.permission === "granted") {
    btn.textContent = "Alerts active";
    btn.classList.add("is-active");
  } else if (Notification.permission === "denied") {
    btn.textContent = "Alerts blocked";
    btn.classList.remove("is-active");
  } else {
    btn.textContent = "Enable alerts";
    btn.classList.remove("is-active");
  }
}

document.getElementById("admin-notif-toggle")?.addEventListener("click", async () => {
  if (typeof Notification === "undefined") return;
  if (Notification.permission === "default") await Notification.requestPermission();
  syncNotifButton();
});

document.getElementById("admin-mark-seen")?.addEventListener("click", () => {
  setSeenMs(Date.now());
  liveNotifiedIds.clear();
  if (adminSection === "inbox") adminSection = "dispatch";
  renderAdminView(true);
});

function stopAdmin() {
  if (adminUnsub) adminUnsub();
  adminUnsub = null;
  initialSnapshotDone = false;
  knownLeadIds.clear();
  liveNotifiedIds.clear();
  confirmDeleteIds.clear();
  allLeads = [];
  lastAdminSig = "";
}

function stopMyLeads() {
  if (myLeadsUnsub) myLeadsUnsub();
  myLeadsUnsub = null;
  lastCustomerSig = "";
  destroyCustomerMaps();
}



// ================= ADMIN DISPATCH PORTAL =================
function listenAdmin() {
  stopAdmin();
  const board = document.getElementById("admin-board");
  adminUnsub = onSnapshot(collection(db, "leads"), (snap) => {
    const newFreshArrivals = [];
    snap.docChanges().forEach((change) => {
      const data = { id: change.doc.id, ...change.doc.data() };
      if (change.type === "added") {
        if (initialSnapshotDone && !knownLeadIds.has(data.id) && leadStatus(data) === "searching") {
          liveNotifiedIds.add(data.id);
          newFreshArrivals.push(data);
        }
        knownLeadIds.add(data.id);
      }
    });

    initialSnapshotDone = true;
    allLeads = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((lead) => leadStatus(lead) !== "deleted")
      .sort((a, b) => postedMs(b) - postedMs(a));

    renderAdminView(false);

    if (newFreshArrivals.length) {
      playNotificationChime();
      newFreshArrivals.forEach((lead) => fireDesktopNotification(lead));
    }
  }, (err) => {
    if (board) board.innerHTML = `<p class="form-message error">${escapeHtml(err.message)}</p>`;
  });
}

function renderAdminCard(lead, { compact = false } = {}) {
  const status = leadStatus(lead);
  const journey = computeJourneyProgress(lead);
  const stage = getTripLifecycle(lead, journey);
  const ms = postedMs(lead);
  const stamp = formatStamp(lead.createdAt || lead.createdAtMs);
  const rel = formatRelative(ms);
  const telHref = phoneLink(lead.contactPhone);
  const waHref = whatsappLink(lead);
  const driverTelHref = phoneLink(lead.assignedDriverPhone);
  const notes = leadNotes(lead);
  const confirmingDelete = confirmDeleteIds.has(lead.id);
  const fullPickup = lead.pickupAddress && lead.pickupAddress !== lead.loadingLocation ? lead.pickupAddress : "";
  const fullDrop = lead.dropAddress && lead.dropAddress !== lead.unloadingLocation ? lead.dropAddress : "";
  const hasDriver = Boolean(lead.assignedDriverEmail || lead.assignedDriverPhone || lead.assignedVehicleNumber || lead.assignedDriverDlNumber);
  const feedback = adminFeedbackMap.get(lead.id);
  const checkpoints = Array.isArray(lead.trackingHistory) ? lead.trackingHistory.slice(-3).reverse() : [];

  const notesHtml = notes.length
    ? `<ul class="admin-note-list">${notes.map((n) => `
        <li>
          <span class="admin-note-text">${escapeHtml(n.text)}</span>
          <span class="admin-note-meta">${escapeHtml(formatStamp(n.createdAtMs))}</span>
        </li>`).join("")}</ul>`
    : `<p class="admin-note-empty">No comments or notes logged yet.</p>`;

  const lrBannerHtml = lead.lr ? `
    <div class="admin-lr-banner">
      <div>
        <strong>LR #${escapeHtml(lead.lr.lrNo)}</strong>
        <span>${escapeHtml(lead.lr.lrDate || "")} · ${escapeHtml(lead.lr.paymentStatus || "To Be Billed")} · Sent to customer</span>
      </div>
      <div class="admin-lr-banner-actions">
        <button type="button" class="admin-action-btn" data-action="view-lr" data-id="${escapeHtml(lead.id)}">View / Print</button>
        <button type="button" class="admin-action-btn is-followup" data-action="open-lr" data-id="${escapeHtml(lead.id)}">Edit LR</button>
        <button type="button" class="admin-action-btn is-book" data-action="open-gst-bill" data-id="${escapeHtml(lead.id)}">GST Bill</button>
      </div>
    </div>` : "";

  const modeLabel = formatServiceModeLabel(lead);
  const isNonStandardRoad = Boolean(modeLabel);
  const refLabel = lead.trackingCode ? `REF ${lead.trackingCode}` : `LOAD ${lead.loadId || lead.id}`;
  const isDone = journey.pct >= 100 || stage.key === "reached";
  const adminFactsHtml = isNonStandardRoad
    ? `
        <div><dt>Service</dt><dd>${escapeHtml(modeLabel)}</dd></div>
        <div><dt>Cargo Specs</dt><dd>${escapeHtml(lead.cargoSummary || "—")}</dd></div>
        <div><dt>Company</dt><dd>${escapeHtml(lead.companyName || "—")}</dd></div>
        <div><dt>Commodity</dt><dd>${escapeHtml(lead.commodity || "—")}</dd></div>
        <div><dt>Distance</dt><dd class="tabular-mono">${escapeHtml(kmText(lead))}</dd></div>
        <div><dt>Est. Time</dt><dd>${escapeHtml(lead.travelTime || "—")}</dd></div>
        <div><dt>Customer</dt><dd>${escapeHtml(lead.customerName || lead.customerEmail || "Guest")}</dd></div>
        <div><dt>Mobile</dt><dd class="tabular-mono">${escapeHtml(lead.contactPhone || "—")}</dd></div>`
    : `
        <div><dt>Truck Size</dt><dd class="tabular-mono">${escapeHtml(sizeText(lead))}</dd></div>
        <div><dt>Body Type</dt><dd>${escapeHtml(bodyText(lead))}</dd></div>
        <div><dt>Vehicle</dt><dd>${escapeHtml(lead.vehicleName || "Any matching")}</dd></div>
        <div><dt>Weight</dt><dd class="tabular-mono">${escapeHtml(lead.tonnage != null && lead.tonnage !== "" ? `${lead.tonnage} T` : "—")}</dd></div>
        <div><dt>Distance</dt><dd class="tabular-mono">${escapeHtml(kmText(lead))}</dd></div>
        <div><dt>Est. Time</dt><dd>${escapeHtml(lead.travelTime || "—")}</dd></div>
        <div><dt>Customer</dt><dd>${escapeHtml(lead.customerName || lead.customerEmail || "Guest")}</dd></div>
        <div><dt>Mobile</dt><dd class="tabular-mono">${escapeHtml(lead.contactPhone || "—")}</dd></div>`;

  return `
    <article class="admin-lead-card is-${escapeHtml(stage.key)} ${compact ? "is-inbox-card" : ""}" data-lead-id="${escapeHtml(lead.id)}">
      <header class="admin-lead-head">
        <div class="admin-lead-head-meta">
          <span class="status-tag ${escapeHtml(stage.badgeClass)}">${escapeHtml(stage.label)}</span>
          ${modeLabel ? `<span class="meta-sep" aria-hidden="true">·</span><span class="status-tag">${escapeHtml(modeLabel)}</span>` : ""}
          ${lead.lr ? `<span class="meta-sep" aria-hidden="true">·</span><span class="status-tag is-lr-issued">LR #${escapeHtml(lead.lr.lrNo)}</span>` : ""}
          <span class="meta-sep" aria-hidden="true">·</span>
          <span class="admin-lead-time" title="${escapeHtml(stamp)}">${escapeHtml(stamp)}${rel ? ` (${escapeHtml(rel)})` : ""}</span>
        </div>
        <span class="admin-lead-id tabular-mono">${escapeHtml(refLabel)}</span>
      </header>

      <div class="admin-lead-top-split">
        <div class="admin-lead-route">
          <h3>${escapeHtml(lead.loadingLocation || "—")} <span>→</span> ${escapeHtml(lead.unloadingLocation || "—")}</h3>
          ${(fullPickup || fullDrop) ? `<p class="admin-lead-addrs">${escapeHtml(fullPickup || lead.loadingLocation || "—")} → ${escapeHtml(fullDrop || lead.unloadingLocation || "—")}</p>` : ""}
        </div>
        <div class="admin-quick-comm">
          ${telHref ? `<a class="admin-action-btn is-call" href="${escapeHtml(telHref)}">Call ${escapeHtml(lead.contactPhone)}</a>` : ""}
          ${waHref ? `<a class="admin-action-btn is-wa" href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer">WhatsApp confirm</a>` : ""}
        </div>
      </div>

      <dl class="admin-lead-facts">${adminFactsHtml}
      </dl>

      <div class="admin-ops-grid">
        <section class="admin-col-box admin-col-dispatch">
          <div class="admin-assign-head">
            <strong>Driver, Vehicle &amp; DL Assignment</strong>
            <span class="status-tag ${hasDriver ? "is-assigned" : "is-fresh"}">${hasDriver ? escapeHtml(lead.assignedVehicleNumber || "Driver Assigned") : "Awaiting Driver"}</span>
          </div>

          ${hasDriver ? `
            <div class="admin-assigned-summary">
              <div><span>Driver Name</span><strong>${escapeHtml(lead.assignedDriverName || "Assigned Driver")}</strong></div>
              <div><span>Driver Mobile</span><strong class="tabular-mono">${driverTelHref ? `<a href="${escapeHtml(driverTelHref)}">${escapeHtml(lead.assignedDriverPhone)}</a>` : escapeHtml(lead.assignedDriverEmail || "—")}</strong></div>
              <div><span>Vehicle Number</span><strong class="tabular-mono">${escapeHtml(lead.assignedVehicleNumber || "—")}</strong></div>
              <div><span>Driver DL Number</span><strong class="tabular-mono">${escapeHtml(lead.assignedDriverDlNumber || "Pending")}</strong></div>
              <div><span>Driver Email</span><strong>${escapeHtml(lead.assignedDriverEmail || "—")}</strong></div>
              <div><span>Agreed Freight</span><strong class="tabular-mono">${lead.quoteAmount != null ? `₹${Number(lead.quoteAmount).toLocaleString("en-IN")}` : "—"}</strong></div>
            </div>` : ""}

          <form class="admin-assign-form" data-assign-lead="${escapeHtml(lead.id)}">
            <input type="text" name="driverName" placeholder="Driver full name" value="${escapeHtml(lead.assignedDriverName || "")}" aria-label="Driver name" />
            <input type="text" name="driverContact" required placeholder="Driver 10-digit mobile or email" value="${escapeHtml(lead.assignedDriverPhone || lead.assignedDriverEmail || "")}" aria-label="Driver phone or email" />
            <input type="text" name="vehicleNumber" required placeholder="Vehicle No (KA01AB1234)" value="${escapeHtml(lead.assignedVehicleNumber || "")}" aria-label="Vehicle number" />
            <input type="text" name="driverDlNumber" maxlength="40" placeholder="Driver DL No (KA01 20190012345)" value="${escapeHtml(lead.assignedDriverDlNumber || "")}" aria-label="Driver DL number" />
            <input type="number" name="quoteAmount" class="admin-assign-wide" min="0" step="1" placeholder="Agreed Freight ₹ (optional)" value="${lead.quoteAmount != null ? escapeHtml(String(lead.quoteAmount)) : ""}" aria-label="Agreed freight amount" />
            <button type="submit" class="admin-action-btn is-book admin-assign-submit">${hasDriver ? "Update driver & DL details" : "Assign driver & vehicle"}</button>
          </form>
        </section>

        <section class="admin-col-box admin-progress-module">
          <div class="admin-assign-head">
            <strong>Live Tracking &amp; Reached Point</strong>
            <span class="tabular-mono telemetry-pct-readout">${journey.pct}%</span>
          </div>
          <div class="pf-hbar" role="progressbar" aria-valuenow="${journey.pct}" aria-valuemin="0" aria-valuemax="100">
            <div class="pf-hbar-fill ${isDone ? "is-done" : ""}" style="width:${journey.pct}%"></div>
          </div>
          <p class="admin-live-gps-addr">
            <strong>Reached point:</strong> ${lead.driverAddress ? escapeHtml(lead.driverAddress) : "No checkpoint address entered yet"}${lead.driverLocationUpdatedAtMs ? ` · <span class="admin-lead-time">${escapeHtml(formatRelative(lead.driverLocationUpdatedAtMs))}</span>` : ""}
          </p>
          <form class="admin-progress-form" data-progress-lead="${escapeHtml(lead.id)}">
            <div class="admin-pct-row">
              <input type="range" name="progressSlider" min="0" max="100" step="1" value="${journey.pct}" aria-label="Trip completion percentage slider" />
              <div class="admin-pct-input-wrap">
                <input type="number" name="progressPct" min="0" max="100" step="1" value="${journey.pct}" required aria-label="Trip completion percentage" />
                <span>%</span>
              </div>
            </div>
            <div class="admin-pct-presets">
              <button type="button" class="pct-preset-btn" data-pct-preset="15">15% Loaded</button>
              <button type="button" class="pct-preset-btn" data-pct-preset="35">35%</button>
              <button type="button" class="pct-preset-btn" data-pct-preset="50">50% Halfway</button>
              <button type="button" class="pct-preset-btn" data-pct-preset="75">75%</button>
              <button type="button" class="pct-preset-btn" data-pct-preset="90">90% Near</button>
              <button type="button" class="pct-preset-btn" data-pct-preset="100">100% Reached</button>
            </div>
            <input type="text" name="reachedAddress" maxlength="320" required placeholder="Current reached point address (e.g. Kurnool Toll Plaza, NH 44)" value="${escapeHtml(lead.driverAddress || "")}" aria-label="Current reached point address" />
            <button type="submit" class="admin-action-btn is-call admin-assign-submit">Update progress &amp; reached address</button>
          </form>
          ${checkpoints.length ? `
            <details class="cust-drawer">
              <summary>Recent checkpoints (${checkpoints.length})</summary>
              <ul class="checkpoint-mini-log">
                ${checkpoints.map((cp) => `
                  <li>
                    <span class="tabular-mono">${escapeHtml(String(cp.pct))}%</span>
                    <span>${escapeHtml(cp.address || "Checkpoint updated")}</span>
                    <time>${escapeHtml(formatRelative(cp.updatedAtMs) || formatStamp(cp.updatedAtMs))}</time>
                  </li>`).join("")}
              </ul>
            </details>` : ""}
        </section>
      </div>

      ${feedback?.text ? `<p class="form-message ${escapeHtml(feedback.type)} admin-inline-msg">${escapeHtml(feedback.text)}</p>` : ""}
      ${lrBannerHtml}

      <footer class="admin-card-footer">
        <div class="admin-lead-actions">
          ${status !== "booked" ? `<button type="button" class="admin-action-btn is-book" data-action="book" data-id="${escapeHtml(lead.id)}">Mark booked</button>` : `<span class="admin-booked-tag">Booked</span>`}
          ${status !== "follow_up" && status !== "booked" ? `<button type="button" class="admin-action-btn is-followup" data-action="follow_up" data-id="${escapeHtml(lead.id)}">Follow up</button>` : ""}
          <button type="button" class="admin-action-btn is-lr" data-action="open-lr" data-id="${escapeHtml(lead.id)}">${lead.lr ? "Edit LR" : "Generate & Send LR"}</button>
          <button type="button" class="admin-action-btn is-book" data-action="open-gst-bill" data-id="${escapeHtml(lead.id)}">GST Bill</button>
          ${hasDriver && stage.key !== "reached" ? `<button type="button" class="admin-action-btn" data-action="mark-delivered" data-id="${escapeHtml(lead.id)}">Mark delivered (100%)</button>` : ""}
          ${confirmingDelete
            ? `<button type="button" class="admin-action-btn is-danger" data-action="delete-confirm" data-id="${escapeHtml(lead.id)}">Confirm delete</button>
               <button type="button" class="admin-action-btn" data-action="delete-cancel" data-id="${escapeHtml(lead.id)}">Cancel</button>`
            : `<button type="button" class="admin-action-btn is-delete" data-action="delete-ask" data-id="${escapeHtml(lead.id)}">Delete</button>`}
        </div>

        <details class="admin-notes-drawer">
          <summary>Internal notes (${notes.length})</summary>
          <div class="admin-lead-notes">
            ${notesHtml}
            <form class="admin-note-form" data-lead-id="${escapeHtml(lead.id)}">
              <input type="text" name="note" maxlength="500" placeholder="Add follow-up comment or quote note..." aria-label="Add comment or note" />
              <button type="submit" class="admin-action-btn">Save note</button>
            </form>
          </div>
        </details>
      </footer>
    </article>`;
}

function matchesAdminMode(trip) {
  if (adminModeFilter === "all") return true;
  return String(trip.serviceMode || "road").toLowerCase() === adminModeFilter;
}

function renderAdminFleetSection(mergedList, board) {
  const activeFleet = mergedList
    .filter((t) => {
      const k = getTripLifecycle(t).key;
      return k === "assigned" || k === "in_transit" || k === "reached";
    })
    .filter(matchesAdminMode)
    .filter((t) => matchesSearch(t, adminSearch))
    .sort((a, b) => postedMs(b) - postedMs(a));

  if (!activeFleet.length) {
    board.innerHTML = `<p class="empty-note">No dispatched shipments or active trips match this view yet.</p>`;
    return;
  }

  board.innerHTML = `
    <div class="fleet-cards-grid">
      ${activeFleet.map((t) => {
        const j = computeJourneyProgress(t);
        const s = getTripLifecycle(t, j);
        const isDone = j.pct >= 100 || s.key === "reached";
        const drvTel = phoneLink(t.assignedDriverPhone);
        const custTel = phoneLink(t.contactPhone);
        return `
          <article class="fleet-card is-${escapeHtml(s.key)}">
            <header class="fleet-card-head">
              <div>
                <span class="status-tag ${escapeHtml(s.badgeClass)}">${escapeHtml(s.label)}</span>
                <span class="meta-sep" aria-hidden="true">·</span>
                <span class="admin-lead-time">${escapeHtml(formatStamp(t.createdAt || t.createdAtMs))}</span>
                <h3>${escapeHtml(t.loadingLocation || "—")} <span>→</span> ${escapeHtml(t.unloadingLocation || "—")}</h3>
              </div>
              <div class="fleet-veh-tag tabular-mono">${escapeHtml(t.assignedVehicleNumber || "Pending vehicle")}</div>
            </header>

            <div class="fleet-meta-grid">
              <div><span>Driver Name</span><strong>${escapeHtml(t.assignedDriverName || "Assigned Driver")}</strong></div>
              <div><span>Driver Mobile</span><strong class="tabular-mono">${drvTel ? `<a href="${escapeHtml(drvTel)}">${escapeHtml(t.assignedDriverPhone)}</a>` : escapeHtml(t.assignedDriverEmail || "—")}</strong></div>
              <div><span>Driver DL No.</span><strong class="tabular-mono">${escapeHtml(t.assignedDriverDlNumber || "Pending")}</strong></div>
              <div><span>Customer Mobile</span><strong class="tabular-mono">${custTel ? `<a href="${escapeHtml(custTel)}">${escapeHtml(t.contactPhone)}</a>` : "—"}</strong></div>
            </div>

            <div class="fleet-track-wrap">
              <div class="admin-assign-head">
                <span class="fleet-track-status">${escapeHtml(j.statusLabel)}</span>
                <strong class="tabular-mono telemetry-pct-readout">${j.pct}% completed</strong>
              </div>
              <div class="pf-hbar" role="progressbar" aria-valuenow="${j.pct}" aria-valuemin="0" aria-valuemax="100">
                <div class="pf-hbar-fill ${isDone ? "is-done" : ""}" style="width:${j.pct}%"></div>
              </div>
              <p class="admin-live-gps-addr">
                ${t.driverAddress ? escapeHtml(t.driverAddress) : "Awaiting reached point update"}${t.driverLocationUpdatedAtMs ? ` · <span class="admin-lead-time">${escapeHtml(formatRelative(t.driverLocationUpdatedAtMs))}</span>` : ""}
              </p>
            </div>

            <form class="admin-progress-form is-compact" data-progress-lead="${escapeHtml(t.id)}">
              <div class="admin-pct-row">
                <input type="range" name="progressSlider" min="0" max="100" step="1" value="${j.pct}" aria-label="Trip completion percentage slider" />
                <div class="admin-pct-input-wrap">
                  <input type="number" name="progressPct" min="0" max="100" step="1" value="${j.pct}" required aria-label="Trip completion percentage" />
                  <span>%</span>
                </div>
              </div>
              <input type="text" name="reachedAddress" maxlength="320" required placeholder="Vehicle current reached point address" value="${escapeHtml(t.driverAddress || "")}" aria-label="Current reached point address" />
              <button type="submit" class="admin-action-btn is-call">Update progress &amp; address</button>
            </form>

            <div class="fleet-card-actions">
              ${s.key !== "reached" ? `<button type="button" class="admin-action-btn is-followup" data-action="mark-delivered" data-id="${escapeHtml(t.id)}">Mark delivered (100%)</button>` : ""}
              <button type="button" class="admin-action-btn is-lr" data-action="open-lr" data-id="${escapeHtml(t.id)}">${t.lr ? "Edit LR" : "Generate LR"}</button>
              <button type="button" class="admin-action-btn is-book" data-action="open-gst-bill" data-id="${escapeHtml(t.id)}">GST Bill</button>
              ${t.lr ? `<button type="button" class="admin-action-btn" data-action="view-lr" data-id="${escapeHtml(t.id)}">View LR</button>` : ""}
            </div>
          </article>`;
      }).join("")}
    </div>`;
}

function renderAdminLrsSection(mergedList, board) {
  const lrTrips = mergedList
    .filter((t) => Boolean(t.lr))
    .filter(matchesAdminMode)
    .filter((t) => matchesSearch(t, adminSearch))
    .sort((a, b) => postedMs(b) - postedMs(a));
  if (!lrTrips.length) {
    board.innerHTML = `<p class="empty-note">No Lorry Receipts generated yet. Open any booked lead under Dispatch and click Generate &amp; Send LR.</p>`;
    return;
  }

  board.innerHTML = `
    <div class="leaderboard-wrap">
      <table class="lead-table lr-ledger-table">
        <thead>
          <tr>
            <th>LR No. &amp; Date</th>
            <th>Route</th>
            <th>Consignor → Consignee</th>
            <th>Vehicle</th>
            <th>Payment &amp; Freight</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${lrTrips.map((t) => `
            <tr>
              <td>
                <strong>${escapeHtml(t.lr.lrNo)}</strong>
                <div class="lr-cell-sub">${escapeHtml(t.lr.lrDate || "—")}</div>
              </td>
              <td>
                <strong>${escapeHtml(t.lr.from || t.loadingLocation || "—")} → ${escapeHtml(t.lr.to || t.unloadingLocation || "—")}</strong>
                <div class="lr-cell-sub">${escapeHtml(t.lr.deliveryType || "Door Delivery")}</div>
              </td>
              <td>
                <div>${escapeHtml(t.lr.consignor?.name || "—")}</div>
                <div class="lr-cell-sub">to ${escapeHtml(t.lr.consignee?.name || "—")}</div>
              </td>
              <td><strong>${escapeHtml(t.lr.vehicleNo || t.assignedVehicleNumber || "—")}</strong></td>
              <td>
                <div>${escapeHtml(t.lr.paymentStatus || "To Be Billed")}</div>
                <div class="lr-cell-sub">${escapeHtml(t.lr.totals?.freight || "—")}</div>
              </td>
              <td>
                <div class="lr-ledger-btns">
                  <button type="button" class="admin-action-btn is-book" data-action="view-lr" data-id="${escapeHtml(t.id)}">View / Print</button>
                  <button type="button" class="admin-action-btn" data-action="open-lr" data-id="${escapeHtml(t.id)}">Edit</button>
                  <button type="button" class="admin-action-btn is-wa" data-action="open-gst-bill" data-id="${escapeHtml(t.id)}">GST Bill</button>
                </div>
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

function renderAdminView(force = false) {
  if (activeRole() !== "admin") return;
  if (!force && isEditingInside("admin-board")) return;

  const kpiGrid = document.getElementById("admin-kpi-grid");
  const sectionTabs = document.getElementById("admin-section-tabs");
  const filterBox = document.getElementById("admin-filters");
  const notifBox = document.getElementById("admin-notifications");
  const markSeenBtn = document.getElementById("admin-mark-seen");
  const board = document.getElementById("admin-board");
  if (!board) return;

  const mergedList = combinedRawLeads(allLeads)
    .map(mergeTripRecord)
    .sort((a, b) => postedMs(b) - postedMs(a));
  const freshNotifs = mergedList.filter(isFreshLead);

  if (adminSection === "partners") adminSection = "dispatch";

  const enriched = mergedList.map((t) => ({ trip: t, life: getTripLifecycle(t) }));
  const counts = {
    all: enriched.length,
    freshNotifs: freshNotifs.length,
    searching: enriched.filter((x) => x.life.key === "searching").length,
    follow_up: enriched.filter((x) => x.life.key === "follow_up").length,
    booked: enriched.filter((x) => x.life.key === "booked").length,
    assigned: enriched.filter((x) => x.life.key === "assigned").length,
    in_transit: enriched.filter((x) => x.life.key === "in_transit").length,
    reached: enriched.filter((x) => x.life.key === "reached").length,
    lr: enriched.filter((x) => Boolean(x.trip.lr)).length,
    fleet: enriched.filter((x) => ["assigned", "in_transit", "reached"].includes(x.life.key)).length,
  };

  const invCount = getInvoicesCount();
  const sig = JSON.stringify([
    adminSection,
    adminFilter,
    adminModeFilter,
    adminSearch,
    invCount,
    counts,
    Array.from(confirmDeleteIds),
    Array.from(adminFeedbackMap.entries()),
    enriched.map((x) => [
      x.trip.id, x.life.key, x.trip.driverLocationUpdatedAtMs, x.trip.manualTrackingUpdatedAtMs,
      x.trip.tripProgressPct, x.trip.driverAddress, x.trip.assignedDriverDlNumber,
      x.trip.lr?.sentAtMs || 0, (x.trip.notes || []).length, x.trip.assignedVehicleNumber,
    ]),
  ]);
  if (!force && sig === lastAdminSig) return;
  lastAdminSig = sig;

  if (markSeenBtn) markSeenBtn.hidden = freshNotifs.length === 0;

  if (kpiGrid) {
    kpiGrid.innerHTML = `
      <button type="button" class="kpi-card ${freshNotifs.length ? "is-alert" : ""}" data-kpi-jump="inbox">
        <span>Fresh Alerts</span>
        <strong>${freshNotifs.length}</strong>
        <small>${counts.searching} awaiting quote</small>
      </button>
      <button type="button" class="kpi-card" data-kpi-jump="follow_up">
        <span>Follow Up</span>
        <strong>${counts.follow_up}</strong>
        <small>Pending confirmation</small>
      </button>
      <button type="button" class="kpi-card" data-kpi-jump="assigned">
        <span>Booked &amp; Assigned</span>
        <strong>${counts.booked + counts.assigned}</strong>
        <small>${counts.assigned} assigned</small>
      </button>
      <button type="button" class="kpi-card" data-kpi-jump="fleet">
        <span>In Transit</span>
        <strong>${counts.in_transit}</strong>
        <small>${counts.reached} delivered</small>
      </button>
      <button type="button" class="kpi-card" data-kpi-jump="billing">
        <span>GST Invoices</span>
        <strong>${invCount}</strong>
        <small>${counts.lr} LRs issued</small>
      </button>`;
  }

  if (sectionTabs) {
    const sections = [
      ["dispatch", `Dispatch (${counts.all})`],
      ["inbox", `Fresh Alerts (${freshNotifs.length})`],
      ["fleet", `Live Tracking (${counts.fleet})`],
      ["lrs", `Lorry Receipts (${counts.lr})`],
      ["billing", `GST Billing (${invCount})`],
    ];
    sectionTabs.innerHTML = sections.map(([key, label]) => (
      `<button type="button" class="seg-tab ${adminSection === key ? "is-active" : ""}" data-admin-section="${key}" role="tab" aria-selected="${adminSection === key ? "true" : "false"}">${label}</button>`
    )).join("");
  }

  if (notifBox) {
    if (adminSection === "inbox") {
      if (freshNotifs.length) {
        notifBox.hidden = false;
        notifBox.innerHTML = `
          <div class="admin-notif-head">
            <h3>Fresh lead alerts (${freshNotifs.length})</h3>
          </div>`;
      } else {
        notifBox.hidden = true;
        notifBox.innerHTML = "";
      }
    } else if (freshNotifs.length) {
      notifBox.hidden = false;
      notifBox.innerHTML = `
        <div class="admin-fresh-banner">
          <div>
            <strong>${freshNotifs.length} fresh lead${freshNotifs.length > 1 ? "s" : ""} received</strong>
            <span>Review in Fresh Alerts or assign directly below.</span>
          </div>
          <button type="button" class="admin-action-btn is-call" data-admin-section="inbox">Open Fresh Alerts</button>
        </div>`;
    } else {
      notifBox.hidden = true;
      notifBox.innerHTML = "";
    }
  }

  if (filterBox) {
    filterBox.hidden = adminSection !== "dispatch";
    if (adminSection === "dispatch") {
      const tabs = [
        ["all", `All (${counts.all})`],
        ["searching", `Fresh (${counts.searching})`],
        ["follow_up", `Follow Up (${counts.follow_up})`],
        ["booked", `Booked (${counts.booked})`],
        ["assigned", `Driver Assigned (${counts.assigned})`],
        ["in_transit", `In Transit (${counts.in_transit})`],
        ["reached", `Delivered (${counts.reached})`],
        ["lr", `LR Issued (${counts.lr})`],
      ];
      filterBox.innerHTML = tabs.map(([key, label]) => (
        `<button type="button" class="admin-filter-btn ${adminFilter === key ? "is-active" : ""}" data-filter="${key}" role="tab" aria-selected="${adminFilter === key ? "true" : "false"}">${label}</button>`
      )).join("");
    }
  }

  const modeFilterEl = document.getElementById("admin-mode-filter");
  const searchEl = document.getElementById("admin-search");
  if (modeFilterEl) modeFilterEl.hidden = adminSection === "billing";
  if (searchEl) searchEl.hidden = adminSection === "billing";

  if (adminSection === "billing") {
    if (notifBox) { notifBox.hidden = true; notifBox.innerHTML = ""; }
    if (filterBox) filterBox.hidden = true;
    renderBillingSection(board);
    return;
  }
  if (adminSection === "fleet") {
    renderAdminFleetSection(mergedList, board);
    return;
  }
  if (adminSection === "lrs") {
    renderAdminLrsSection(mergedList, board);
    return;
  }

  if (adminSection === "inbox") {
    const visibleInbox = freshNotifs
      .filter(matchesAdminMode)
      .filter((t) => matchesSearch(t, adminSearch));
    if (!visibleInbox.length) {
      board.innerHTML = `<p class="empty-note">All caught up — no unread fresh lead alerts match this view right now.</p>`;
      return;
    }
    board.innerHTML = `<div class="admin-cards-grid">${visibleInbox.map((lead) => renderAdminCard(lead, { compact: true })).join("")}</div>`;
    return;
  }

  const visible = enriched
    .filter(({ trip, life }) => {
      if (adminFilter === "all") return true;
      if (adminFilter === "lr") return Boolean(trip.lr);
      return life.key === adminFilter;
    })
    .map((x) => x.trip)
    .filter(matchesAdminMode)
    .filter((t) => matchesSearch(t, adminSearch));

  if (!visible.length) {
    board.innerHTML = `<p class="empty-note">No leads match this filter or search query.</p>`;
    return;
  }

  board.innerHTML = `<div class="admin-cards-grid">${visible.map((lead) => renderAdminCard(lead)).join("")}</div>`;
}

document.getElementById("admin-search")?.addEventListener("input", (e) => {
  adminSearch = e.target.value || "";
  renderAdminView(true);
});

document.getElementById("admin-mode-filter")?.addEventListener("change", (e) => {
  adminModeFilter = e.target.value || "all";
  renderAdminView(true);
});

async function handleAdminAction(action, id) {
  const raw = findRawLeadById(id);
  if (!raw) return;
  const lead = mergeTripRecord(raw);

  if (action === "open-lr") {
    openLrGeneratorModal(lead);
    return;
  }
  if (action === "open-gst-bill") {
    openInvoiceFromLead(lead);
    return;
  }
  if (action === "view-lr") {
    if (lead.lr) openLrSheetModal(lead.lr);
    return;
  }
  if (action === "delete-ask") {
    confirmDeleteIds.add(id);
    renderAdminView(true);
    return;
  }
  if (action === "delete-cancel") {
    confirmDeleteIds.delete(id);
    renderAdminView(true);
    return;
  }
  if (action === "delete-confirm") {
    confirmDeleteIds.delete(id);
    liveNotifiedIds.delete(id);
    try {
      await deleteDoc(doc(db, "leads", id));
      if (lead.loadId) await deleteDoc(doc(db, "loads", lead.loadId)).catch(() => {});
    } catch (err) {
      if (err?.code === "permission-denied" || /permission/i.test(err?.message || "")) {
        await updateDoc(doc(db, "leads", id), {
          deleted: true,
          status: "deleted",
          deletedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        throw err;
      }
    }
    await fetch(`/api/assignments/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    await fetchServerState();
    renderAdminView(true);
    return;
  }
  if (action === "book") {
    liveNotifiedIds.delete(id);
    await updateDoc(doc(db, "leads", id), {
      booked: true,
      status: "booked",
      bookedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (lead.loadId) {
      await updateDoc(doc(db, "loads", lead.loadId), {
        booked: true,
        status: "booked",
        bookedAt: serverTimestamp(),
      }).catch(() => {});
    }
    renderAdminView(true);
    return;
  }
  if (action === "follow_up") {
    liveNotifiedIds.delete(id);
    await updateDoc(doc(db, "leads", id), {
      status: "follow_up",
      followUpAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    renderAdminView(true);
    return;
  }
  if (action === "mark-delivered") {
    const patch = {
      tripPhase: "reached",
      tripProgressPct: 100,
      remainingKm: 0,
      tripStatusLabel: `Delivered at ${lead.unloadingLocation || "destination"}`,
      driverTrackingEnabled: false,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, "leads", id), patch).catch(() => {});
    await fetch(`/api/tracking/${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tripPhase: "reached",
        tripProgressPct: 100,
        remainingKm: 0,
        tripStatusLabel: patch.tripStatusLabel,
        driverTrackingEnabled: false,
      }),
    }).catch(() => {});
    await fetchServerState();
    renderAdminView(true);
  }
}

function syncAdminProgressPreview(formEl, pct) {
  const barWrap = formEl?.closest(".admin-progress-module, .fleet-card");
  if (!barWrap) return;
  const readout = barWrap.querySelector(".telemetry-pct-readout");
  if (readout) readout.textContent = barWrap.classList.contains("fleet-card") ? `${pct}% completed` : `${pct}%`;
  const fill = barWrap.querySelector(".pf-hbar-fill");
  if (fill) {
    fill.style.width = `${pct}%`;
    fill.classList.toggle("is-done", pct >= 100);
  }
  const bar = barWrap.querySelector('[role="progressbar"]');
  if (bar) bar.setAttribute("aria-valuenow", String(pct));
}

document.getElementById("admin-panel")?.addEventListener("input", (e) => {
  const input = e.target;
  if (input.name === "progressSlider" || input.name === "progressPct") {
    const formEl = input.closest(".admin-progress-form");
    if (!formEl) return;
    const clamped = Math.max(0, Math.min(100, Math.round(Number(input.value || 0))));
    const slider = formEl.querySelector('input[name="progressSlider"]');
    const num = formEl.querySelector('input[name="progressPct"]');
    if (slider && input !== slider) slider.value = String(clamped);
    if (num && input !== num) num.value = String(clamped);
    syncAdminProgressPreview(formEl, clamped);
  }
});

document.getElementById("admin-panel")?.addEventListener("click", async (e) => {
  const presetBtn = e.target.closest("[data-pct-preset]");
  if (presetBtn) {
    const pct = Math.max(0, Math.min(100, Number(presetBtn.dataset.pctPreset || 0)));
    const formEl = presetBtn.closest(".admin-progress-form");
    if (formEl) {
      const slider = formEl.querySelector('input[name="progressSlider"]');
      const num = formEl.querySelector('input[name="progressPct"]');
      if (slider) slider.value = String(pct);
      if (num) num.value = String(pct);
      syncAdminProgressPreview(formEl, pct);
    }
    return;
  }
  const kpiBtn = e.target.closest("[data-kpi-jump]");
  if (kpiBtn) {
    const target = kpiBtn.dataset.kpiJump;
    if (target === "inbox" || target === "fleet" || target === "lrs" || target === "billing") {
      adminSection = target;
    } else if (target === "all" || target === "follow_up" || target === "assigned") {
      adminSection = "dispatch";
      adminFilter = target;
    }
    renderAdminView(true);
    return;
  }
  const secBtn = e.target.closest("[data-admin-section]");
  if (secBtn) {
    adminSection = secBtn.dataset.adminSection || "dispatch";
    renderAdminView(true);
    return;
  }
  const filterBtn = e.target.closest("[data-filter]");
  if (filterBtn) {
    adminFilter = filterBtn.dataset.filter || "all";
    renderAdminView(true);
    return;
  }
  const actionBtn = e.target.closest("[data-action]");
  if (!actionBtn) return;
  const action = actionBtn.dataset.action;
  const id = actionBtn.dataset.id;
  if (!action || !id) return;
  actionBtn.disabled = true;
  try {
    await handleAdminAction(action, id);
  } catch (err) {
    adminFeedbackMap.set(id, { text: err?.message || "Action failed.", type: "error" });
    renderAdminView(true);
  } finally {
    actionBtn.disabled = false;
  }
});

document.getElementById("admin-panel")?.addEventListener("submit", async (e) => {
  const progressForm = e.target.closest(".admin-progress-form");
  if (progressForm) {
    e.preventDefault();
    const id = progressForm.dataset.progressLead;
    const raw = findRawLeadById(id);
    if (!raw) return;
    const lead = mergeTripRecord(raw);
    const pctVal = Math.max(0, Math.min(100, Math.round(Number(progressForm.querySelector('input[name="progressPct"]')?.value || 0))));
    const reachedAddress = (progressForm.querySelector('input[name="reachedAddress"]')?.value || "").trim();
    const btn = progressForm.querySelector('button[type="submit"]');

    if (!reachedAddress) {
      adminFeedbackMap.set(id, { text: "Enter the vehicle's current reached point address.", type: "error" });
      renderAdminView(true);
      return;
    }

    const now = Date.now();
    const phase = pctVal >= 100 ? "reached" : (pctVal <= 15 && pctVal > 0 ? "pickup" : (pctVal > 0 ? "in_transit" : "assigned"));
    const statusLabel = milestoneLabelFromPct(pctVal, reachedAddress);
    const prevHistory = Array.isArray(lead.trackingHistory) ? lead.trackingHistory : [];
    const nextHistory = [
      ...prevHistory.filter((h) => !(h.address === reachedAddress && Number(h.pct) === pctVal)),
      { pct: pctVal, address: reachedAddress, updatedAtMs: now, by: "admin" },
    ].slice(-15);

    const totalKm = Number(lead.distanceKm);
    const remainingKm = pctVal >= 100
      ? 0
      : (Number.isFinite(totalKm) ? Math.max(0, Math.round(totalKm * (1 - pctVal / 100))) : null);

    const trackPayload = {
      driverAddress: reachedAddress,
      driverShortPlace: reachedAddress,
      tripProgressPct: pctVal,
      tripPhase: phase,
      tripStatusLabel: statusLabel,
      remainingKm,
      trackingSource: "admin",
      manualTrackingUpdatedAtMs: now,
      driverLocationUpdatedAtMs: now,
      trackingHistory: nextHistory,
    };

    if (btn) btn.disabled = true;
    try {
      let fsSaved = false;
      try {
        await updateDoc(doc(db, "leads", id), {
          ...trackPayload,
          updatedAt: serverTimestamp(),
        });
        fsSaved = true;
      } catch {
        fsSaved = false;
      }
      const trackRes = await fetch(`/api/tracking/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...trackPayload, source: "admin" }),
      });
      if (!fsSaved && !trackRes.ok) {
        throw new Error("Could not save tracking update.");
      }
      adminFeedbackMap.set(id, { text: `Updated ${pctVal}% · ${reachedAddress}`, type: "success" });
      await fetchServerState();
      renderAdminView(true);
    } catch (err) {
      adminFeedbackMap.set(id, { text: err?.message || "Could not update vehicle progress.", type: "error" });
      renderAdminView(true);
    } finally {
      if (btn) btn.disabled = false;
    }
    return;
  }

  const assignForm = e.target.closest(".admin-assign-form");
  if (assignForm) {
    e.preventDefault();
    const id = assignForm.dataset.assignLead;
    const raw = findRawLeadById(id);
    if (!raw) return;
    const lead = mergeTripRecord(raw);
    const contactInput = assignForm.querySelector('input[name="driverContact"]').value.trim();
    const vehicleNumber = assignForm.querySelector('input[name="vehicleNumber"]').value.trim().toUpperCase();
    const enteredName = assignForm.querySelector('input[name="driverName"]').value.trim();
    const enteredDl = (assignForm.querySelector('input[name="driverDlNumber"]')?.value || "").trim().toUpperCase();
    const quoteRaw = assignForm.querySelector('input[name="quoteAmount"]').value.trim();
    const btn = assignForm.querySelector('button[type="submit"]');

    const contactDigits = digits(contactInput);
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactInput.toLowerCase());
    const isPhone = /^\d{10}$/.test(contactDigits);

    if (!isEmail && !isPhone) {
      adminFeedbackMap.set(id, { text: "Enter a valid driver 10-digit mobile number or email ID.", type: "error" });
      renderAdminView(true);
      return;
    }
    if (vehicleNumber.length < 4) {
      adminFeedbackMap.set(id, { text: "Enter a valid vehicle number (e.g. KA01AB1234).", type: "error" });
      renderAdminView(true);
      return;
    }

    if (btn) btn.disabled = true;
    try {
      const assignedDriverEmail = isEmail
        ? contactInput.toLowerCase()
        : (digits(lead.assignedDriverPhone) === contactDigits ? cleanEmail(lead.assignedDriverEmail || "") : "");
      const assignedDriverPhone = isPhone
        ? contactDigits
        : (cleanEmail(lead.assignedDriverEmail) === contactInput.toLowerCase() ? digits(lead.assignedDriverPhone || "") : "");
      const assignedDriverName = enteredName || "Assigned Driver";
      const assignedDriverDlNumber = enteredDl || String(lead.assignedDriverDlNumber || "").toUpperCase();
      const assignedDriverUid = "";
      const quoteAmount = quoteRaw ? Number(quoteRaw) : null;

      const assignPayload = {
        booked: true,
        status: "booked",
        assignedDriverUid,
        assignedDriverName,
        assignedDriverPhone,
        assignedDriverEmail,
        assignedDriverDlNumber,
        assignedVehicleNumber: vehicleNumber,
        quoteAmount,
        assignedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      };

      await updateDoc(doc(db, "leads", id), assignPayload).catch(() => {});
      if (lead.loadId) {
        await updateDoc(doc(db, "loads", lead.loadId), {
          booked: true,
          status: "booked",
          assignedDriverUid,
          assignedDriverName,
          assignedDriverPhone,
          assignedDriverEmail,
          assignedDriverDlNumber,
          assignedVehicleNumber: vehicleNumber,
          quoteAmount,
          bookedAt: serverTimestamp(),
        }).catch(() => {});
      }

      const res = await fetch(`/api/assignments/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...assignPayload,
          loadId: lead.loadId || "",
          serviceMode: lead.serviceMode || "road",
          subService: lead.subService || "",
          trackingCode: lead.trackingCode || "",
          loadingLocation: lead.loadingLocation,
          unloadingLocation: lead.unloadingLocation,
          pickupAddress: lead.pickupAddress,
          dropAddress: lead.dropAddress,
          pickupLat: lead.pickupLat,
          pickupLng: lead.pickupLng,
          dropLat: lead.dropLat,
          dropLng: lead.dropLng,
          distanceKm: lead.distanceKm,
          travelTime: lead.travelTime,
          sizeFeet: lead.sizeFeet,
          bodyType: lead.bodyType,
          tonnage: lead.tonnage,
          vehicleName: lead.vehicleName,
          contactPhone: lead.contactPhone,
          customerName: lead.customerName,
          customerEmail: lead.customerEmail,
          posterUid: lead.posterUid,
          customerUid: lead.customerUid,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Assignment API error");
      }
      liveNotifiedIds.delete(id);
      adminFeedbackMap.set(id, {
        text: `Assigned ${assignedDriverName} · ${vehicleNumber}${assignedDriverDlNumber ? ` · DL ${assignedDriverDlNumber}` : ""}.`,
        type: "success",
      });
      await fetchServerState();
      renderAdminView(true);
    } catch (err) {
      adminFeedbackMap.set(id, { text: err?.message || "Could not assign driver.", type: "error" });
      renderAdminView(true);
    } finally {
      if (btn) btn.disabled = false;
    }
    return;
  }

  const noteForm = e.target.closest(".admin-note-form");
  if (!noteForm) return;
  e.preventDefault();
  const id = noteForm.dataset.leadId;
  const input = noteForm.querySelector('input[name="note"]');
  const submit = noteForm.querySelector('button[type="submit"]');
  const text = input?.value.trim() || "";
  if (!id || !text) return;
  if (submit) submit.disabled = true;
  try {
    await updateDoc(doc(db, "leads", id), {
      notes: arrayUnion({
        text,
        by: currentUser?.email || "admin",
        createdAtMs: Date.now(),
      }),
      adminNote: text,
      updatedAt: serverTimestamp(),
    });
    if (input) input.value = "";
  } catch (err) {
    adminFeedbackMap.set(id, { text: err?.message || "Could not save note.", type: "error" });
    renderAdminView(true);
  } finally {
    if (submit) submit.disabled = false;
  }
});

// ================= CUSTOMER PORTAL =================
function listenMyLeads() {
  stopMyLeads();
  const list = document.getElementById("my-leads");
  myLeadsUnsub = onSnapshot(collection(db, "leads"), (snap) => {
    myRawLeads = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderCustomerView(false);
  }, () => {
    if (list) list.innerHTML = `<p class="empty-note">Could not load your trips.</p>`;
  });
}

function myCustomerTrips() {
  const uid = currentUser?.uid || profile?.uid;
  const phone = digits(profile?.phone);
  const email = cleanEmail(currentUser?.email || profile?.email);

  const byId = new Map();
  combinedRawLeads(myRawLeads).forEach((l) => {
    const merged = mergeTripRecord(l);
    if (leadStatus(merged) !== "deleted") byId.set(merged.id, merged);
  });
  Object.values(serverState.assignments || {}).forEach((a) => {
    if (!byId.has(a.leadId)) {
      byId.set(a.leadId, mergeTripRecord({ id: a.leadId, ...a }));
    }
  });

  return Array.from(byId.values())
    .filter((lead) => {
      if (leadStatus(lead) === "deleted") return false;
      if (uid && (lead.posterUid === uid || lead.customerUid === uid)) return true;
      if (phone && digits(lead.contactPhone) === phone) return true;
      if (email && cleanEmail(lead.customerEmail) === email) return true;
      return false;
    })
    .sort((a, b) => postedMs(b) - postedMs(a));
}

function destroyCustomerMaps() {
  customerLeafletMaps.forEach((entry) => {
    try { entry.map.remove(); } catch { /* ignore */ }
  });
  customerLeafletMaps.clear();
}

function syncCustomerTripMaps(trips) {
  if (typeof window.L === "undefined") return;
  const activeIds = new Set();

  trips.forEach((trip) => {
    const el = document.getElementById(`cust-map-${trip.id}`);
    if (!el) return;
    const pLat = Number(trip.pickupLat);
    const pLng = Number(trip.pickupLng);
    const dLat = Number(trip.dropLat);
    const dLng = Number(trip.dropLng);
    const drvLat = Number(trip.driverLat);
    const drvLng = Number(trip.driverLng);

    const pts = [];
    if (Number.isFinite(pLat) && Number.isFinite(pLng)) pts.push([pLat, pLng]);
    if (Number.isFinite(drvLat) && Number.isFinite(drvLng)) pts.push([drvLat, drvLng]);
    if (Number.isFinite(dLat) && Number.isFinite(dLng)) pts.push([dLat, dLng]);
    if (!pts.length) return;

    activeIds.add(trip.id);
    let entry = customerLeafletMaps.get(trip.id);
    if (!entry || entry.container !== el) {
      if (entry) { try { entry.map.remove(); } catch { /* ignore */ } }
      const map = window.L.map(el, { zoomControl: true, attributionControl: false });
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18 }).addTo(map);
      const layer = window.L.layerGroup().addTo(map);
      entry = { map, layer, container: el };
      customerLeafletMaps.set(trip.id, entry);
    }

    entry.layer.clearLayers();
    if (Number.isFinite(pLat) && Number.isFinite(pLng)) {
      window.L.circleMarker([pLat, pLng], {
        radius: 7, color: "#15803d", fillColor: "#22c55e", fillOpacity: 1, weight: 2,
      }).bindTooltip(`Pickup: ${trip.loadingLocation}`).addTo(entry.layer);
    }
    if (Number.isFinite(dLat) && Number.isFinite(dLng)) {
      window.L.circleMarker([dLat, dLng], {
        radius: 7, color: "#b91c1c", fillColor: "#ef4444", fillOpacity: 1, weight: 2,
      }).bindTooltip(`Drop: ${trip.unloadingLocation}`).addTo(entry.layer);
    }
    if (Number.isFinite(pLat) && Number.isFinite(pLng) && Number.isFinite(dLat) && Number.isFinite(dLng)) {
      window.L.polyline([[pLat, pLng], [dLat, dLng]], {
        color: "#0284c7", weight: 3, dashArray: "6 6", opacity: 0.75,
      }).addTo(entry.layer);
    }
    if (Number.isFinite(drvLat) && Number.isFinite(drvLng)) {
      window.L.circleMarker([drvLat, drvLng], {
        radius: 8, color: "#0b1f3a", fillColor: "#0284c7", fillOpacity: 1, weight: 2.5,
      }).bindTooltip(trip.driverShortPlace || "Current vehicle location").addTo(entry.layer);
    }

    if (pts.length >= 2) entry.map.fitBounds(pts, { padding: [26, 26], maxZoom: 13 });
    else entry.map.setView(pts[0], 12);
    setTimeout(() => entry.map.invalidateSize(), 60);
  });

  Array.from(customerLeafletMaps.keys()).forEach((id) => {
    if (!activeIds.has(id)) {
      try { customerLeafletMaps.get(id).map.remove(); } catch { /* ignore */ }
      customerLeafletMaps.delete(id);
    }
  });
}

function renderVerticalSteps(trip, journey) {
  const hasDriver = Boolean(trip.assignedVehicleNumber || trip.assignedDriverPhone || trip.assignedDriverEmail || trip.assignedDriverDlNumber);
  const inTransit = journey.pct >= 12 || journey.phase === "pickup" || journey.phase === "in_transit";
  const reached = journey.phase === "reached" || journey.pct >= 100;
  const pct = Math.max(0, Math.min(100, Number(journey.pct || 0)));

  const steps = [
    ["Posted", true, false],
    ["Booked", Boolean(trip.booked || hasDriver), false],
    ["Assigned", hasDriver, false],
    ["In Transit", inTransit || reached, false],
    ["Reached", reached, true],
  ];

  return `
    <div class="cust-vsteps-wrap">
      <div class="cust-vrail" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Trip completion ${pct}%">
        <div class="cust-vrail-fill ${reached ? "is-done" : ""}" style="height:${pct}%"></div>
      </div>
      <ol class="cust-vsteps" aria-label="Shipment milestones">
        ${steps.map(([label, done, isFinal]) => `
          <li class="${done ? "is-done" : ""} ${done && isFinal ? "is-reached-done" : ""}">
            <span class="cust-vsteps-left">
              <span class="vdot" aria-hidden="true"></span>
              <span>${escapeHtml(label)}</span>
            </span>
          </li>`).join("")}
      </ol>
    </div>`;
}

function renderCustomerView(force = false) {
  if (activeRole() !== "customer") return;
  const statsBox = document.getElementById("customer-stats");
  const tabsBox = document.getElementById("customer-trip-tabs");
  const list = document.getElementById("my-leads");
  if (!list) return;

  const trips = myCustomerTrips();
  const acceptedTrips = trips.filter((t) => t.booked || t.assignedVehicleNumber || t.acceptedBid);
  const pendingTrips = trips.filter((t) => !t.booked && !t.assignedVehicleNumber && !t.acceptedBid);
  const trackedTrips = acceptedTrips.filter((t) => t.driverLat != null || t.driverAddress || Number(t.tripProgressPct || 0) > 0);
  const lrTrips = trips.filter((t) => Boolean(t.lr));

  const sig = JSON.stringify([
    customerFilter,
    customerSearch,
    trips.map((t) => [
      t.id, t.booked, t.status, t.assignedVehicleNumber, t.assignedDriverName,
      t.assignedDriverPhone, t.assignedDriverDlNumber, t.driverAddress,
      t.driverLocationUpdatedAtMs, t.manualTrackingUpdatedAtMs,
      t.tripPhase, t.tripProgressPct, (t.trackingHistory || []).length, t.lr?.sentAtMs || 0,
    ]),
  ]);
  if (!force && sig === lastCustomerSig) return;
  lastCustomerSig = sig;

  if (statsBox) {
    statsBox.innerHTML = `
      <button type="button" class="kpi-card" data-customer-filter="all"><span>Total Shipments</span><strong class="tabular-mono">${trips.length}</strong><small>All submitted requests</small></button>
      <button type="button" class="kpi-card" data-customer-filter="accepted"><span>Active &amp; Assigned</span><strong class="tabular-mono">${acceptedTrips.length}</strong><small>${trackedTrips.length} with live updates</small></button>
      <button type="button" class="kpi-card" data-customer-filter="searching"><span>Pending Quote</span><strong class="tabular-mono">${pendingTrips.length}</strong><small>Dispatch reviewing</small></button>
      <button type="button" class="kpi-card" data-customer-filter="lr"><span>Lorry Receipts</span><strong class="tabular-mono">${lrTrips.length}</strong><small>Ready to print</small></button>`;
  }

  if (tabsBox) {
    const tabs = [
      ["all", `All shipments (${trips.length})`],
      ["accepted", `Driver & tracking (${acceptedTrips.length})`],
      ["searching", `Pending quote (${pendingTrips.length})`],
      ["lr", `LRs ready (${lrTrips.length})`],
    ];
    tabsBox.innerHTML = tabs.map(([key, label]) => (
      `<button type="button" class="seg-tab ${customerFilter === key ? "is-active" : ""}" data-customer-filter="${key}" role="tab" aria-selected="${customerFilter === key ? "true" : "false"}">${label}</button>`
    )).join("");
  }

  const baseVisible = customerFilter === "accepted"
    ? acceptedTrips
    : customerFilter === "searching"
      ? pendingTrips
      : customerFilter === "lr"
        ? lrTrips
        : trips;
  const visible = baseVisible.filter((t) => matchesSearch(t, customerSearch));

  if (!visible.length) {
    destroyCustomerMaps();
    list.innerHTML = `<div class="empty-note">No shipments match this view yet. Request a free quote to track assigned drivers, live progress, reached addresses, and Lorry Receipts here.<div><a href="/#quote" class="pf-btn-primary">Get a Free Quote</a></div></div>`;
    return;
  }

  list.innerHTML = visible.map((trip) => {
    const journey = computeJourneyProgress(trip);
    const stage = getTripLifecycle(trip, journey);
    const hasDriver = Boolean(trip.assignedVehicleNumber || trip.assignedDriverPhone || trip.assignedDriverEmail || trip.assignedDriverDlNumber);
    const driverTel = phoneLink(trip.assignedDriverPhone);
    const driverWa = whatsappDirectLink(
      trip.assignedDriverPhone,
      `Hello! Checking on my trip ${trip.loadingLocation} to ${trip.unloadingLocation} (Vehicle ${trip.assignedVehicleNumber || ""}).`
    );
    const fullPickup = trip.pickupAddress && trip.pickupAddress !== trip.loadingLocation ? trip.pickupAddress : "";
    const fullDrop = trip.dropAddress && trip.dropAddress !== trip.unloadingLocation ? trip.dropAddress : "";
    const hasMapPoints = (Number.isFinite(Number(trip.pickupLat)) && Number.isFinite(Number(trip.pickupLng)))
      || (Number.isFinite(Number(trip.driverLat)) && Number.isFinite(Number(trip.driverLng)));
    const checkpoints = Array.isArray(trip.trackingHistory) ? trip.trackingHistory.slice(-4).reverse() : [];
    const ms = postedMs(trip);
    const rel = formatRelative(ms);

    const modeLabel = formatServiceModeLabel(trip);
    const custRef = trip.trackingCode ? `REF ${trip.trackingCode}` : `ID ${trip.loadId || trip.id}`;
    const custSpecsHtml = modeLabel
      ? `
          <div class="filled-field-box"><dt>Service Mode</dt><dd>${escapeHtml(modeLabel)}</dd></div>
          <div class="filled-field-box"><dt>Cargo / Specs</dt><dd>${escapeHtml(trip.cargoSummary || "—")}</dd></div>
          <div class="filled-field-box"><dt>Commodity</dt><dd>${escapeHtml(trip.commodity || "—")}</dd></div>
          <div class="filled-field-box"><dt>Distance</dt><dd class="tabular-mono">${escapeHtml(kmText(trip))}</dd></div>
          <div class="filled-field-box"><dt>Est. Time</dt><dd>${escapeHtml(trip.travelTime || "—")}</dd></div>
          <div class="filled-field-box"><dt>Pickup Date</dt><dd>${escapeHtml(trip.pickupDate || "Flexible")}</dd></div>`
      : `
          <div class="filled-field-box"><dt>Truck Size</dt><dd class="tabular-mono">${escapeHtml(sizeText(trip))}</dd></div>
          <div class="filled-field-box"><dt>Body Type</dt><dd>${escapeHtml(bodyText(trip))}</dd></div>
          <div class="filled-field-box"><dt>Weight</dt><dd class="tabular-mono">${escapeHtml(trip.tonnage != null && trip.tonnage !== "" ? `${trip.tonnage} T` : "—")}</dd></div>
          <div class="filled-field-box"><dt>Distance</dt><dd class="tabular-mono">${escapeHtml(kmText(trip))}</dd></div>
          <div class="filled-field-box"><dt>Est. Time</dt><dd>${escapeHtml(trip.travelTime || "—")}</dd></div>
          <div class="filled-field-box"><dt>Truck Model</dt><dd>${escapeHtml(trip.vehicleName || "Standard")}</dd></div>`;

    return `
      <article class="cust-trip-card ${trip.booked || hasDriver ? "is-accepted" : ""} is-${escapeHtml(stage.key)}" data-trip-id="${escapeHtml(trip.id)}">
        <header class="cust-trip-head">
          <div class="cust-head-meta">
            <span class="status-tag ${escapeHtml(stage.badgeClass)}">${escapeHtml(stage.label)}</span>
            ${modeLabel ? `<span class="meta-sep" aria-hidden="true">·</span><span class="status-tag">${escapeHtml(modeLabel)}</span>` : ""}
            ${trip.lr ? `<span class="meta-sep" aria-hidden="true">·</span><span class="status-tag is-lr-issued">LR #${escapeHtml(trip.lr.lrNo)}</span>` : ""}
            <span class="meta-sep" aria-hidden="true">·</span>
            <span class="admin-lead-time">${escapeHtml(formatStamp(trip.createdAt || trip.createdAtMs))}${rel ? ` (${escapeHtml(rel)})` : ""}</span>
          </div>
          <div class="cust-head-right">
            ${trip.quoteAmount != null ? `<span class="cust-quote-chip tabular-mono">Freight ₹${Number(trip.quoteAmount).toLocaleString("en-IN")}</span>` : ""}
            <span class="admin-lead-id tabular-mono">${escapeHtml(custRef)}</span>
          </div>
        </header>

        <div class="cust-route-block">
          <h3 class="cust-trip-route">${escapeHtml(trip.loadingLocation || "—")} <span>→</span> ${escapeHtml(trip.unloadingLocation || "—")}</h3>
          ${(fullPickup || fullDrop) ? `<p class="admin-lead-addrs">${escapeHtml(fullPickup || trip.loadingLocation || "—")} → ${escapeHtml(fullDrop || trip.unloadingLocation || "—")}</p>` : ""}
        </div>

        <div class="cust-card-layout">
          <div class="cust-card-main">
            <dl class="cust-trip-specs filled-box-grid">${custSpecsHtml}
            </dl>

            <div class="cust-driver-telemetry">
              <div class="cust-driver-telemetry-head">
                <span class="cust-sub-kicker">Assigned Driver, Vehicle &amp; DL Details</span>
                <div class="cust-driver-actions">
                  ${driverTel ? `<a class="admin-action-btn is-call" href="${escapeHtml(driverTel)}">Call driver</a>` : ""}
                  ${driverWa ? `<a class="admin-action-btn is-wa" href="${escapeHtml(driverWa)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ""}
                </div>
              </div>
              <dl class="cust-driver-grid filled-box-grid">
                <div class="filled-field-box">
                  <dt>Driver Name</dt>
                  <dd>${escapeHtml(trip.assignedDriverName || (trip.booked ? "Assigning shortly" : "Awaiting dispatch"))}</dd>
                </div>
                <div class="filled-field-box">
                  <dt>Driver Number</dt>
                  <dd class="tabular-mono">${driverTel ? `<a href="${escapeHtml(driverTel)}">${escapeHtml(trip.assignedDriverPhone)}</a>` : (hasDriver ? "Not provided" : "Awaiting dispatch")}</dd>
                </div>
                <div class="filled-field-box">
                  <dt>Vehicle Number</dt>
                  <dd class="tabular-mono vehicle-code">${escapeHtml(trip.assignedVehicleNumber || "Pending")}</dd>
                </div>
                <div class="filled-field-box">
                  <dt>Driver DL Number</dt>
                  <dd class="tabular-mono dl-code">${escapeHtml(trip.assignedDriverDlNumber || "Pending")}</dd>
                </div>
              </dl>
            </div>
          </div>

          <section class="cust-tracking-box" aria-label="Vehicle tracking status">
            <div class="cust-vtrack-head">
              <span>Tracking Status</span>
              <strong class="tabular-mono ${journey.pct >= 100 || journey.phase === "reached" ? "is-done" : ""}">${journey.pct}%</strong>
            </div>
            <p class="cust-vtrack-status">${escapeHtml(journey.statusLabel)}</p>

            ${renderVerticalSteps(trip, journey)}

            <div class="cust-live-location filled-field-box">
              ${trip.driverAddress || trip.driverLat != null ? `
                <p class="cust-mappls-addr">
                  <strong>Reached Point:</strong> ${escapeHtml(trip.driverAddress || `${trip.driverLat}, ${trip.driverLng}`)}
                </p>
                <p class="cust-mappls-time tabular-mono">
                  ${trip.driverLocationUpdatedAtMs ? `Updated ${escapeHtml(formatRelative(trip.driverLocationUpdatedAtMs))}` : "Synced"}
                  ${journey.remainingKm != null && journey.phase !== "reached" ? ` · ~${journey.remainingKm} km left` : ""}
                </p>
              ` : `<p class="cust-mappls-wait">Current reached point address will appear here once dispatch updates vehicle movement.</p>`}
              ${checkpoints.length ? `
                <details class="cust-drawer">
                  <summary>Checkpoints (${checkpoints.length})</summary>
                  <ul class="checkpoint-mini-log">
                    ${checkpoints.map((cp) => `
                      <li>
                        <span class="tabular-mono">${escapeHtml(String(cp.pct))}%</span>
                        <span>${escapeHtml(cp.address || "Checkpoint updated")}</span>
                        <time>${escapeHtml(formatRelative(cp.updatedAtMs) || formatStamp(cp.updatedAtMs))}</time>
                      </li>`).join("")}
                  </ul>
                </details>` : ""}
            </div>

            ${hasMapPoints ? `
              <details class="cust-drawer cust-map-drawer" data-map-lead="${escapeHtml(trip.id)}">
                <summary>View route map</summary>
                <div id="cust-map-${escapeHtml(trip.id)}" class="cust-mini-map" aria-label="Live trip map"></div>
              </details>` : ""}
          </section>
        </div>

        ${trip.lr ? `
          <div class="cust-lr-box">
            <div>
              <span class="cust-sub-kicker">Official Lorry Receipt Issued</span>
              <strong>LR No: <span class="tabular-mono">${escapeHtml(trip.lr.lrNo)}</span></strong>
              <span>Date: ${escapeHtml(trip.lr.lrDate || "—")} · ${escapeHtml(trip.lr.paymentStatus || "To Be Billed")} · Vehicle <span class="tabular-mono">${escapeHtml(trip.lr.vehicleNo || trip.assignedVehicleNumber || "—")}</span></span>
            </div>
            <button type="button" class="admin-action-btn is-book" data-view-customer-lr="${escapeHtml(trip.id)}">View / Print LR</button>
          </div>` : ""}
      </article>`;
  }).join("");

  requestAnimationFrame(() => syncCustomerTripMaps(visible));
}

document.getElementById("customer-search")?.addEventListener("input", (e) => {
  customerSearch = e.target.value || "";
  renderCustomerView(true);
});

document.getElementById("user-dashboard")?.addEventListener("toggle", (e) => {
  const drawer = e.target;
  if (!drawer?.classList?.contains("cust-map-drawer") || !drawer.open) return;
  const id = drawer.dataset.mapLead;
  const entry = id ? customerLeafletMaps.get(id) : null;
  if (entry?.map) {
    setTimeout(() => {
      entry.map.invalidateSize();
      const pts = [];
      entry.layer.eachLayer((l) => {
        if (l.getLatLng) pts.push(l.getLatLng());
      });
      if (pts.length >= 2) entry.map.fitBounds(pts, { padding: [24, 24], maxZoom: 13 });
    }, 60);
  }
}, true);

document.getElementById("user-dashboard")?.addEventListener("click", (e) => {
  const tabBtn = e.target.closest("[data-customer-filter]");
  if (tabBtn) {
    customerFilter = tabBtn.dataset.customerFilter || "all";
    renderCustomerView(true);
    return;
  }
  const lrBtn = e.target.closest("[data-view-customer-lr]");
  if (lrBtn) {
    const id = lrBtn.dataset.viewCustomerLr;
    const trip = myCustomerTrips().find((t) => t.id === id);
    if (trip?.lr) openLrSheetModal(trip.lr);
  }
});

// ================= LR GENERATOR & OFFICIAL NIVINNYA FORMAT =================
function addLrItemRow(item = {}) {
  const tbody = document.getElementById("lr-items-body");
  if (!tbody) return;
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input type="text" data-col="hsnCode" value="${escapeHtml(item.hsnCode || item.packagingType || "996511")}" placeholder="e.g. 392069" class="tabular-mono" /></td>
    <td><input type="text" data-col="description" value="${escapeHtml(item.description || "")}" placeholder="Product / material description" /></td>
    <td><input type="text" data-col="articles" value="${escapeHtml(item.articles || "")}" placeholder="e.g. 28" class="tabular-mono" /></td>
    <td><input type="text" data-col="weight" value="${escapeHtml(item.weight || "")}" placeholder="e.g. 9 T" /></td>
    <td><input type="text" data-col="freightAmount" value="${escapeHtml(item.freightAmount || item.freightRate || "")}" placeholder="e.g. 184660" class="tabular-mono" /></td>
    <td><button type="button" class="lr-remove-row" aria-label="Remove row">×</button></td>`;
  tbody.appendChild(tr);
}

document.getElementById("lr-add-row")?.addEventListener("click", () => addLrItemRow());
document.getElementById("lr-items-body")?.addEventListener("click", (e) => {
  const rm = e.target.closest(".lr-remove-row");
  if (rm) rm.closest("tr")?.remove();
});

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.hidden = false;
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.hidden = true;
}

document.addEventListener("click", (e) => {
  const closer = e.target.closest("[data-close-modal]");
  if (closer) closeModal(closer.dataset.closeModal);
});

function openLrGeneratorModal(lead) {
  const existing = lead.lr || null;
  const today = new Date().toISOString().slice(0, 10);
  const shortCode = String(lead.loadId || lead.id || "001").slice(-4).toUpperCase();

  document.getElementById("lr-lead-id").value = lead.id;
  document.getElementById("lr-load-id").value = lead.loadId || "";
  document.getElementById("lr-date").value = existing?.lrDate || today;
  document.getElementById("lr-no").value = existing?.lrNo || `NVL-${today.slice(0, 4)}-${shortCode}`;
  document.getElementById("lr-vehicle-no").value = existing?.vehicleNo || lead.assignedVehicleNumber || "";
  document.getElementById("lr-copy-code").value = existing?.copyCode || "A";
  document.getElementById("lr-page-label").value = existing?.pageLabel || "1 of 1";
  document.getElementById("lr-mode").value = existing?.transportMode || "By Road";
  document.getElementById("lr-from").value = existing?.from || lead.loadingLocation || "";
  document.getElementById("lr-to").value = existing?.to || lead.unloadingLocation || "";
  document.getElementById("lr-delivery-type").value = existing?.deliveryType || "Door Delivery";
  document.getElementById("lr-payment-status").value = existing?.paymentStatus || "To Be Billed";
  document.getElementById("lr-to-pay").value = existing?.toPay || (existing?.paymentStatus === "To Pay" ? "Yes" : "No");
  document.getElementById("lr-otp-note").value = existing?.otpNote ?? "Ask OTP from the party";

  document.getElementById("lr-consignor-name").value = existing?.consignor?.name || lead.companyName || lead.customerName || "";
  document.getElementById("lr-consignor-gst").value = existing?.consignor?.gstNo || "";
  document.getElementById("lr-consignor-address").value = existing?.consignor?.address || lead.pickupAddress || lead.loadingLocation || "";
  document.getElementById("lr-consignor-phone").value = existing?.consignor?.phoneNo || lead.contactPhone || "";

  document.getElementById("lr-eway").value = existing?.consignor?.eWayBillNo || existing?.eWayBillNo || "";
  document.getElementById("lr-eway-date").value = existing?.eWayBillDate || "";
  document.getElementById("lr-eway-expiry").value = existing?.eWayBillExpiry || "";
  document.getElementById("lr-invoice").value = existing?.consignor?.invoiceNo || existing?.invoiceNo || "";
  document.getElementById("lr-invoice-date").value = existing?.invoiceDate || existing?.lrDate || today;
  document.getElementById("lr-invoice-amount").value = existing?.invoiceAmount || (lead.quoteAmount != null ? String(lead.quoteAmount) : "");
  document.getElementById("lr-delivery-at").value = existing?.deliveryAt || existing?.consignee?.address || lead.dropAddress || lead.unloadingLocation || "";

  document.getElementById("lr-consignee-name").value = existing?.consignee?.name || "";
  document.getElementById("lr-consignee-gst").value = existing?.consignee?.gstNo || "";
  document.getElementById("lr-consignee-phone").value = existing?.consignee?.phoneNo || "";
  document.getElementById("lr-consignee-address").value = existing?.consignee?.address || lead.dropAddress || lead.unloadingLocation || "";

  const tbody = document.getElementById("lr-items-body");
  tbody.innerHTML = "";
  const items = existing?.items?.length ? existing.items : [{
    hsnCode: getSellerSettings()?.defaultHsnSac || "996511",
    description: `Commercial goods (${sizeText(lead)} ${bodyText(lead)})`,
    articles: "",
    weight: lead.tonnage != null && lead.tonnage !== "" ? `${lead.tonnage} T` : "",
    freightAmount: lead.quoteAmount != null ? String(lead.quoteAmount) : "",
  }];
  items.forEach(addLrItemRow);

  document.getElementById("lr-total-articles").value = existing?.totals?.articles || "";
  document.getElementById("lr-total-weight").value = existing?.totals?.weight || (lead.tonnage != null ? `${lead.tonnage} T` : "");
  document.getElementById("lr-total-freight").value = existing?.totals?.freight || (lead.quoteAmount != null ? `₹${lead.quoteAmount}` : "");
  document.getElementById("lr-freight-billed").value = existing?.freightToBeBilled || "Freight To Be Billed";

  const insuredYes = document.querySelector('input[name="lr-insured"][value="yes"]');
  const insuredNo = document.querySelector('input[name="lr-insured"][value="no"]');
  if (existing?.insured) {
    if (insuredYes) insuredYes.checked = true;
  } else if (insuredNo) {
    insuredNo.checked = true;
  }
  document.getElementById("lr-ins-company").value = existing?.insuranceCompany || "";
  document.getElementById("lr-ins-amount").value = existing?.insuranceAmount || "";
  document.getElementById("lr-ins-policy").value = existing?.insurancePolicyNo || "";

  const sLogo = getSellerSettings()?.logoUrl || "";
  const hasSavedLogo = existing?.sellerSnapshot && Object.prototype.hasOwnProperty.call(existing.sellerSnapshot, "logoUrl");
  setLrModalLogo(hasSavedLogo ? existing.sellerSnapshot.logoUrl : sLogo);
  const saveDefChk = document.getElementById("lr-logo-save-default");
  if (saveDefChk) saveDefChk.checked = false;

  const msg = document.getElementById("lr-form-msg");
  if (msg) msg.hidden = true;
  openModal("lr-modal");
}

function setLrModalLogo(rawUrl) {
  const clean = sanitizeLogoInput(rawUrl);
  const hidden = document.getElementById("lr-logo-url");
  const urlInput = document.getElementById("lr-logo-url-input");
  const preview = document.getElementById("lr-logo-preview");
  if (hidden) hidden.value = clean;
  if (urlInput && /^https?:\/\//i.test(clean)) urlInput.value = clean;
  else if (urlInput && !rawUrl) urlInput.value = "";
  const safe = safeImgSrc(clean || "");
  if (preview) {
    preview.innerHTML = safe
      ? `<img src="${escapeHtml(safe)}" alt="LR logo preview" />`
      : `<span>No logo</span>`;
  }
}

(() => {
  const fileEl = document.getElementById("lr-logo-file");
  const urlEl = document.getElementById("lr-logo-url-input");
  document.getElementById("lr-logo-pick")?.addEventListener("click", () => fileEl?.click());
  document.getElementById("lr-logo-reset")?.addEventListener("click", () => {
    setLrModalLogo(getSellerSettings()?.logoUrl || "/assets/logo-128.png");
  });
  document.getElementById("lr-logo-clear")?.addEventListener("click", () => {
    setLrModalLogo("");
  });
  urlEl?.addEventListener("input", () => {
    const raw = urlEl.value.trim();
    if (!raw) return;
    const clean = sanitizeLogoInput(raw);
    if (clean) setLrModalLogo(clean);
  });
  fileEl?.addEventListener("change", async () => {
    const file = fileEl.files?.[0];
    fileEl.value = "";
    if (!file) return;
    const msg = document.getElementById("lr-form-msg");
    try {
      const dataUrl = await resizeLogoFileToDataUrl(file, 320, 140);
      if (urlEl) urlEl.value = "";
      setLrModalLogo(dataUrl);
      if (msg) msg.hidden = true;
    } catch (err) {
      if (msg) {
        msg.hidden = false;
        msg.className = "form-message error";
        msg.textContent = err?.message || "Could not process logo image.";
      }
    }
  });
})();

document.getElementById("lr-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const leadId = document.getElementById("lr-lead-id").value;
  const loadId = document.getElementById("lr-load-id").value;
  const msg = document.getElementById("lr-form-msg");
  const btn = document.getElementById("lr-save-btn");

  const items = Array.from(document.querySelectorAll("#lr-items-body tr")).map((tr, idx) => ({
    srNo: String(idx + 1),
    hsnCode: tr.querySelector('[data-col="hsnCode"]')?.value.trim() || "",
    description: tr.querySelector('[data-col="description"]')?.value.trim() || "",
    packagingType: "",
    articles: tr.querySelector('[data-col="articles"]')?.value.trim() || "",
    weight: tr.querySelector('[data-col="weight"]')?.value.trim() || "",
    freightRate: "",
    freightAmount: tr.querySelector('[data-col="freightAmount"]')?.value.trim() || "",
  }));

  const s = getSellerSettings();
  const chosenLogo = sanitizeLogoInput(document.getElementById("lr-logo-url")?.value || "");
  const saveLogoDefault = Boolean(document.getElementById("lr-logo-save-default")?.checked);
  const sellerSnapshot = {
    companyName: s?.companyName || "Nivinnya Transport and Logistics",
    logoUrl: chosenLogo,
    address: s ? [s.address, s.city, s.state, s.pincode].filter(Boolean).join(", ") : "",
    cin: s?.cin || "",
    pan: s?.pan || "GJUPD9836C",
    gstin: s?.gstin || "29GJUPD9836C1ZL",
    udyam: s?.udyam || "UDYAM-KR-02-0125116",
    phone: s?.phone || "9113265599, 6363655596",
    email: s?.email || "",
  };

  const consigneeAddr = document.getElementById("lr-consignee-address").value.trim();
  const lr = {
    leadId,
    loadId,
    lrDate: document.getElementById("lr-date").value,
    lrNo: document.getElementById("lr-no").value.trim(),
    vehicleNo: document.getElementById("lr-vehicle-no").value.trim().toUpperCase(),
    copyCode: (document.getElementById("lr-copy-code").value.trim() || "A").toUpperCase(),
    pageLabel: document.getElementById("lr-page-label").value.trim() || "1 of 1",
    otpNote: document.getElementById("lr-otp-note").value.trim(),
    transportMode: document.getElementById("lr-mode").value.trim() || "By Road",
    from: document.getElementById("lr-from").value.trim(),
    to: document.getElementById("lr-to").value.trim(),
    deliveryType: document.getElementById("lr-delivery-type").value,
    paymentStatus: document.getElementById("lr-payment-status").value,
    toPay: document.getElementById("lr-to-pay").value || "No",
    eWayBillNo: document.getElementById("lr-eway").value.trim(),
    eWayBillDate: document.getElementById("lr-eway-date").value,
    eWayBillExpiry: document.getElementById("lr-eway-expiry").value,
    invoiceNo: document.getElementById("lr-invoice").value.trim(),
    invoiceDate: document.getElementById("lr-invoice-date").value,
    invoiceAmount: document.getElementById("lr-invoice-amount").value.trim(),
    deliveryAt: document.getElementById("lr-delivery-at").value.trim() || consigneeAddr,
    freightToBeBilled: document.getElementById("lr-freight-billed").value.trim() || "Freight To Be Billed",
    sellerSnapshot,
    consignor: {
      name: document.getElementById("lr-consignor-name").value.trim(),
      gstNo: document.getElementById("lr-consignor-gst").value.trim().toUpperCase(),
      address: document.getElementById("lr-consignor-address").value.trim(),
      eWayBillNo: document.getElementById("lr-eway").value.trim(),
      invoiceNo: document.getElementById("lr-invoice").value.trim(),
      phoneNo: document.getElementById("lr-consignor-phone").value.trim(),
    },
    consignee: {
      name: document.getElementById("lr-consignee-name").value.trim(),
      gstNo: document.getElementById("lr-consignee-gst").value.trim().toUpperCase(),
      phoneNo: document.getElementById("lr-consignee-phone").value.trim(),
      address: consigneeAddr,
    },
    items,
    totals: {
      articles: document.getElementById("lr-total-articles").value.trim(),
      weight: document.getElementById("lr-total-weight").value.trim(),
      freight: document.getElementById("lr-total-freight").value.trim(),
    },
    insured: document.querySelector('input[name="lr-insured"]:checked')?.value === "yes",
    insuranceCompany: document.getElementById("lr-ins-company").value.trim(),
    insuranceAmount: document.getElementById("lr-ins-amount").value.trim(),
    insurancePolicyNo: document.getElementById("lr-ins-policy").value.trim(),
    sentToCustomer: true,
    sentAtMs: Date.now(),
  };

  if (btn) btn.disabled = true;
  try {
    const raw = findRawLeadById(leadId) || {};
    await updateDoc(doc(db, "leads", leadId), {
      lr,
      lrNo: lr.lrNo,
      lrSentToCustomer: true,
      lrSentAtMs: lr.sentAtMs,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    await setDoc(doc(db, "lrs", leadId), {
      ...lr,
      customerUid: raw.customerUid || raw.posterUid || "",
      posterUid: raw.posterUid || raw.customerUid || "",
      assignedDriverUid: raw.assignedDriverUid || "",
      updatedAt: serverTimestamp(),
    }, { merge: true }).catch(() => {});

    await fetch(`/api/lrs/${encodeURIComponent(leadId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lr),
    });
    if (saveLogoDefault) {
      await saveDefaultSellerLogo(chosenLogo).catch(() => {});
    }
    await fetchServerState();
    closeModal("lr-modal");
    renderAdminView(true);
    openLrSheetModal(lr);
  } catch (err) {
    if (msg) {
      msg.hidden = false;
      msg.className = "form-message error";
      msg.textContent = err?.message || "Could not generate LR.";
    }
  } finally {
    if (btn) btn.disabled = false;
  }
});

function formatLrDate(iso) {
  if (!iso) return "—";
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatLrRupee(val) {
  const s = String(val ?? "").trim();
  if (!s) return "—";
  const n = Number(s.replace(/[^0-9.]/g, ""));
  if (Number.isFinite(n) && /^[₹,\s0-9.]+$/.test(s)) {
    return `₹ ${n.toLocaleString("en-IN")}`;
  }
  return s;
}

function renderCornerMarker() {
  return `<svg class="lrm-marker" viewBox="0 0 18 18" width="16" height="16" aria-hidden="true">
    <rect x="1" y="1" width="16" height="16" fill="#111827"/>
    <rect x="3" y="3" width="5" height="5" fill="#fff"/>
    <rect x="10" y="3" width="5" height="5" fill="#fff"/>
    <rect x="3" y="10" width="5" height="5" fill="#fff"/>
    <rect x="4.5" y="4.5" width="2" height="2" fill="#111827"/>
    <rect x="11.5" y="11.5" width="3.5" height="3.5" fill="#fff"/>
  </svg>`;
}

function renderLrSheetHtml(lr) {
  const liveSettings = getSellerSettings();
  const snap = lr.sellerSnapshot || {};
  const companyName = snap.companyName || liveSettings?.companyName || "Nivinnya Transport and Logistics";
  const hasSnapLogo = Object.prototype.hasOwnProperty.call(snap, "logoUrl");
  const rawLogo = hasSnapLogo ? snap.logoUrl : (liveSettings?.logoUrl || "/assets/logo-128.png");
  const logoSrc = safeImgSrc(rawLogo);
  const companyAddr = snap.address
    || (liveSettings ? [liveSettings.address, liveSettings.city, liveSettings.state, liveSettings.pincode].filter(Boolean).join(", ") : "")
    || "170/7, No 15, 2nd Floor, JS Building, JS Layout, Sarjapur Road, Attibele, Bengaluru, Karnataka - 562107";
  const companyCin = snap.cin || liveSettings?.cin || "";
  const companyPan = snap.pan || liveSettings?.pan || "GJUPD9836C";
  const companyGstin = snap.gstin || liveSettings?.gstin || "29GJUPD9836C1ZL";
  const companyUdyam = snap.udyam || liveSettings?.udyam || "UDYAM-KR-02-0125116";
  const companyPhone = snap.phone || liveSettings?.phone || "9113265599, 6363655596";

  const idBits = [
    companyCin ? `CIN : ${companyCin}` : "",
    companyPan ? `PAN : ${companyPan}` : "",
    companyGstin ? `GSTIN : ${companyGstin}` : "",
    !companyCin && companyUdyam ? `UDYAM : ${companyUdyam}` : "",
  ].filter(Boolean).join(" | ");

  const ewayNo = lr.eWayBillNo || lr.consignor?.eWayBillNo || "—";
  const invNo = lr.invoiceNo || lr.consignor?.invoiceNo || "—";
  const invDate = lr.invoiceDate || lr.lrDate || "";
  const toPay = lr.toPay || (lr.paymentStatus === "To Pay" ? "Yes" : "No");
  const deliveryAt = lr.deliveryAt || lr.consignee?.address || lr.to || "—";
  const items = Array.isArray(lr.items) && lr.items.length ? lr.items : [{}];

  const rowsHtml = items.map((item) => {
    const hsn = item?.hsnCode || item?.packagingType || "—";
    const qty = item?.articles || "0";
    const amt = item?.freightAmount || item?.freightRate || "";
    return `
      <tr>
        <td class="lrm-mono">${escapeHtml(hsn)}</td>
        <td>${escapeHtml(item?.description || "")}${item?.weight ? ` <span class="lrm-muted">(${escapeHtml(item.weight)})</span>` : ""}</td>
        <td class="lrm-mono">${escapeHtml(qty)}</td>
        <td class="lrm-mono lrm-r">${escapeHtml(formatLrRupee(amt))}</td>
      </tr>`;
  }).join("");

  const initials = companyName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "NT";

  return `
    <article class="lr-modern-sheet">
      <div class="lrm-top-bar">
        ${renderCornerMarker()}
        <div class="lrm-copy-badge">${escapeHtml(lr.copyCode || "A")}</div>
        <div class="lrm-top-right">
          <span class="lrm-mono">${escapeHtml(lr.lrNo || "LR")} / ${escapeHtml(lr.pageLabel || "1 of 1")}</span>
          ${renderCornerMarker()}
        </div>
      </div>

      <div class="lrm-body">
        <div class="lrm-company-head">
          <div class="lrm-company-left">
            <div class="lrm-brand-row">
              ${logoSrc ? `<img class="lrm-logo" src="${escapeHtml(logoSrc)}" alt="" />` : ""}
              <strong class="lrm-company-name">${escapeHtml(companyName)}</strong>
            </div>
            <p class="lrm-company-line">${escapeHtml(companyAddr)}</p>
            ${idBits ? `<p class="lrm-company-line lrm-mono">${escapeHtml(idBits)}</p>` : ""}
            <p class="lrm-company-line">Consigner Support : <strong class="lrm-mono">${escapeHtml(companyPhone)}</strong></p>
          </div>
          ${lr.otpNote ? `
            <div class="lrm-otp-box">
              <strong>${escapeHtml(lr.otpNote)}</strong>
              <span>OTP लोडिंग पार्टी से मांगें</span>
            </div>` : ""}
        </div>

        <section class="lrm-main-card">
          <div class="lrm-party-row">
            <div class="lrm-party-col">
              <div class="lrm-label">Consigner M/s</div>
              <div class="lrm-party-name">${escapeHtml(lr.consignor?.name || "—")}</div>
              ${lr.consignor?.address ? `<p class="lrm-party-text">${escapeHtml(lr.consignor.address)}</p>` : ""}
              ${lr.consignor?.phoneNo ? `<p class="lrm-party-text">Contact : <span class="lrm-mono">${escapeHtml(lr.consignor.phoneNo)}</span></p>` : ""}
              ${lr.consignor?.gstNo ? `<p class="lrm-party-text">GSTIN: <span class="lrm-mono">${escapeHtml(lr.consignor.gstNo)}</span></p>` : ""}
            </div>
            <div class="lrm-party-col lrm-right">
              <div class="lrm-label">Consignee M/s</div>
              <div class="lrm-party-name">${escapeHtml(lr.consignee?.name || "—")}</div>
              ${lr.consignee?.address ? `<p class="lrm-party-text">${escapeHtml(lr.consignee.address)}</p>` : ""}
              ${lr.consignee?.phoneNo ? `<p class="lrm-party-text">Contact : <span class="lrm-mono">${escapeHtml(lr.consignee.phoneNo)}</span></p>` : ""}
              ${lr.consignee?.gstNo ? `<p class="lrm-party-text">GSTIN: <span class="lrm-mono">${escapeHtml(lr.consignee.gstNo)}</span></p>` : ""}
            </div>
          </div>

          <div class="lrm-lr-row">
            <div>
              <div class="lrm-label">LR Number</div>
              <div class="lrm-big-val lrm-mono">${escapeHtml(lr.lrNo || "—")}</div>
            </div>
            <div class="lrm-right">
              <div class="lrm-label">Vehicle Number</div>
              <div class="lrm-big-val lrm-mono">${escapeHtml(lr.vehicleNo || "—")}</div>
            </div>
          </div>

          <div class="lrm-route-row">
            <div class="lrm-route-end">
              <div class="lrm-label">From</div>
              <div class="lrm-big-val">${escapeHtml(lr.from || "—")}</div>
            </div>
            <div class="lrm-route-line" aria-hidden="true">
              <span></span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#eef2f6"/><path d="M8 12l8-4-3 4 3 4-8-4z" fill="#1e293b" transform="rotate(180 12 12)"/></svg>
              <span></span>
            </div>
            <div class="lrm-route-end lrm-right">
              <div class="lrm-label">To</div>
              <div class="lrm-big-val">${escapeHtml(lr.to || "—")}</div>
            </div>
          </div>
        </section>

        <div class="lrm-strip-row">
          <div class="lrm-strip-tag">e-Way Bill</div>
          <div class="lrm-strip-fields">
            <span><small>No.</small> <strong class="lrm-mono">${escapeHtml(ewayNo)}</strong></span>
            <span><small>Date</small> <strong>${escapeHtml(formatLrDate(lr.eWayBillDate))}</strong></span>
            <span><small>Expiry</small> <strong>${escapeHtml(formatLrDate(lr.eWayBillExpiry))}</strong></span>
          </div>
        </div>

        <div class="lrm-strip-row">
          <div class="lrm-strip-tag">Invoice</div>
          <div class="lrm-strip-fields">
            <span><small>No.</small> <strong class="lrm-mono">${escapeHtml(invNo)}</strong></span>
            <span><small>Date</small> <strong>${escapeHtml(formatLrDate(invDate))}</strong></span>
            <span><small>Amount</small> <strong class="lrm-mono">${escapeHtml(formatLrRupee(lr.invoiceAmount || lr.totals?.freight))}</strong></span>
            <span><small>To Pay</small> <strong>${escapeHtml(toPay)}</strong></span>
          </div>
        </div>

        <table class="lrm-table">
          <thead>
            <tr>
              <th style="width:18%;">HSN Code</th>
              <th style="width:42%;">Product Description</th>
              <th style="width:18%;">Unit/s</th>
              <th style="width:22%;" class="lrm-r">Taxable Amount</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="lrm-sign-row">
          <div class="lrm-delivery-at">
            <div class="lrm-label">Delivery At:</div>
            <p>${escapeHtml(deliveryAt)}</p>
            ${lr.insured ? `<p class="lrm-ins-line">Insured: ${escapeHtml(lr.insuranceCompany || "")} · Policy ${escapeHtml(lr.insurancePolicyNo || "")} (${escapeHtml(lr.insuranceAmount || "")})</p>` : ""}
          </div>
          <div class="lrm-auth-sign">
            <strong>Authorized signatory by ${escapeHtml(companyName)}</strong>
            <p>(Always mention correct vehicle number on E-way bill/Invoice,<br/>${escapeHtml(companyName)} is not accountable for any Sales Tax disputes)</p>
            <div class="lrm-stamp" aria-hidden="true"><span>${escapeHtml(initials)}</span></div>
          </div>
        </div>
      </div>

      <div class="lrm-pod-zone">
        <div class="lrm-pod-watermark" aria-hidden="true">
          ${Array.from({ length: 12 }, () => `<span>FOR POD USE ONLY</span>`).join("")}
        </div>
        <div class="lrm-pod-content">
          <div class="lrm-pod-left">
            <strong>Proof of Delivery remarks</strong>
          </div>
          <div class="lrm-pod-right">
            <strong>Stamp &amp; Signature of Consignee M/s</strong>
            <div class="lrm-pod-fields">
              <span>Mobile No. ___________________</span>
              <span>Date _____________</span>
            </div>
          </div>
        </div>
        <div class="lrm-pod-corners">
          ${renderCornerMarker()}
          ${renderCornerMarker()}
        </div>
      </div>
    </article>`;
}

let activeLrSheetNo = "LR";

function openLrSheetModal(lr) {
  const mount = document.getElementById("lr-sheet-mount");
  if (!mount) return;
  activeLrSheetNo = lr?.lrNo || "LR";
  mount.innerHTML = renderLrSheetHtml(lr);
  openModal("lr-view-modal");
}

document.getElementById("lr-pdf-btn")?.addEventListener("click", (e) => {
  const sheet = document.querySelector("#lr-sheet-mount .lr-modern-sheet");
  const statusEl = document.getElementById("lr-pdf-status");
  if (statusEl) statusEl.hidden = true;
  runPdfButtonDownload(
    e.currentTarget,
    sheet,
    `LR-${activeLrSheetNo}`,
    { fitOnePage: true },
    (err) => {
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.textContent = err?.message || "Could not create PDF. Try the Print button instead.";
      } else {
        console.error("LR PDF failed:", err);
      }
    },
  );
});

document.getElementById("lr-print-btn")?.addEventListener("click", () => {
  document.body.classList.add("printing-lr");
  const cleanup = () => document.body.classList.remove("printing-lr");
  window.addEventListener("afterprint", cleanup, { once: true });
  window.print();
  setTimeout(cleanup, 1200);
});

completeGoogleRedirect().catch((err) => {
  if (!auth.currentUser && !manualSession) {
    paintLoggedOutGate();
    showGateError(err);
  }
});

if (!manualSession?.uid || isAdminContact(manualSession.email, manualSession.phone)) {
  if (manualSession) saveManualSession(null);
  paintLoggedOutGate();
} else {
  profile = { ...manualSession, role: "customer" };
  renderShell(true);
  showApp();
}
