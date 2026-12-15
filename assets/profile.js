import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";
import { digits, detailsAreLocked, isAdminUser } from "./admin.js";
import {
  auth,
  db,
  signInGoogle,
  signOutUser,
  completeGoogleRedirect,
  explainAuthError,
  uploadProfilePhoto,
} from "./firebase.js";
import { haversineKm, reverseGeocode } from "./mappls.js";

const SEEN_KEY = "vt_admin_seen_ms";
const MANUAL_KEY = "vt_manual_session_v1";
const PENDING_ROLE_KEY = "vt_pending_login_role";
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
const manualVehicleWrap = document.getElementById("manual-vehicle-wrap");
const manualError = document.getElementById("manual-error");

let selectedLoginRole = readPendingRole();
let currentUser = null;
let manualSession = readManualSession();
let profile = null;
let activeShellKey = "";

let adminUnsub = null;
let myLeadsUnsub = null;
let driverLeadsUnsub = null;
let loadsUnsub = null;
let bidsUnsub = null;
let serverPollId = null;

let allLeads = [];
let myRawLeads = [];
let driverRawLeads = [];
let allLoadsMap = new Map();
let bidsByLoad = new Map();
let serverState = { assignments: {}, tracking: {}, lrs: {} };
let registeredPartners = [];

let adminSection = "dispatch"; // inbox | dispatch | fleet | partners | lrs
let adminFilter = "all";       // all | searching | follow_up | booked | assigned | in_transit | reached | lr
let adminSearch = "";

let customerFilter = "all";    // all | accepted | searching | lr
let customerSearch = "";

let driverFilter = "active";   // active | completed | lr

let initialSnapshotDone = false;
const knownLeadIds = new Set();
const liveNotifiedIds = new Set();
const confirmDeleteIds = new Set();
const adminFeedbackMap = new Map(); // leadId -> { text, type }

let lastAdminSig = "";
let lastCustomerSig = "";
let lastDriverSig = "";

const customerLeafletMaps = new Map();
let activeWatchId = null;
let activeWatchLeadId = null;
let lastGeocodeSentAt = 0;
let lastGeocodeCoords = null;
const driverGpsStatus = new Map();

function readPendingRole() {
  try {
    return localStorage.getItem(PENDING_ROLE_KEY) === "driver" ? "driver" : "customer";
  } catch {
    return "customer";
  }
}

function savePendingRole(role) {
  try {
    localStorage.setItem(PENDING_ROLE_KEY, role === "driver" ? "driver" : "customer");
  } catch {
    /* ignore */
  }
}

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
  if (currentUser && isAdminUser(currentUser, profile)) return "admin";
  if (profile?.role === "driver") return "driver";
  return "customer";
}

function isEditingInside(containerId) {
  const el = document.getElementById(containerId);
  const active = document.activeElement;
  if (!el || !active || !el.contains(active)) return false;
  return /^(INPUT|TEXTAREA|SELECT)$/i.test(active.tagName) && active.type !== "search";
}

function syncLoginRoleUI() {
  document.querySelectorAll("[data-login-role]").forEach((btn) => {
    const active = btn.dataset.loginRole === selectedLoginRole;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  if (manualVehicleWrap) {
    manualVehicleWrap.hidden = selectedLoginRole !== "driver";
  }
  const googleLabel = googleBtn?.querySelector(".google-btn-label");
  if (googleLabel) {
    googleLabel.textContent = selectedLoginRole === "driver"
      ? "Continue with Google (Verified Truck Partner)"
      : "Continue with Google";
  }
}

document.querySelectorAll("[data-login-role]").forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedLoginRole = btn.dataset.loginRole === "driver" ? "driver" : "customer";
    savePendingRole(selectedLoginRole);
    syncLoginRoleUI();
  });
});

syncLoginRoleUI();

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
    "Choose Customer or Verified Truck Partner, then continue with Google or create your locked profile."
  );
  syncLoginRoleUI();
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
  savePendingRole(selectedLoginRole);
  googleBtn.disabled = true;
  const label = googleBtn.querySelector(".google-btn-label");
  if (label) label.textContent = "Opening Google…";
  try {
    await signInGoogle();
  } catch (err) {
    showGateError(err);
  } finally {
    googleBtn.disabled = false;
    syncLoginRoleUI();
  }
});

manualForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  showManualMsg("");
  const name = document.getElementById("manual-name")?.value.trim() || "";
  const phone = digits(document.getElementById("manual-phone")?.value);
  const email = cleanEmail(document.getElementById("manual-email")?.value);
  const vehicleNumber = (document.getElementById("manual-vehicle")?.value || "").trim().toUpperCase();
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

  if (btn) btn.disabled = true;
  try {
    const res = await fetch("/api/profiles/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        email,
        role: selectedLoginRole,
        vehicleNumber: selectedLoginRole === "driver" ? vehicleNumber : "",
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.profile) {
      throw new Error(data.error || "Could not save profile.");
    }
    saveManualSession(data.profile);
    profile = data.profile;
    lastAdminSig = "";
    lastCustomerSig = "";
    lastDriverSig = "";
    renderShell(true);
    showApp();
  } catch (err) {
    showManualMsg(err.message || "Could not create profile.");
  } finally {
    if (btn) btn.disabled = false;
  }
});

signOutBtn?.addEventListener("click", async () => {
  stopLiveGpsWatch();
  saveManualSession(null);
  profile = null;
  activeShellKey = "";
  lastAdminSig = "";
  lastCustomerSig = "";
  lastDriverSig = "";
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
        role: p.role || (currentUser && isAdminUser(currentUser, p) ? "admin" : "customer"),
        vehicleNumber: p.vehicleNumber || "",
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
    if (manualSession?.uid) {
      profile = manualSession;
      renderShell(false);
      showApp();
      return;
    }
    stopAllListeners();
    paintLoggedOutGate();
    return;
  }

  saveManualSession(null);
  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    const desiredRole = isAdminUser(user, snap.data() || {}) ? "admin" : readPendingRole();
    if (!snap.exists()) {
      await mergeProfile(user.uid, {
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        role: desiredRole,
      });
    } else if (!snap.data()?.role && desiredRole === "driver") {
      await mergeProfile(user.uid, { role: "driver" });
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
  stopDriverLeads();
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
    if (res.ok) {
      const data = await res.json();
      serverState = {
        assignments: data.assignments || {},
        tracking: data.tracking || {},
        lrs: data.lrs || {},
      };
    }
  } catch {
    /* ignore */
  }
}

async function fetchRegisteredPartners() {
  const map = new Map();
  try {
    const res = await fetch("/api/profiles/partners", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      (data.partners || []).forEach((p) => {
        const key = cleanEmail(p.email) || digits(p.phone) || p.uid;
        if (key) map.set(key, p);
      });
    }
  } catch {
    /* ignore */
  }
  if (currentUser && isAdminUser(currentUser, profile)) {
    try {
      const snap = await getDocs(collection(db, "users"));
      snap.docs.forEach((d) => {
        const u = { uid: d.id, ...d.data() };
        if (u.role === "driver") {
          const key = cleanEmail(u.email) || digits(u.phone) || u.uid;
          if (key) map.set(key, { ...map.get(key), ...u });
        }
      });
    } catch {
      /* ignore */
    }
  }
  registeredPartners = Array.from(map.values());
  const dl = document.getElementById("partner-suggestions");
  if (dl) {
    dl.innerHTML = registeredPartners.map((p) => {
      const label = [p.name, p.phone, p.email, p.vehicleNumber].filter(Boolean).join(" · ");
      const value = p.email || p.phone || "";
      return value ? `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>` : "";
    }).join("");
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
  const role = activeRole();
  if (role === "admin") renderAdminView(force);
  else if (role === "driver") renderDriverView(force);
  else renderCustomerView(force);
}

function renderShell(forceRestart = false) {
  const role = activeRole();
  const uid = currentUser?.uid || profile?.uid || "";
  const shellKey = `${role}:${uid}`;

  const isManual = !currentUser && Boolean(manualSession);
  const locked = detailsAreLocked(profile) || profile?.detailsLocked === true;
  const name = profile?.name || currentUser?.displayName || "Account";

  const roleLabel = role === "admin"
    ? "Admin Dispatch"
    : (role === "driver" ? "Verified Truck Partner" : "Load Customer");
  document.getElementById("profile-role").textContent = roleLabel;

  const lockPill = document.getElementById("profile-lock-pill");
  if (lockPill) {
    lockPill.hidden = !(locked && role !== "admin");
  }

  document.getElementById("profile-name").textContent = role === "admin"
    ? "Verified Trucks — Control Center"
    : (role === "driver" ? name : name);
  document.getElementById("profile-email").textContent = [
    currentUser?.email || profile?.email || "",
    profile?.phone ? `+91 ${profile.phone}` : "",
    role === "driver" && profile?.vehicleNumber ? `Vehicle ${profile.vehicleNumber}` : "",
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
      fallbackAvatar.textContent = role === "admin" ? "AD" : initialsFrom(name);
    }
  }
  if (photoBtn) photoBtn.hidden = isManual;
  const bookLink = document.getElementById("hero-book-link");
  if (bookLink) bookLink.hidden = role !== "customer";

  const userDash = document.getElementById("user-dashboard");
  const driverDash = document.getElementById("driver-dashboard");
  const adminPanel = document.getElementById("admin-panel");

  if (userDash) userDash.hidden = role !== "customer";
  if (driverDash) driverDash.hidden = role !== "driver";
  if (adminPanel) adminPanel.hidden = role !== "admin";

  if (role === "customer") paintCustomerDetailsForm(locked);
  if (role === "driver") paintDriverProfile(locked);

  if (!forceRestart && activeShellKey === shellKey) {
    return;
  }
  activeShellKey = shellKey;

  if (role === "admin") {
    stopMyLeads();
    stopDriverLeads();
    syncNotifButton();
    fetchRegisteredPartners();
    startSharedSync();
    listenAdmin();
  } else if (role === "driver") {
    stopAdmin();
    stopMyLeads();
    startSharedSync();
    listenDriverLeads();
  } else {
    stopAdmin();
    stopDriverLeads();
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
    if (hint) hint.textContent = "Locked customer identity — used automatically across bookings, quotes, live tracking, and LRs.";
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

function paintDriverProfile(locked) {
  const form = document.getElementById("driver-details-form");
  const box = document.getElementById("driver-locked-details");
  const hint = document.getElementById("driver-details-hint");
  const nameInput = document.getElementById("driver-fullname");
  const phoneInput = document.getElementById("driver-phone");
  const vehicleInput = document.getElementById("driver-vehicle");

  if (locked) {
    if (form) form.hidden = true;
    if (hint) hint.textContent = "Verified Truck Partner details are locked to this account for trip dispatch & live GPS tracking.";
    if (box) {
      box.hidden = false;
      const veh = profile?.vehicleNumber || "";
      box.innerHTML = `
        <div class="locked-grid locked-grid-4">
          <div class="filled-field-box"><span>Partner Name</span><strong>${escapeHtml(profile?.name || "—")}</strong></div>
          <div class="filled-field-box"><span>Mobile Number</span><strong class="tabular-mono">${escapeHtml(profile?.phone || "—")}</strong></div>
          <div class="filled-field-box"><span>Email ID</span><strong>${escapeHtml(profile?.email || currentUser?.email || "—")}</strong></div>
          <div class="filled-field-box"><span>Vehicle No.</span><strong class="tabular-mono">${veh ? escapeHtml(veh) : `<button type="button" class="inline-link-btn" id="driver-set-veh-btn">+ Set vehicle no.</button>`}</strong></div>
        </div>
        ${!veh ? `
          <form id="driver-veh-quick-form" class="driver-veh-quick" hidden>
            <input type="text" id="driver-veh-quick-input" maxlength="24" placeholder="Enter Vehicle No. (e.g. KA01AB1234)" required />
            <button type="submit" class="admin-action-btn is-book">Save vehicle</button>
          </form>` : ""}`;
    }
    return;
  }
  if (form) form.hidden = false;
  if (box) box.hidden = true;
  if (nameInput) nameInput.value = profile?.name || currentUser?.displayName || "";
  if (phoneInput) phoneInput.value = profile?.phone || "";
  if (vehicleInput) vehicleInput.value = profile?.vehicleNumber || "";
}

document.getElementById("driver-locked-details")?.addEventListener("click", (e) => {
  if (e.target.id === "driver-set-veh-btn") {
    const f = document.getElementById("driver-veh-quick-form");
    if (f) {
      f.hidden = false;
      document.getElementById("driver-veh-quick-input")?.focus();
    }
  }
});

document.getElementById("driver-locked-details")?.addEventListener("submit", async (e) => {
  if (e.target.id !== "driver-veh-quick-form") return;
  e.preventDefault();
  const veh = (document.getElementById("driver-veh-quick-input")?.value || "").trim().toUpperCase();
  if (veh.length < 4) return;
  if (currentUser) {
    await mergeProfile(currentUser.uid, { vehicleNumber: veh });
  } else if (manualSession) {
    const updated = { ...manualSession, vehicleNumber: veh };
    saveManualSession(updated);
    await syncProfileToServer(updated);
  }
  profile = { ...profile, vehicleNumber: veh };
  renderShell(false);
});

document.getElementById("driver-details-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("driver-details-message");
  const name = document.getElementById("driver-fullname")?.value.trim() || "";
  const phone = digits(document.getElementById("driver-phone")?.value);
  const vehicleNumber = (document.getElementById("driver-vehicle")?.value || "").trim().toUpperCase();
  const showMsg = (text, type) => {
    if (!msg) return;
    msg.hidden = false;
    msg.className = `form-message ${type || ""}`;
    msg.textContent = text;
  };
  if (detailsAreLocked(profile) || profile?.detailsLocked) {
    showMsg("Partner details are already locked.", "error");
    return;
  }
  if (name.length < 2) { showMsg("Enter your full name.", "error"); return; }
  if (!/^\d{10}$/.test(phone)) { showMsg("Enter a 10-digit mobile number.", "error"); return; }
  try {
    if (currentUser) {
      await mergeProfile(currentUser.uid, {
        name,
        phone,
        email: currentUser.email || profile?.email || "",
        role: "driver",
        vehicleNumber,
        detailsLocked: true,
      });
      profile = { ...profile, name, phone, role: "driver", vehicleNumber, detailsLocked: true };
    }
    showMsg("Partner profile saved and locked.", "success");
    renderShell(false);
    renderDriverView(true);
  } catch (err) {
    showMsg(err?.message || "Could not save partner details.", "error");
  }
});

// ================= UNIFIED LIFECYCLE & DATA MERGE =================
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

function stopDriverLeads() {
  if (driverLeadsUnsub) driverLeadsUnsub();
  driverLeadsUnsub = null;
  lastDriverSig = "";
  stopLiveGpsWatch();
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
        <span>${escapeHtml(lead.lr.lrDate || "")} · ${escapeHtml(lead.lr.paymentStatus || "To Be Billed")} · Sent to poster</span>
      </div>
      <div class="admin-lr-banner-actions">
        <button type="button" class="admin-action-btn" data-action="view-lr" data-id="${escapeHtml(lead.id)}">View / Print</button>
        <button type="button" class="admin-action-btn is-followup" data-action="open-lr" data-id="${escapeHtml(lead.id)}">Edit LR</button>
      </div>
    </div>` : "";

  return `
    <article class="admin-lead-card is-${escapeHtml(stage.key)} ${compact ? "is-inbox-card" : ""}" data-lead-id="${escapeHtml(lead.id)}">
      <header class="admin-lead-head">
        <div class="admin-lead-head-meta">
          <span class="status-tag ${escapeHtml(stage.badgeClass)}">${escapeHtml(stage.label)}</span>
          ${lead.lr ? `<span class="meta-sep" aria-hidden="true">·</span><span class="status-tag is-lr-issued">LR #${escapeHtml(lead.lr.lrNo)}</span>` : ""}
          <span class="meta-sep" aria-hidden="true">·</span>
          <span class="admin-lead-time" title="${escapeHtml(stamp)}">${escapeHtml(stamp)}${rel ? ` (${escapeHtml(rel)})` : ""}</span>
        </div>
        <span class="admin-lead-id tabular-mono">LOAD ${escapeHtml(lead.loadId || lead.id)}</span>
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

      <dl class="admin-lead-facts">
        <div><dt>Truck Size</dt><dd class="tabular-mono">${escapeHtml(sizeText(lead))}</dd></div>
        <div><dt>Body Type</dt><dd>${escapeHtml(bodyText(lead))}</dd></div>
        <div><dt>Vehicle</dt><dd>${escapeHtml(lead.vehicleName || "Any matching")}</dd></div>
        <div><dt>Weight</dt><dd class="tabular-mono">${escapeHtml(lead.tonnage != null && lead.tonnage !== "" ? `${lead.tonnage} T` : "—")}</dd></div>
        <div><dt>Distance</dt><dd class="tabular-mono">${escapeHtml(kmText(lead))}</dd></div>
        <div><dt>Est. Time</dt><dd>${escapeHtml(lead.travelTime || "—")}</dd></div>
        <div><dt>Load Poster</dt><dd>${escapeHtml(lead.customerName || lead.customerEmail || "Guest poster")}</dd></div>
        <div><dt>Poster Mobile</dt><dd class="tabular-mono">${escapeHtml(lead.contactPhone || "—")}</dd></div>
      </dl>

      <div class="admin-card-columns">
        <section class="admin-col-box admin-col-dispatch">
          <div class="admin-assign-head">
            <strong>Driver, Vehicle &amp; DL Dispatch</strong>
            <span class="status-tag ${hasDriver ? "is-assigned" : "is-fresh"}">${hasDriver ? escapeHtml(lead.assignedVehicleNumber || "Partner Assigned") : "Awaiting Driver"}</span>
          </div>

          ${hasDriver ? `
            <div class="admin-assigned-summary">
              <div><span>Driver Name</span><strong>${escapeHtml(lead.assignedDriverName || "Verified Truck Partner")}</strong></div>
              <div><span>Driver Mobile</span><strong class="tabular-mono">${driverTelHref ? `<a href="${escapeHtml(driverTelHref)}">${escapeHtml(lead.assignedDriverPhone)}</a>` : escapeHtml(lead.assignedDriverEmail || "—")}</strong></div>
              <div><span>Vehicle Number</span><strong class="tabular-mono">${escapeHtml(lead.assignedVehicleNumber || "—")}</strong></div>
              <div><span>Driver DL Number</span><strong class="tabular-mono">${escapeHtml(lead.assignedDriverDlNumber || "Pending")}</strong></div>
              <div><span>Partner Email</span><strong>${escapeHtml(lead.assignedDriverEmail || "—")}</strong></div>
              <div><span>Freight Rate</span><strong class="tabular-mono">${lead.quoteAmount != null ? `₹${Number(lead.quoteAmount).toLocaleString("en-IN")}` : "—"}</strong></div>
            </div>` : ""}

          <form class="admin-assign-form" data-assign-lead="${escapeHtml(lead.id)}">
            <input type="text" name="driverContact" list="partner-suggestions" required placeholder="Driver 10-digit phone or email" value="${escapeHtml(lead.assignedDriverPhone || lead.assignedDriverEmail || "")}" aria-label="Driver phone or email" />
            <input type="text" name="vehicleNumber" required placeholder="Vehicle No (KA01AB1234)" value="${escapeHtml(lead.assignedVehicleNumber || "")}" aria-label="Vehicle number" />
            <input type="text" name="driverName" placeholder="Driver full name" value="${escapeHtml(lead.assignedDriverName || "")}" aria-label="Driver name" />
            <input type="text" name="driverDlNumber" maxlength="40" placeholder="Driver DL No (KA01 20190012345)" value="${escapeHtml(lead.assignedDriverDlNumber || "")}" aria-label="Driver DL number" />
            <input type="number" name="quoteAmount" min="0" step="1" placeholder="Agreed Freight ₹ (optional)" value="${lead.quoteAmount != null ? escapeHtml(String(lead.quoteAmount)) : ""}" aria-label="Agreed freight amount" />
            <button type="submit" class="admin-action-btn is-book admin-assign-submit">${hasDriver ? "Update driver & DL details" : "Assign driver & vehicle"}</button>
          </form>

          <div class="admin-progress-module">
            <div class="admin-assign-head">
              <strong>Live Trip Bar &amp; Reached Point Update</strong>
              <span class="tabular-mono telemetry-pct-readout">${journey.pct}%</span>
            </div>
            <div class="journey-bar is-futuristic" role="progressbar" aria-valuenow="${journey.pct}" aria-valuemin="0" aria-valuemax="100">
              <div class="journey-bar-fill" style="width:${journey.pct}%"></div>
              <span class="journey-truck-dot" style="left:${Math.min(97, Math.max(3, journey.pct))}%" aria-hidden="true">🚚</span>
            </div>
            <p class="admin-live-gps-addr">
              <span class="live-gps-dot" aria-hidden="true"></span>
              <span><strong>Current reached point:</strong> ${lead.driverAddress ? escapeHtml(lead.driverAddress) : "No checkpoint address entered yet"}</span>
              ${lead.driverLocationUpdatedAtMs ? `<span class="meta-sep" aria-hidden="true">·</span><span class="admin-lead-time">${escapeHtml(formatRelative(lead.driverLocationUpdatedAtMs))}</span>` : ""}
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
              <input type="text" name="reachedAddress" maxlength="320" required placeholder="Enter vehicle current reached point address (e.g. Kurnool Toll Plaza, NH 44)" value="${escapeHtml(lead.driverAddress || "")}" aria-label="Current reached point address" />
              <button type="submit" class="admin-action-btn is-call admin-assign-submit">Update percentage &amp; reached address</button>
            </form>
            ${checkpoints.length ? `
              <ul class="checkpoint-mini-log">
                ${checkpoints.map((cp) => `
                  <li>
                    <span class="tabular-mono">${escapeHtml(String(cp.pct))}%</span>
                    <span>${escapeHtml(cp.address || "Checkpoint updated")}</span>
                    <time>${escapeHtml(formatRelative(cp.updatedAtMs) || formatStamp(cp.updatedAtMs))}</time>
                  </li>`).join("")}
              </ul>` : ""}
          </div>

          ${feedback?.text ? `<p class="form-message ${escapeHtml(feedback.type)} admin-inline-msg">${escapeHtml(feedback.text)}</p>` : ""}
          ${lrBannerHtml}
        </section>

        <section class="admin-col-box admin-col-workflow">
          <div class="admin-assign-head">
            <strong>Lead Status, LR &amp; Dispatch Notes</strong>
          </div>
          <div class="admin-lead-actions">
            ${status !== "booked" ? `<button type="button" class="admin-action-btn is-book" data-action="book" data-id="${escapeHtml(lead.id)}">Mark booked</button>` : `<span class="admin-booked-tag">Booked</span>`}
            ${status !== "follow_up" && status !== "booked" ? `<button type="button" class="admin-action-btn is-followup" data-action="follow_up" data-id="${escapeHtml(lead.id)}">Follow up</button>` : ""}
            <button type="button" class="admin-action-btn is-lr" data-action="open-lr" data-id="${escapeHtml(lead.id)}">${lead.lr ? "Edit LR" : "Generate & Send LR"}</button>
            ${hasDriver && stage.key !== "reached" ? `<button type="button" class="admin-action-btn" data-action="mark-delivered" data-id="${escapeHtml(lead.id)}">Mark delivered (100%)</button>` : ""}
            ${confirmingDelete
              ? `<button type="button" class="admin-action-btn is-danger" data-action="delete-confirm" data-id="${escapeHtml(lead.id)}">Confirm delete</button>
                 <button type="button" class="admin-action-btn" data-action="delete-cancel" data-id="${escapeHtml(lead.id)}">Cancel</button>`
              : `<button type="button" class="admin-action-btn is-delete" data-action="delete-ask" data-id="${escapeHtml(lead.id)}">Delete</button>`}
          </div>

          <div class="admin-lead-notes">
            ${notesHtml}
            <form class="admin-note-form" data-lead-id="${escapeHtml(lead.id)}">
              <input type="text" name="note" maxlength="500" placeholder="Add follow-up comment or quote note..." aria-label="Add comment or note" />
              <button type="submit" class="admin-action-btn">Save note</button>
            </form>
          </div>
        </section>
      </div>
    </article>`;
}

function renderAdminFleetSection(mergedList, board) {
  const activeFleet = mergedList
    .filter((t) => {
      const k = getTripLifecycle(t).key;
      return k === "assigned" || k === "in_transit" || k === "reached";
    })
    .filter((t) => matchesSearch(t, adminSearch))
    .sort((a, b) => postedMs(b) - postedMs(a));

  if (!activeFleet.length) {
    board.innerHTML = `<p class="empty-note">No dispatched trucks or active trips match this view yet.</p>`;
    return;
  }

  board.innerHTML = `
    <div class="fleet-cards-grid">
      ${activeFleet.map((t) => {
        const j = computeJourneyProgress(t);
        const s = getTripLifecycle(t, j);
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
              <div><span>Driver Name</span><strong>${escapeHtml(t.assignedDriverName || "Verified Truck Partner")}</strong></div>
              <div><span>Driver Mobile</span><strong class="tabular-mono">${drvTel ? `<a href="${escapeHtml(drvTel)}">${escapeHtml(t.assignedDriverPhone)}</a>` : escapeHtml(t.assignedDriverEmail || "—")}</strong></div>
              <div><span>Driver DL No.</span><strong class="tabular-mono">${escapeHtml(t.assignedDriverDlNumber || "Pending")}</strong></div>
              <div><span>Customer Mobile</span><strong class="tabular-mono">${custTel ? `<a href="${escapeHtml(custTel)}">${escapeHtml(t.contactPhone)}</a>` : "—"}</strong></div>
            </div>

            <div class="journey-tracker">
              <div class="journey-tracker-head">
                <span class="journey-status-pill is-${escapeHtml(j.phase)}">${escapeHtml(j.statusLabel)}</span>
                <strong class="tabular-mono telemetry-pct-readout">${j.pct}% completed</strong>
              </div>
              <div class="journey-bar is-futuristic">
                <div class="journey-bar-fill" style="width:${j.pct}%"></div>
                <span class="journey-truck-dot" style="left:${Math.min(97, Math.max(3, j.pct))}%" aria-hidden="true">🚚</span>
              </div>
              <p class="cust-mappls-addr">
                <span class="live-gps-dot" aria-hidden="true"></span>
                <span>${t.driverAddress ? escapeHtml(t.driverAddress) : "Awaiting reached point update"}</span>
                ${t.driverLocationUpdatedAtMs ? `<span class="meta-sep" aria-hidden="true">·</span><em>${escapeHtml(formatRelative(t.driverLocationUpdatedAtMs))}</em>` : ""}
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
              ${t.lr ? `<button type="button" class="admin-action-btn" data-action="view-lr" data-id="${escapeHtml(t.id)}">View LR</button>` : ""}
            </div>
          </article>`;
      }).join("")}
    </div>`;
}

function renderAdminPartnersSection(mergedList, board) {
  const list = registeredPartners.filter((p) => {
    if (!adminSearch.trim()) return true;
    const q = adminSearch.trim().toLowerCase();
    return [p.name, p.phone, p.email, p.vehicleNumber].filter(Boolean).join(" ").toLowerCase().includes(q);
  });

  if (!list.length) {
    board.innerHTML = `<p class="empty-note">No Verified Truck Partners registered yet. Drivers can register on the login page under Verified Truck Partner.</p>`;
    return;
  }

  board.innerHTML = `
    <div class="partner-dir-grid">
      ${list.map((p) => {
        const assignedTrips = mergedList.filter((t) => (
          (p.uid && t.assignedDriverUid === p.uid)
          || (p.email && cleanEmail(t.assignedDriverEmail) === cleanEmail(p.email))
          || (p.phone && digits(t.assignedDriverPhone) === digits(p.phone))
        ));
        const activeCount = assignedTrips.filter((t) => getTripLifecycle(t).key !== "reached").length;
        const doneCount = assignedTrips.filter((t) => getTripLifecycle(t).key === "reached").length;
        const tel = phoneLink(p.phone);
        const wa = whatsappDirectLink(p.phone, `Hello ${p.name || ""}, Verified Trucks Dispatch contacting you regarding available loads.`);
        return `
          <article class="partner-dir-card">
            <header>
              <div>
                <span class="status-tag is-booked">Verified Truck Partner</span>
                <h3>${escapeHtml(p.name || "Driver")}</h3>
              </div>
              <span class="fleet-veh-tag tabular-mono">${escapeHtml(p.vehicleNumber || "No vehicle saved")}</span>
            </header>
            <dl class="partner-dir-facts">
              <div><dt>Mobile</dt><dd class="tabular-mono">${escapeHtml(p.phone || "—")}</dd></div>
              <div><dt>Email ID</dt><dd>${escapeHtml(p.email || "—")}</dd></div>
              <div><dt>Active Trips</dt><dd class="tabular-mono">${activeCount}</dd></div>
              <div><dt>Completed</dt><dd class="tabular-mono">${doneCount}</dd></div>
            </dl>
            <div class="fleet-card-actions">
              ${tel ? `<a class="admin-action-btn is-call" href="${escapeHtml(tel)}">Call partner</a>` : ""}
              ${wa ? `<a class="admin-action-btn is-wa" href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ""}
            </div>
          </article>`;
      }).join("")}
    </div>`;
}

function renderAdminLrsSection(mergedList, board) {
  const lrTrips = mergedList
    .filter((t) => Boolean(t.lr))
    .filter((t) => matchesSearch(t, adminSearch))
    .sort((a, b) => postedMs(b) - postedMs(a));
  if (!lrTrips.length) {
    board.innerHTML = `<p class="empty-note">No Lorry Receipts generated yet. Open any booked lead under All Leads &amp; Dispatch and click Generate &amp; Send LR.</p>`;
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

  const mergedList = allLeads
    .map(mergeTripRecord)
    .sort((a, b) => postedMs(b) - postedMs(a));
  const freshNotifs = mergedList.filter(isFreshLead);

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
    partners: registeredPartners.length,
    fleet: enriched.filter((x) => ["assigned", "in_transit", "reached"].includes(x.life.key)).length,
  };

  const sig = JSON.stringify([
    adminSection,
    adminFilter,
    adminSearch,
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
        <span>Fresh Lead Alerts</span>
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
        <small>${counts.assigned} with partner</small>
      </button>
      <button type="button" class="kpi-card" data-kpi-jump="fleet">
        <span>Live In Transit</span>
        <strong>${counts.in_transit}</strong>
        <small>${counts.reached} delivered</small>
      </button>
      <button type="button" class="kpi-card" data-kpi-jump="lrs">
        <span>LRs Issued</span>
        <strong>${counts.lr}</strong>
        <small>${counts.partners} truck partners</small>
      </button>`;
  }

  if (sectionTabs) {
    const sections = [
      ["dispatch", `All Leads & Dispatch (${counts.all})`],
      ["inbox", `Fresh Alerts (${freshNotifs.length})`],
      ["fleet", `Live Fleet (${counts.fleet})`],
      ["partners", `Verified Partners (${counts.partners})`],
      ["lrs", `Lorry Receipts (${counts.lr})`],
    ];
    sectionTabs.innerHTML = sections.map(([key, label]) => (
      `<button type="button" class="seg-tab ${adminSection === key ? "is-active" : ""}" data-admin-section="${key}" role="tab" aria-selected="${adminSection === key ? "true" : "false"}">${label}</button>`
    )).join("");
  }

  // Fresh alerts strip only shows cleanly on Inbox (or compact single-line notice on other tabs so cards aren't duplicated!)
  if (notifBox) {
    if (adminSection === "inbox") {
      if (freshNotifs.length) {
        notifBox.hidden = false;
        notifBox.innerHTML = `
          <div class="admin-notif-head">
            <span class="admin-notif-dot" aria-hidden="true"></span>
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
            <span class="admin-notif-dot" aria-hidden="true"></span>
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

  if (adminSection === "fleet") {
    renderAdminFleetSection(mergedList, board);
    return;
  }
  if (adminSection === "partners") {
    renderAdminPartnersSection(mergedList, board);
    return;
  }
  if (adminSection === "lrs") {
    renderAdminLrsSection(mergedList, board);
    return;
  }

  if (adminSection === "inbox") {
    const visibleInbox = freshNotifs.filter((t) => matchesSearch(t, adminSearch));
    if (!visibleInbox.length) {
      board.innerHTML = `<p class="empty-note">All caught up — no unread fresh lead alerts right now.</p>`;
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

async function resolvePartnerByContact(contactRaw) {
  const qEmail = cleanEmail(contactRaw);
  const qPhone = digits(contactRaw);
  const localMatch = registeredPartners.find((p) => (
    (qEmail && cleanEmail(p.email) === qEmail) || (qPhone.length === 10 && digits(p.phone) === qPhone)
  ));
  if (localMatch) return localMatch;
  try {
    const res = await fetch(`/api/profiles/lookup?q=${encodeURIComponent(contactRaw)}`);
    if (res.ok) {
      const data = await res.json();
      if (data.profile) return data.profile;
    }
  } catch { /* ignore */ }
  return null;
}

async function handleAdminAction(action, id) {
  const raw = allLeads.find((l) => l.id === id);
  if (!raw) return;
  const lead = mergeTripRecord(raw);

  if (action === "open-lr") {
    openLrGeneratorModal(lead);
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

document.getElementById("admin-panel")?.addEventListener("input", (e) => {
  const input = e.target;
  if (input.name === "driverContact") {
    const formEl = input.closest(".admin-assign-form");
    if (!formEl) return;
    const val = input.value.trim();
    const matched = registeredPartners.find((p) => (
      (cleanEmail(val) && cleanEmail(p.email) === cleanEmail(val))
      || (digits(val).length === 10 && digits(p.phone) === digits(val))
    ));
    if (matched) {
      const vInput = formEl.querySelector('input[name="vehicleNumber"]');
      const nInput = formEl.querySelector('input[name="driverName"]');
      const dlInput = formEl.querySelector('input[name="driverDlNumber"]');
      if (vInput && matched.vehicleNumber && !vInput.value.trim()) vInput.value = matched.vehicleNumber;
      if (nInput && matched.name && !nInput.value.trim()) nInput.value = matched.name;
      if (dlInput && matched.dlNumber && !dlInput.value.trim()) dlInput.value = matched.dlNumber;
    }
    return;
  }
  if (input.name === "progressSlider" || input.name === "progressPct") {
    const formEl = input.closest(".admin-progress-form");
    if (!formEl) return;
    const clamped = Math.max(0, Math.min(100, Math.round(Number(input.value || 0))));
    const slider = formEl.querySelector('input[name="progressSlider"]');
    const num = formEl.querySelector('input[name="progressPct"]');
    if (slider && input !== slider) slider.value = String(clamped);
    if (num && input !== num) num.value = String(clamped);
    const barWrap = formEl.closest(".admin-progress-module, .fleet-card");
    const readout = barWrap?.querySelector(".telemetry-pct-readout");
    if (readout) readout.textContent = barWrap.classList.contains("fleet-card") ? `${clamped}% completed` : `${clamped}%`;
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
      const readout = formEl.closest(".admin-progress-module")?.querySelector(".telemetry-pct-readout");
      if (readout) readout.textContent = `${pct}%`;
    }
    return;
  }
  const kpiBtn = e.target.closest("[data-kpi-jump]");
  if (kpiBtn) {
    const target = kpiBtn.dataset.kpiJump;
    if (target === "inbox" || target === "fleet" || target === "lrs") {
      adminSection = target;
    } else if (target === "follow_up" || target === "assigned") {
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
    const raw = allLeads.find((l) => l.id === id);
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
      await updateDoc(doc(db, "leads", id), {
        ...trackPayload,
        updatedAt: serverTimestamp(),
      });
      await fetch(`/api/tracking/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...trackPayload, source: "admin" }),
      });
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
    const raw = allLeads.find((l) => l.id === id);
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
      const matched = await resolvePartnerByContact(contactInput);
      const assignedDriverEmail = isEmail ? contactInput.toLowerCase() : cleanEmail(matched?.email || "");
      const assignedDriverPhone = isPhone ? contactDigits : digits(matched?.phone || "");
      const assignedDriverName = enteredName || matched?.name || "Verified Truck Partner";
      const assignedDriverDlNumber = enteredDl || String(matched?.dlNumber || lead.assignedDriverDlNumber || "").toUpperCase();
      const assignedDriverUid = matched?.uid || "";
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

      await updateDoc(doc(db, "leads", id), assignPayload);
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
  myRawLeads.forEach((l) => {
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
      const truckIcon = window.L.divIcon({
        className: "vt-live-truck-pin",
        html: `<span class="vt-truck-badge">🚚</span>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      window.L.marker([drvLat, drvLng], { icon: truckIcon })
        .bindTooltip(trip.driverShortPlace || "Driver live location")
        .addTo(entry.layer);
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

function renderCycleSteps(trip, journey) {
  const hasDriver = Boolean(trip.assignedVehicleNumber || trip.assignedDriverPhone || trip.assignedDriverEmail);
  const inTransit = journey.pct >= 12 || journey.phase === "pickup" || journey.phase === "in_transit";
  const reached = journey.phase === "reached" || journey.pct >= 100;
  const hasLr = Boolean(trip.lr);

  const steps = [
    ["Posted", true],
    ["Accepted", trip.booked || hasDriver],
    ["Driver Assigned", hasDriver],
    ["Live Transit", inTransit || reached],
    ["Reached", reached],
    ["LR Issued", hasLr],
  ];
  return `
    <ol class="cycle-stepper" aria-label="Trip cycle progress">
      ${steps.map(([label, done]) => `
        <li class="${done ? "is-done" : ""}">
          <span class="cycle-dot" aria-hidden="true"></span>
          <span>${escapeHtml(label)}</span>
        </li>`).join("")}
    </ol>`;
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
      <button type="button" class="kpi-card" data-customer-filter="all"><span>Total Loads</span><strong class="tabular-mono">${trips.length}</strong><small>Posted requirements</small></button>
      <button type="button" class="kpi-card" data-customer-filter="accepted"><span>Active &amp; Assigned</span><strong class="tabular-mono">${acceptedTrips.length}</strong><small>${trackedTrips.length} with live updates</small></button>
      <button type="button" class="kpi-card" data-customer-filter="searching"><span>Pending Quote</span><strong class="tabular-mono">${pendingTrips.length}</strong><small>Dispatch reviewing</small></button>
      <button type="button" class="kpi-card" data-customer-filter="lr"><span>Lorry Receipts</span><strong class="tabular-mono">${lrTrips.length}</strong><small>Ready to print</small></button>`;
  }

  if (tabsBox) {
    const tabs = [
      ["all", `All loads (${trips.length})`],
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
    list.innerHTML = `<p class="empty-note">No posted loads match this view yet. Book a truck from the home page to track assigned drivers, vehicle telemetry, reached addresses, and Lorry Receipts here.</p>`;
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

    return `
      <article class="cust-trip-card ${trip.booked || hasDriver ? "is-accepted" : ""} is-${escapeHtml(stage.key)}" data-trip-id="${escapeHtml(trip.id)}">
        <header class="cust-trip-head">
          <div class="cust-head-meta">
            <span class="status-tag ${escapeHtml(stage.badgeClass)}">${escapeHtml(stage.label)}</span>
            ${trip.lr ? `<span class="meta-sep" aria-hidden="true">·</span><span class="status-tag is-lr-issued">LR #${escapeHtml(trip.lr.lrNo)}</span>` : ""}
            <span class="meta-sep" aria-hidden="true">·</span>
            <span class="admin-lead-time">${escapeHtml(formatStamp(trip.createdAt || trip.createdAtMs))}${rel ? ` (${escapeHtml(rel)})` : ""}</span>
          </div>
          <div class="cust-head-right">
            ${trip.quoteAmount != null ? `<span class="cust-quote-chip tabular-mono">Freight ₹${Number(trip.quoteAmount).toLocaleString("en-IN")}</span>` : ""}
            <span class="admin-lead-id tabular-mono">ID ${escapeHtml(trip.loadId || trip.id)}</span>
          </div>
        </header>

        <div class="cust-route-block">
          <h3 class="cust-trip-route">${escapeHtml(trip.loadingLocation || "—")} <span>→</span> ${escapeHtml(trip.unloadingLocation || "—")}</h3>
          ${(fullPickup || fullDrop) ? `<p class="admin-lead-addrs">${escapeHtml(fullPickup || trip.loadingLocation || "—")} → ${escapeHtml(fullDrop || trip.unloadingLocation || "—")}</p>` : ""}
        </div>

        <dl class="cust-trip-specs filled-box-grid">
          <div class="filled-field-box"><dt>Truck Size</dt><dd class="tabular-mono">${escapeHtml(sizeText(trip))}</dd></div>
          <div class="filled-field-box"><dt>Body Type</dt><dd>${escapeHtml(bodyText(trip))}</dd></div>
          <div class="filled-field-box"><dt>Weight</dt><dd class="tabular-mono">${escapeHtml(trip.tonnage != null && trip.tonnage !== "" ? `${trip.tonnage} T` : "—")}</dd></div>
          <div class="filled-field-box"><dt>Distance</dt><dd class="tabular-mono">${escapeHtml(kmText(trip))}</dd></div>
          <div class="filled-field-box"><dt>Est. Time</dt><dd>${escapeHtml(trip.travelTime || "—")}</dd></div>
          <div class="filled-field-box"><dt>Truck Model</dt><dd>${escapeHtml(trip.vehicleName || "Standard")}</dd></div>
        </dl>

        <div class="cust-driver-telemetry">
          <div class="cust-driver-telemetry-head">
            <span class="cust-sub-kicker">Assigned Driver, Vehicle &amp; DL Credentials</span>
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

        <section class="cust-tracking-box" aria-label="Vehicle tracking status">
          <div class="journey-tracker-head">
            <div class="cust-tracking-title-wrap">
              <span class="cust-sub-kicker">Vehicle Tracking Status</span>
              <div class="journey-status-line">${escapeHtml(journey.statusLabel)}</div>
            </div>
            <div class="journey-pct-box tabular-mono">
              <strong>${journey.pct}%</strong>
              <span>completed</span>
            </div>
          </div>

          <div class="journey-bar is-futuristic" role="progressbar" aria-valuenow="${journey.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Trip completion ${journey.pct}%">
            <div class="journey-bar-fill" style="width:${journey.pct}%"></div>
            <span class="journey-truck-dot" style="left:${Math.min(97, Math.max(3, journey.pct))}%" aria-hidden="true">🚚</span>
          </div>

          <div class="journey-endpoints">
            <span>Start: ${escapeHtml(trip.loadingLocation || "Pickup")}</span>
            <span>Destination: ${escapeHtml(trip.unloadingLocation || "Drop")}</span>
          </div>

          ${renderCycleSteps(trip, journey)}

          <div class="cust-live-location filled-field-box">
            ${trip.driverAddress || trip.driverLat != null ? `
              <p class="cust-mappls-addr">
                <span class="live-gps-dot" aria-hidden="true"></span>
                <span><strong>Current Reached Point:</strong> ${escapeHtml(trip.driverAddress || `${trip.driverLat}, ${trip.driverLng}`)}</span>
              </p>
              <p class="cust-mappls-time tabular-mono">
                ${trip.driverLocationUpdatedAtMs ? `Updated ${escapeHtml(formatRelative(trip.driverLocationUpdatedAtMs))} · ${escapeHtml(formatStamp(trip.driverLocationUpdatedAtMs))}` : "Live telemetry synced"}
                ${journey.remainingKm != null && journey.phase !== "reached" ? ` · ~${journey.remainingKm} km remaining` : ""}
              </p>
            ` : `<p class="cust-mappls-wait">Current reached point address and trip completion % will appear here once dispatch updates vehicle movement.</p>`}
            ${checkpoints.length ? `
              <details class="cust-drawer">
                <summary>Checkpoint updates (${checkpoints.length})</summary>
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
              <summary>Live route map</summary>
              <div id="cust-map-${escapeHtml(trip.id)}" class="cust-mini-map" aria-label="Live trip map"></div>
            </details>` : ""}
        </section>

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

// ================= VERIFIED TRUCK PARTNER (DRIVER) PORTAL =================
function listenDriverLeads() {
  stopDriverLeads();
  const list = document.getElementById("driver-trips-list");
  driverLeadsUnsub = onSnapshot(collection(db, "leads"), (snap) => {
    driverRawLeads = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderDriverView(false);
  }, () => {
    if (list) list.innerHTML = `<p class="empty-note">Could not load assigned trips.</p>`;
  });
}

function myDriverTrips() {
  const uid = currentUser?.uid || profile?.uid;
  const phone = digits(profile?.phone);
  const email = cleanEmail(currentUser?.email || profile?.email);

  const byId = new Map();
  driverRawLeads.forEach((l) => {
    const merged = mergeTripRecord(l);
    if (leadStatus(merged) !== "deleted") byId.set(merged.id, merged);
  });
  Object.values(serverState.assignments || {}).forEach((a) => {
    if (!byId.has(a.leadId)) {
      byId.set(a.leadId, mergeTripRecord({ id: a.leadId, ...a }));
    }
  });

  return Array.from(byId.values())
    .filter((trip) => {
      if (leadStatus(trip) === "deleted") return false;
      if (uid && trip.assignedDriverUid && trip.assignedDriverUid === uid) return true;
      if (email && cleanEmail(trip.assignedDriverEmail) === email) return true;
      if (phone && digits(trip.assignedDriverPhone) === phone) return true;
      return false;
    })
    .sort((a, b) => Number(b.assignedAtMs || postedMs(b)) - Number(a.assignedAtMs || postedMs(a)));
}

function stopLiveGpsWatch() {
  if (activeWatchId != null && navigator.geolocation?.clearWatch) {
    navigator.geolocation.clearWatch(activeWatchId);
  }
  if (activeWatchLeadId) {
    const prevId = activeWatchLeadId;
    activeWatchId = null;
    activeWatchLeadId = null;
    persistDriverTracking(prevId, { driverTrackingEnabled: false }).catch(() => {});
  }
  activeWatchId = null;
  activeWatchLeadId = null;
}

async function persistDriverTracking(leadId, patch) {
  try {
    await fetch(`/api/tracking/${encodeURIComponent(leadId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  } catch { /* ignore */ }

  if (currentUser) {
    try {
      await updateDoc(doc(db, "leads", leadId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch {
      /* Server API remains authoritative if Firestore rules reject */
    }
  }
}

async function handleDriverPosition(trip, pos, forceAddress = false) {
  const lat = Number(pos.coords.latitude);
  const lng = Number(pos.coords.longitude);
  const accuracy = Math.round(Number(pos.coords.accuracy || 0));
  const now = Date.now();

  const movedKm = lastGeocodeCoords
    ? (haversineKm(lastGeocodeCoords.lat, lastGeocodeCoords.lng, lat, lng) ?? 0)
    : 999;

  let rev = null;
  if (forceAddress || now - lastGeocodeSentAt > 15000 || movedKm >= 0.08) {
    lastGeocodeSentAt = now;
    lastGeocodeCoords = { lat, lng };
    rev = await reverseGeocode(lat, lng);
  }

  const address = rev?.address || trip.driverAddress || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  const shortPlace = rev?.shortPlace || trip.driverShortPlace || address;
  const journey = computeJourneyProgress(trip, lat, lng, shortPlace);

  const payload = {
    driverLat: lat,
    driverLng: lng,
    driverAddress: address,
    driverShortPlace: shortPlace,
    driverTrackingEnabled: true,
    driverLocationUpdatedAtMs: now,
    tripProgressPct: journey.pct,
    tripPhase: journey.phase,
    tripStatusLabel: journey.statusLabel,
    remainingKm: journey.remainingKm,
  };
  driverGpsStatus.set(trip.id, `GPS live (±${accuracy} m) · ${shortPlace}`);
  await persistDriverTracking(trip.id, payload);
  await fetchServerState();
  renderDriverView(true);
}

function startLiveGpsWatch(trip) {
  if (!navigator.geolocation) {
    driverGpsStatus.set(trip.id, "Location is not supported on this browser.");
    renderDriverView(true);
    return;
  }
  stopLiveGpsWatch();
  activeWatchLeadId = trip.id;
  lastGeocodeSentAt = 0;
  lastGeocodeCoords = null;
  driverGpsStatus.set(trip.id, "Requesting device GPS permission…");
  renderDriverView(true);

  navigator.geolocation.getCurrentPosition(
    (pos) => handleDriverPosition(trip, pos, true),
    (err) => {
      driverGpsStatus.set(trip.id, err?.message || "Allow location access in browser settings to share live tracking.");
      renderDriverView(true);
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
  );

  activeWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      const latest = myDriverTrips().find((t) => t.id === trip.id) || trip;
      handleDriverPosition(latest, pos, false);
    },
    (err) => {
      driverGpsStatus.set(trip.id, err?.message || "GPS signal paused.");
      renderDriverView(true);
    },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 }
  );
}

function renderDriverView(force = false) {
  if (activeRole() !== "driver") return;
  const statsBox = document.getElementById("driver-stats");
  const tabsBox = document.getElementById("driver-trip-tabs");
  const list = document.getElementById("driver-trips-list");
  if (!list) return;

  const trips = myDriverTrips();
  const activeTrips = trips.filter((t) => computeJourneyProgress(t).phase !== "reached");
  const doneTrips = trips.filter((t) => computeJourneyProgress(t).phase === "reached");
  const lrTrips = trips.filter((t) => Boolean(t.lr));
  const sharingCount = activeWatchLeadId ? 1 : trips.filter((t) => t.driverTrackingEnabled && computeJourneyProgress(t).phase !== "reached").length;

  const sig = JSON.stringify([
    driverFilter,
    activeWatchLeadId || "",
    Array.from(driverGpsStatus.entries()),
    trips.map((t) => [t.id, t.driverLocationUpdatedAtMs, t.tripPhase, t.tripProgressPct, t.lr?.sentAtMs || 0]),
  ]);
  if (!force && sig === lastDriverSig) return;
  lastDriverSig = sig;

  if (statsBox) {
    statsBox.innerHTML = `
      <button type="button" class="kpi-card" data-driver-filter="active"><span>Active Booked</span><strong>${activeTrips.length}</strong><small>Ready / in transit</small></button>
      <div class="kpi-card ${sharingCount ? "is-live-kpi" : ""}"><span>Live GPS Sharing</span><strong>${sharingCount}</strong><small>Device location active</small></div>
      <button type="button" class="kpi-card" data-driver-filter="completed"><span>Completed Trips</span><strong>${doneTrips.length}</strong><small>Reached destination</small></button>
      <button type="button" class="kpi-card" data-driver-filter="lr"><span>Trip LRs</span><strong>${lrTrips.length}</strong><small>Issued by dispatch</small></button>`;
  }

  if (tabsBox) {
    const tabs = [
      ["active", `Active booked trips (${activeTrips.length})`],
      ["completed", `Completed trips (${doneTrips.length})`],
      ["lr", `Trip LRs (${lrTrips.length})`],
    ];
    tabsBox.innerHTML = tabs.map(([key, label]) => (
      `<button type="button" class="seg-tab ${driverFilter === key ? "is-active" : ""}" data-driver-filter="${key}" role="tab" aria-selected="${driverFilter === key ? "true" : "false"}">${label}</button>`
    )).join("");
  }

  const visible = driverFilter === "completed"
    ? doneTrips
    : (driverFilter === "lr" ? lrTrips : activeTrips);

  if (!visible.length) {
    list.innerHTML = `<p class="empty-note">No ${driverFilter === "completed" ? "completed" : (driverFilter === "lr" ? "LR-issued" : "active")} trips assigned to your registered email or mobile yet.</p>`;
    return;
  }

  list.innerHTML = visible.map((trip) => {
    const journey = computeJourneyProgress(trip);
    const stage = getTripLifecycle(trip, journey);
    const isSharingHere = activeWatchLeadId === trip.id;
    const siteTel = phoneLink(trip.contactPhone);
    const siteWa = whatsappDirectLink(
      trip.contactPhone,
      `Hello, I am the Verified Truck Partner (${trip.assignedVehicleNumber || ""}) assigned to your load from ${trip.loadingLocation} to ${trip.unloadingLocation}.`
    );
    const gpsMsg = driverGpsStatus.get(trip.id) || "";
    const startedOrBeyond = journey.pct >= 12 || journey.phase === "pickup" || journey.phase === "in_transit";

    return `
      <article class="driver-trip-card ${isSharingHere ? "is-sharing" : ""}" data-driver-trip="${escapeHtml(trip.id)}">
        <header class="cust-trip-head">
          <div class="cust-head-meta">
            <span class="status-tag ${escapeHtml(stage.badgeClass)}">${escapeHtml(stage.label)}</span>
            ${isSharingHere ? `<span class="meta-sep" aria-hidden="true">·</span><span class="status-tag is-transit">Live GPS Streaming</span>` : ""}
            <span class="meta-sep" aria-hidden="true">·</span>
            <span class="user-load-when tabular-mono">Vehicle ${escapeHtml(trip.assignedVehicleNumber || "—")}${trip.assignedDriverDlNumber ? ` · DL ${escapeHtml(trip.assignedDriverDlNumber)}` : ""}</span>
          </div>
          ${trip.quoteAmount != null ? `<div class="cust-quote-chip tabular-mono">Freight ₹${Number(trip.quoteAmount).toLocaleString("en-IN")}</div>` : ""}
        </header>

        <h3 class="cust-trip-route">${escapeHtml(trip.loadingLocation || "—")} <span>→</span> ${escapeHtml(trip.unloadingLocation || "—")}</h3>
        ${renderCycleSteps(trip, journey)}

        <div class="driver-site-box">
          <div><span>Loading location</span><strong>${escapeHtml(trip.pickupAddress || trip.loadingLocation || "—")}</strong></div>
          <div><span>Unloading location</span><strong>${escapeHtml(trip.dropAddress || trip.unloadingLocation || "—")}</strong></div>
          <div><span>Site contact</span><strong class="tabular-mono">${escapeHtml(trip.contactPhone || "—")}${trip.customerName ? ` (${escapeHtml(trip.customerName)})` : ""}</strong></div>
        </div>

        <dl class="cust-trip-specs">
          <div><dt>Size</dt><dd class="tabular-mono">${escapeHtml(sizeText(trip))}</dd></div>
          <div><dt>Body</dt><dd>${escapeHtml(bodyText(trip))}</dd></div>
          <div><dt>Weight</dt><dd class="tabular-mono">${escapeHtml(trip.tonnage != null && trip.tonnage !== "" ? `${trip.tonnage} T` : "—")}</dd></div>
          <div><dt>Distance</dt><dd class="tabular-mono">${escapeHtml(kmText(trip))}</dd></div>
          <div><dt>Est. Time</dt><dd>${escapeHtml(trip.travelTime || "—")}</dd></div>
          <div><dt>LR Status</dt><dd class="tabular-mono">${trip.lr ? `#${escapeHtml(trip.lr.lrNo)}` : "Pending"}</dd></div>
        </dl>

        <div class="driver-gps-box">
          <div class="journey-tracker-head">
            <span class="journey-status-line">${escapeHtml(journey.statusLabel)}</span>
            <div class="journey-pct-box tabular-mono"><strong>${journey.pct}%</strong><span>completed</span></div>
          </div>
          <div class="journey-bar is-futuristic">
            <div class="journey-bar-fill" style="width:${journey.pct}%"></div>
            <span class="journey-truck-dot" style="left:${Math.min(97, Math.max(3, journey.pct))}%" aria-hidden="true">🚚</span>
          </div>
          <p class="driver-gps-note">
            ${trip.driverAddress ? `Current reached point: <strong>${escapeHtml(trip.driverAddress)}</strong>` : "Grant device location permission below to share live GPS tracking with the load poster."}
          </p>
          ${gpsMsg ? `<p class="driver-gps-status">${escapeHtml(gpsMsg)}</p>` : ""}

          <div class="driver-trip-actions">
            ${journey.phase !== "reached" ? (
              isSharingHere
                ? `<button type="button" class="admin-action-btn is-danger" data-driver-action="stop-gps" data-id="${escapeHtml(trip.id)}">Stop live location</button>`
                : `<button type="button" class="admin-action-btn is-book" data-driver-action="start-gps" data-id="${escapeHtml(trip.id)}">Allow &amp; share live location</button>`
            ) : ""}
            ${!startedOrBeyond && journey.phase !== "reached"
              ? `<button type="button" class="admin-action-btn is-call" data-driver-action="start-trip" data-id="${escapeHtml(trip.id)}">Start trip (Loaded)</button>`
              : ""}
            ${journey.phase !== "reached"
              ? `<button type="button" class="admin-action-btn is-followup" data-driver-action="mark-reached" data-id="${escapeHtml(trip.id)}">Mark reached destination</button>`
              : ""}
            ${siteTel ? `<a class="admin-action-btn is-call" href="${escapeHtml(siteTel)}">Call site ${escapeHtml(trip.contactPhone)}</a>` : ""}
            ${siteWa ? `<a class="admin-action-btn is-wa" href="${escapeHtml(siteWa)}" target="_blank" rel="noopener noreferrer">WhatsApp site</a>` : ""}
            ${trip.lr ? `<button type="button" class="admin-action-btn is-lr" data-driver-action="view-lr" data-id="${escapeHtml(trip.id)}">View Official LR</button>` : ""}
          </div>
        </div>
      </article>`;
  }).join("");
}

document.getElementById("driver-dashboard")?.addEventListener("click", async (e) => {
  const tabBtn = e.target.closest("[data-driver-filter]");
  if (tabBtn) {
    driverFilter = tabBtn.dataset.driverFilter || "active";
    renderDriverView(true);
    return;
  }
  const btn = e.target.closest("[data-driver-action]");
  if (!btn) return;
  const action = btn.dataset.driverAction;
  const id = btn.dataset.id;
  const trip = myDriverTrips().find((t) => t.id === id);
  if (!trip) return;

  if (action === "start-gps") {
    startLiveGpsWatch(trip);
    return;
  }
  if (action === "stop-gps") {
    stopLiveGpsWatch();
    driverGpsStatus.set(id, "Live sharing paused.");
    renderDriverView(true);
    return;
  }
  if (action === "start-trip") {
    btn.disabled = true;
    await persistDriverTracking(id, {
      tripPhase: "pickup",
      tripProgressPct: Math.max(15, Number(trip.tripProgressPct || 15)),
      tripStatusLabel: `Loaded at ${trip.loadingLocation || "pickup"} — trip started`,
    });
    await fetchServerState();
    startLiveGpsWatch(trip);
    renderDriverView(true);
    return;
  }
  if (action === "mark-reached") {
    btn.disabled = true;
    stopLiveGpsWatch();
    await persistDriverTracking(id, {
      tripPhase: "reached",
      tripProgressPct: 100,
      remainingKm: 0,
      tripStatusLabel: `Reached destination · ${trip.unloadingLocation || "Unloading point"}`,
      driverTrackingEnabled: false,
    });
    await fetchServerState();
    renderDriverView(true);
    return;
  }
  if (action === "view-lr" && trip.lr) {
    openLrSheetModal(trip.lr);
  }
});

// ================= LR GENERATOR & OFFICIAL NIVINNYA FORMAT =================
function addLrItemRow(item = {}) {
  const tbody = document.getElementById("lr-items-body");
  if (!tbody) return;
  const rowIndex = tbody.children.length + 1;
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input type="text" data-col="srNo" value="${escapeHtml(item.srNo ?? rowIndex)}" /></td>
    <td><input type="text" data-col="description" value="${escapeHtml(item.description || "")}" placeholder="Goods description" /></td>
    <td><input type="text" data-col="packagingType" value="${escapeHtml(item.packagingType || "")}" placeholder="Box / Loose / LxBxH" /></td>
    <td><input type="text" data-col="articles" value="${escapeHtml(item.articles || "")}" placeholder="e.g. 20" /></td>
    <td><input type="text" data-col="weight" value="${escapeHtml(item.weight || "")}" placeholder="e.g. 9 T" /></td>
    <td><input type="text" data-col="freightRate" value="${escapeHtml(item.freightRate || "")}" placeholder="Rate" /></td>
    <td><input type="text" data-col="freightAmount" value="${escapeHtml(item.freightAmount || "")}" placeholder="Amount" /></td>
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
  document.getElementById("lr-mode").value = existing?.transportMode || "By Road";
  document.getElementById("lr-from").value = existing?.from || lead.loadingLocation || "";
  document.getElementById("lr-to").value = existing?.to || lead.unloadingLocation || "";
  document.getElementById("lr-delivery-type").value = existing?.deliveryType || "Door Delivery";
  document.getElementById("lr-payment-status").value = existing?.paymentStatus || "To Be Billed";

  document.getElementById("lr-consignor-name").value = existing?.consignor?.name || lead.customerName || "";
  document.getElementById("lr-consignor-gst").value = existing?.consignor?.gstNo || "";
  document.getElementById("lr-consignor-address").value = existing?.consignor?.address || lead.pickupAddress || lead.loadingLocation || "";
  document.getElementById("lr-eway").value = existing?.consignor?.eWayBillNo || "";
  document.getElementById("lr-invoice").value = existing?.consignor?.invoiceNo || "";
  document.getElementById("lr-consignor-phone").value = existing?.consignor?.phoneNo || lead.contactPhone || "";

  document.getElementById("lr-consignee-name").value = existing?.consignee?.name || "";
  document.getElementById("lr-consignee-gst").value = existing?.consignee?.gstNo || "";
  document.getElementById("lr-consignee-phone").value = existing?.consignee?.phoneNo || "";
  document.getElementById("lr-consignee-address").value = existing?.consignee?.address || lead.dropAddress || lead.unloadingLocation || "";

  const tbody = document.getElementById("lr-items-body");
  tbody.innerHTML = "";
  const items = existing?.items?.length ? existing.items : [{
    srNo: "1",
    description: `Commercial goods (${sizeText(lead)} ${bodyText(lead)})`,
    packagingType: bodyText(lead),
    articles: "",
    weight: lead.tonnage != null && lead.tonnage !== "" ? `${lead.tonnage} T` : "",
    freightRate: lead.quoteAmount != null ? `₹${lead.quoteAmount}` : "",
    freightAmount: lead.quoteAmount != null ? `₹${lead.quoteAmount}` : "",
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

  const msg = document.getElementById("lr-form-msg");
  if (msg) msg.hidden = true;
  openModal("lr-modal");
}

document.getElementById("lr-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const leadId = document.getElementById("lr-lead-id").value;
  const loadId = document.getElementById("lr-load-id").value;
  const msg = document.getElementById("lr-form-msg");
  const btn = document.getElementById("lr-save-btn");

  const items = Array.from(document.querySelectorAll("#lr-items-body tr")).map((tr, idx) => ({
    srNo: tr.querySelector('[data-col="srNo"]')?.value.trim() || String(idx + 1),
    description: tr.querySelector('[data-col="description"]')?.value.trim() || "",
    packagingType: tr.querySelector('[data-col="packagingType"]')?.value.trim() || "",
    articles: tr.querySelector('[data-col="articles"]')?.value.trim() || "",
    weight: tr.querySelector('[data-col="weight"]')?.value.trim() || "",
    freightRate: tr.querySelector('[data-col="freightRate"]')?.value.trim() || "",
    freightAmount: tr.querySelector('[data-col="freightAmount"]')?.value.trim() || "",
  }));

  const lr = {
    leadId,
    loadId,
    lrDate: document.getElementById("lr-date").value,
    lrNo: document.getElementById("lr-no").value.trim(),
    vehicleNo: document.getElementById("lr-vehicle-no").value.trim().toUpperCase(),
    transportMode: document.getElementById("lr-mode").value.trim() || "By Road",
    from: document.getElementById("lr-from").value.trim(),
    to: document.getElementById("lr-to").value.trim(),
    deliveryType: document.getElementById("lr-delivery-type").value,
    paymentStatus: document.getElementById("lr-payment-status").value,
    freightToBeBilled: document.getElementById("lr-freight-billed").value.trim() || "Freight To Be Billed",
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
      address: document.getElementById("lr-consignee-address").value.trim(),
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
    const raw = allLeads.find((l) => l.id === leadId) || {};
    await updateDoc(doc(db, "leads", leadId), {
      lr,
      lrNo: lr.lrNo,
      lrSentToCustomer: true,
      lrSentAtMs: lr.sentAtMs,
      updatedAt: serverTimestamp(),
    });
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

function renderLrSheetHtml(lr) {
  const items = Array.isArray(lr.items) && lr.items.length ? lr.items : [{}];
  const minRows = Math.max(4, items.length);
  const rowsHtml = Array.from({ length: minRows }).map((_, idx) => {
    const item = items[idx];
    return `
      <tr>
        <td class="lr-c-center">${escapeHtml(item ? (item.srNo || (idx + 1)) : "")}</td>
        <td>${escapeHtml(item?.description || "")}</td>
        <td>${escapeHtml(item?.packagingType || "")}</td>
        <td class="lr-c-center">${escapeHtml(item?.articles || "")}</td>
        <td class="lr-c-center">${escapeHtml(item?.weight || "")}</td>
        <td class="lr-c-right">${escapeHtml(item?.freightRate || "")}</td>
        ${idx === 0 ? `<td class="lr-billed-cell" rowspan="${minRows}">${escapeHtml(item?.freightAmount || "")}<div class="lr-billed-label">${escapeHtml(lr.freightToBeBilled || "Freight To Be Billed")}</div></td>` : ""}
      </tr>`;
  }).join("");

  return `
    <article class="lr-sheet">
      <div class="lr-sheet-header">
        <div class="lr-brand-block">
          <svg class="lr-brand-mark" viewBox="0 0 64 52" width="54" height="44" aria-hidden="true">
            <path d="M8 42V10h8l14 22V10h8v32h-8L16 20v22H8z" fill="#334155"/>
            <ellipse cx="38" cy="26" rx="18" ry="18" fill="none" stroke="#334155" stroke-width="2.2"/>
            <path d="M22 26h32M38 8v36M26 15c7 4 17 4 24 0M26 37c7-4 17-4 24 0" fill="none" stroke="#475569" stroke-width="1.5"/>
            <path d="M40 26l14-6-6 12-2-4-6-2z" fill="#ca8a04"/>
          </svg>
          <div>
            <div class="lr-brand-name">NIVINNYA</div>
            <div class="lr-brand-sub">TRANSPORT AND LOGISTICS</div>
          </div>
        </div>
        <div class="lr-office-block">
          <strong>Office Address:</strong> 170/7, No 15, 2<sup>nd</sup> Floor,<br />
          JS Building, JS Layout, Sarjapur Road,<br />
          Attibele, Bangalore, Karnataka - 562107
        </div>
        <div class="lr-reg-block">
          <div>Phone No. 9113265599, 6363655596</div>
          <div>nivinnyatransportandlogistics@gmail.com</div>
          <div><strong>GST NO: 29GJUPD9836C1ZL</strong></div>
          <div><strong>UDYAM Reg No: UDYAM-KR-02-0125116</strong></div>
        </div>
      </div>

      <p class="lr-notice">
        <strong>Notice:</strong> Without the consignee’s written permission this consignment will not be delivered, re-routed or rebooked and it should be delivered at the destination. Lorry Receipt will be delivered to the only consignee. Without prior approval, lorry receipt cannot be handover to anyone.
      </p>

      <table class="lr-party-table">
        <tr>
          <td class="lr-party-col">
            <div class="lr-line"><strong>Consignor:</strong> ${escapeHtml(lr.consignor?.name || "")}</div>
            <div class="lr-line"><strong>GST No:</strong> ${escapeHtml(lr.consignor?.gstNo || "")}</div>
            <div class="lr-line lr-addr-box"><strong>Address:</strong> ${escapeHtml(lr.consignor?.address || "")}</div>
            <div class="lr-sub-split">
              <div><strong>E-Way Bill No:</strong> ${escapeHtml(lr.consignor?.eWayBillNo || "")}</div>
              <div><strong>Invoice No:</strong> ${escapeHtml(lr.consignor?.invoiceNo || "")}</div>
              <div><strong>Phone No:</strong> ${escapeHtml(lr.consignor?.phoneNo || "")}</div>
            </div>
          </td>
          <td class="lr-party-col">
            <div class="lr-line"><strong>Consignee:</strong> ${escapeHtml(lr.consignee?.name || "")}</div>
            <div class="lr-line"><strong>GST NO:</strong> ${escapeHtml(lr.consignee?.gstNo || "")}</div>
            <div class="lr-line"><strong>Phone No:</strong> ${escapeHtml(lr.consignee?.phoneNo || "")}</div>
            <div class="lr-line lr-addr-box"><strong>Address:</strong> ${escapeHtml(lr.consignee?.address || "")}</div>
          </td>
          <td class="lr-meta-col">
            <div class="lr-line"><strong>LR Date :</strong> ${escapeHtml(lr.lrDate || "")}</div>
            <div class="lr-line"><strong>LR NO:</strong> ${escapeHtml(lr.lrNo || "")}</div>
            <div class="lr-line"><strong>Vehicle No:</strong> ${escapeHtml(lr.vehicleNo || "")}</div>
            <div class="lr-line"><strong>Transport Mode:</strong> ${escapeHtml(lr.transportMode || "By Road")}</div>
            <div class="lr-line"><strong>From :</strong> ${escapeHtml(lr.from || "")}</div>
            <div class="lr-line"><strong>To :</strong> ${escapeHtml(lr.to || "")}</div>
            <div class="lr-line"><strong>Delivery Type :</strong> ${escapeHtml(lr.deliveryType || "")}</div>
            <div class="lr-line"><strong>Payment Status:</strong> ${escapeHtml(lr.paymentStatus || "")}</div>
          </td>
        </tr>
      </table>

      <table class="lr-items-table">
        <thead>
          <tr>
            <th style="width:7%;">Sr<br/>No.</th>
            <th style="width:33%;">Product / Material Description</th>
            <th style="width:16%;">Packaging Type<br/>(L x B x H)</th>
            <th style="width:11%;">Articles<br/>Packages</th>
            <th style="width:10%;">Weight</th>
            <th style="width:11%;">Freight Rate</th>
            <th style="width:12%;"></th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr class="lr-total-row">
            <td><strong>Total:</strong></td>
            <td></td>
            <td></td>
            <td class="lr-c-center"><strong>${escapeHtml(lr.totals?.articles || "")}</strong></td>
            <td class="lr-c-center"><strong>${escapeHtml(lr.totals?.weight || "")}</strong></td>
            <td class="lr-c-right"><strong>${escapeHtml(lr.totals?.freight || "")}</strong></td>
            <td></td>
          </tr>
        </tbody>
      </table>

      <div class="lr-insurance-line">
        <span><strong>AT Owner’s Risk: Insurance the Customer has stated that</strong></span>
        <span class="lr-check-item"><span class="lr-box">${lr.insured ? "✓" : ""}</span> <strong>He has Insured the Consigment.</strong></span>
        <span class="lr-check-item"><span class="lr-box">${!lr.insured ? "✓" : ""}</span> <strong>He has not Insured the consignment.</strong></span>
      </div>
      <div class="lr-insurance-fields">
        <div><strong>Company</strong> ${escapeHtml(lr.insuranceCompany || "")}</div>
        <div><strong>Amount</strong> ${escapeHtml(lr.insuranceAmount || "")}</div>
        <div><strong>Policy No.</strong> ${escapeHtml(lr.insurancePolicyNo || "")}</div>
      </div>

      <div class="lr-signatures">
        <div><strong>Receiver’s Signature</strong></div>
        <div><strong>For Nivinnya Transport and Logistics</strong></div>
      </div>
    </article>`;
}

function openLrSheetModal(lr) {
  const mount = document.getElementById("lr-sheet-mount");
  if (!mount) return;
  mount.innerHTML = renderLrSheetHtml(lr);
  openModal("lr-view-modal");
}

document.getElementById("lr-print-btn")?.addEventListener("click", () => {
  window.print();
});

completeGoogleRedirect().catch((err) => {
  if (!auth.currentUser && !manualSession) {
    paintLoggedOutGate();
    showGateError(err);
  }
});

if (!manualSession) {
  paintLoggedOutGate();
} else {
  profile = manualSession;
  renderShell(true);
  showApp();
}
