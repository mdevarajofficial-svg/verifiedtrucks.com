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

const SEEN_KEY = "vt_admin_seen_ms";
const FRESH_WINDOW_MS = 24 * 60 * 60 * 1000;

let currentUser = null;
let profile = null;
let adminUnsub = null;
let myLeadsUnsub = null;
let allLeads = [];
let adminFilter = "all";
let initialSnapshotDone = false;
const knownLeadIds = new Set();
const liveNotifiedIds = new Set();
const confirmDeleteIds = new Set();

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

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function paintLoggedOutGate() {
  showGate("Sign in", "Continue with Google to open your dashboard. Load parties see their posts. Admin sees fresh lead notifications and actions.");
}

function showGateError(err) {
  gateErr.hidden = false;
  gateErr.className = "form-message error";
  gateErr.textContent = err?.friendlyMessage || explainAuthError(err) || "Google sign-in failed.";
}

googleBtn.addEventListener("click", async () => {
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

signOutBtn.addEventListener("click", () => signOutUser());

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
    renderShell();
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

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (!user) {
    stopAdmin();
    stopMyLeads();
    paintLoggedOutGate();
    return;
  }

  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    if (!snap.exists()) {
      await mergeProfile(user.uid, {
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
      });
    }
    profile = (await getDoc(doc(db, "users", user.uid))).data() || {};
    renderShell();
    showApp();
  } catch (err) {
    showGate("Could not open profile", explainAuthError(err));
    showGateError(err);
  }
});

async function mergeProfile(uid, extra) {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  const prev = snap.exists() ? snap.data() : {};
  const locked = detailsAreLocked(prev) || prev.detailsLocked === true;
  const next = {
    email: extra.email || prev.email || "",
    displayName: extra.displayName || prev.displayName || "",
    photoURL: extra.photoURL || prev.photoURL || "",
    updatedAt: serverTimestamp(),
  };
  if (!prev.createdAt) next.createdAt = serverTimestamp();
  if (extra.role) next.role = extra.role;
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
}

function renderShell() {
  const admin = isAdminUser(currentUser, profile);
  const locked = detailsAreLocked(profile) || profile.detailsLocked === true;
  const name = profile.name || currentUser.displayName || "Account";
  document.getElementById("profile-name").textContent = admin ? "Admin dashboard" : `Hi, ${name.split(" ")[0]}`;
  document.getElementById("profile-role").textContent = admin ? "Admin" : "Load party";
  document.getElementById("profile-email").textContent = currentUser.email || profile.email || "";
  const avatar = document.getElementById("profile-avatar");
  const photo = profile.photoURL || currentUser.photoURL || "";
  if (photo) {
    avatar.hidden = false;
    avatar.src = photo;
    avatar.alt = name;
  } else {
    avatar.hidden = true;
    avatar.removeAttribute("src");
  }

  const userDash = document.getElementById("user-dashboard");
  const adminPanel = document.getElementById("admin-panel");
  if (userDash) userDash.hidden = admin;
  if (adminPanel) adminPanel.hidden = !admin;

  paintDetailsForm(locked);
  if (admin) {
    stopMyLeads();
    syncNotifButton();
    listenAdmin();
  } else {
    stopAdmin();
    listenMyLeads();
  }
}

function paintDetailsForm(locked) {
  const form = document.getElementById("details-form");
  const box = document.getElementById("profile-details");
  const hint = document.getElementById("details-hint");
  const nameInput = document.getElementById("profile-fullname");
  const phoneInput = document.getElementById("profile-phone");
  if (locked) {
    if (form) form.hidden = true;
    if (hint) hint.textContent = "Name and mobile are locked on this account.";
    if (box) {
      box.hidden = false;
      box.innerHTML = `
        <div class="locked-grid">
          <div><span>Name</span><strong>${escapeHtml(profile.name || "—")}</strong></div>
          <div><span>Mobile</span><strong>${escapeHtml(profile.phone || "—")}</strong></div>
        </div>`;
    }
    return;
  }
  if (form) form.hidden = false;
  if (box) box.hidden = true;
  if (hint) {
    hint.textContent = "Fill your name and 10-digit mobile once. After you save, these cannot be changed.";
  }
  if (nameInput) nameInput.value = profile.name || currentUser.displayName || "";
  if (phoneInput) phoneInput.value = profile.phone || "";
}

document.getElementById("details-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("details-message");
  const name = document.getElementById("profile-fullname")?.value.trim() || "";
  const phone = digits(document.getElementById("profile-phone")?.value);
  const showMsg = (text, type) => {
    if (!msg) return;
    msg.hidden = false;
    msg.className = `form-message ${type || ""}`;
    msg.textContent = text;
  };
  if (!currentUser) return;
  if (detailsAreLocked(profile) || profile.detailsLocked) {
    showMsg("Name and mobile are already locked.", "error");
    return;
  }
  if (name.length < 2) {
    showMsg("Enter your name.", "error");
    return;
  }
  if (!/^\d{10}$/.test(phone)) {
    showMsg("Enter a 10-digit mobile number.", "error");
    return;
  }
  try {
    await mergeProfile(currentUser.uid, { name, phone, detailsLocked: true });
    profile = { ...profile, name, phone, detailsLocked: true };
    showMsg("Details saved. They cannot be edited later.", "success");
    renderShell();
  } catch (err) {
    showMsg(err?.message || "Could not save details.", "error");
  }
});

function postedMs(row) {
  if (Number.isFinite(row?.createdAtMs)) return row.createdAtMs;
  if (row?.createdAt?.toMillis) return row.createdAt.toMillis();
  if (Number.isFinite(row?.createdAt?.seconds)) return row.createdAt.seconds * 1000;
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
  try {
    return Number(localStorage.getItem(SEEN_KEY) || 0);
  } catch {
    return 0;
  }
}

function setSeenMs(ms) {
  try {
    localStorage.setItem(SEEN_KEY, String(ms));
  } catch {
    /* ignore */
  }
}

function phoneLink(phone) {
  const d = digits(phone);
  if (!d) return "";
  return d.length === 10 ? `tel:+91${d}` : `tel:${d}`;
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
  const d = digits(lead.contactPhone);
  if (!d) return "";
  const waNumber = d.length === 10 ? `91${d}` : d;
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(buildWhatsAppConfirmText(lead))}`;
}

function leadNotes(lead) {
  const list = Array.isArray(lead.notes) ? lead.notes.slice() : [];
  if (!list.length && lead.adminNote) {
    list.push({
      text: lead.adminNote,
      by: "",
      createdAtMs: postedMs(lead),
    });
  }
  return list.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
}

function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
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
  } catch {
    /* ignore audio restrictions */
  }
}

function fireDesktopNotification(lead) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const title = `Fresh lead: ${lead.loadingLocation || "?"} → ${lead.unloadingLocation || "?"}`;
    const body = `${sizeText(lead)} · ${bodyText(lead)} · ${lead.vehicleName || "Truck"} · ${lead.tonnage || "?"} T · ${lead.contactPhone || "No phone"}`;
    const n = new Notification(title, {
      body,
      icon: "/assets/logo-128.png",
      tag: `lead-${lead.id}`,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    /* ignore */
  }
}

function syncNotifButton() {
  const btn = document.getElementById("admin-notif-toggle");
  if (!btn) return;
  if (typeof Notification === "undefined") {
    btn.hidden = true;
    return;
  }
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
  if (Notification.permission === "default") {
    await Notification.requestPermission();
  }
  syncNotifButton();
});

document.getElementById("admin-mark-seen")?.addEventListener("click", () => {
  setSeenMs(Date.now());
  liveNotifiedIds.clear();
  renderAdminView();
});

function stopAdmin() {
  if (adminUnsub) adminUnsub();
  adminUnsub = null;
  initialSnapshotDone = false;
  knownLeadIds.clear();
  liveNotifiedIds.clear();
  confirmDeleteIds.clear();
  allLeads = [];
}

function stopMyLeads() {
  if (myLeadsUnsub) myLeadsUnsub();
  myLeadsUnsub = null;
}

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

    renderAdminView();

    if (newFreshArrivals.length) {
      playNotificationChime();
      newFreshArrivals.forEach((lead) => fireDesktopNotification(lead));
    }
  }, (err) => {
    if (board) board.innerHTML = `<p class="form-message error">${escapeHtml(err.message)}</p>`;
  });
}

function renderStatusBadge(status) {
  if (status === "booked") return `<span class="lead-badge is-booked">Booked</span>`;
  if (status === "follow_up") return `<span class="lead-badge is-followup">Follow up</span>`;
  return `<span class="lead-badge is-fresh">Fresh lead</span>`;
}

function renderLeadCard(lead, { isNotif = false } = {}) {
  const status = leadStatus(lead);
  const ms = postedMs(lead);
  const stamp = formatStamp(lead.createdAt || lead.createdAtMs);
  const rel = formatRelative(ms);
  const telHref = phoneLink(lead.contactPhone);
  const waHref = whatsappLink(lead);
  const notes = leadNotes(lead);
  const confirmingDelete = confirmDeleteIds.has(lead.id);
  const fullPickup = lead.pickupAddress && lead.pickupAddress !== lead.loadingLocation ? lead.pickupAddress : "";
  const fullDrop = lead.dropAddress && lead.dropAddress !== lead.unloadingLocation ? lead.dropAddress : "";

  const notesHtml = notes.length
    ? `<ul class="admin-note-list">${notes.map((n) => `
        <li>
          <span class="admin-note-text">${escapeHtml(n.text)}</span>
          <span class="admin-note-meta">${escapeHtml(formatStamp(n.createdAtMs))}</span>
        </li>`).join("")}</ul>`
    : `<p class="admin-note-empty">No notes yet.</p>`;

  return `
    <article class="admin-lead-card ${isNotif ? "is-notif" : ""} is-${status}" data-lead-id="${escapeHtml(lead.id)}">
      <header class="admin-lead-head">
        <div class="admin-lead-head-meta">
          ${renderStatusBadge(status)}
          <span class="admin-lead-time" title="${escapeHtml(stamp)}">${escapeHtml(stamp)}${rel ? ` · ${escapeHtml(rel)}` : ""}</span>
        </div>
        <span class="admin-lead-id">ID: ${escapeHtml(lead.loadId || lead.id)}</span>
      </header>

      <div class="admin-lead-route">
        <h3>${escapeHtml(lead.loadingLocation || "—")} <span>→</span> ${escapeHtml(lead.unloadingLocation || "—")}</h3>
        ${(fullPickup || fullDrop) ? `<p class="admin-lead-addrs">${escapeHtml(fullPickup || lead.loadingLocation || "—")} → ${escapeHtml(fullDrop || lead.unloadingLocation || "—")}</p>` : ""}
      </div>

      <dl class="admin-lead-facts">
        <div><dt>Size</dt><dd>${escapeHtml(sizeText(lead))}</dd></div>
        <div><dt>Body type</dt><dd>${escapeHtml(bodyText(lead))}</dd></div>
        <div><dt>Vehicle</dt><dd>${escapeHtml(lead.vehicleName || "—")}</dd></div>
        <div><dt>Weight</dt><dd>${escapeHtml(lead.tonnage != null && lead.tonnage !== "" ? `${lead.tonnage} T` : "—")}</dd></div>
        <div><dt>Distance</dt><dd>${escapeHtml(kmText(lead))}</dd></div>
        <div><dt>Travel time</dt><dd>${escapeHtml(lead.travelTime || "—")}</dd></div>
        <div><dt>Contact</dt><dd>${escapeHtml(lead.contactPhone || "—")}</dd></div>
        <div><dt>Posted at</dt><dd>${escapeHtml(stamp)}</dd></div>
      </dl>

      <div class="admin-lead-actions">
        ${telHref ? `<a class="admin-action-btn is-call" href="${escapeHtml(telHref)}">Call ${escapeHtml(lead.contactPhone)}</a>` : ""}
        ${waHref ? `<a class="admin-action-btn is-wa" href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer">WhatsApp confirm</a>` : ""}
        ${status !== "booked" ? `<button type="button" class="admin-action-btn is-book" data-action="book" data-id="${escapeHtml(lead.id)}">Mark booked</button>` : `<span class="admin-booked-tag">Confirmed booked</span>`}
        ${status !== "follow_up" && status !== "booked" ? `<button type="button" class="admin-action-btn is-followup" data-action="follow_up" data-id="${escapeHtml(lead.id)}">Follow up</button>` : ""}
        ${confirmingDelete
          ? `<button type="button" class="admin-action-btn is-danger" data-action="delete-confirm" data-id="${escapeHtml(lead.id)}">Confirm delete</button>
             <button type="button" class="admin-action-btn" data-action="delete-cancel" data-id="${escapeHtml(lead.id)}">Cancel</button>`
          : `<button type="button" class="admin-action-btn is-delete" data-action="delete-ask" data-id="${escapeHtml(lead.id)}">Delete</button>`}
      </div>

      <div class="admin-lead-notes">
        <div class="admin-notes-head">Comments &amp; notes</div>
        ${notesHtml}
        <form class="admin-note-form" data-lead-id="${escapeHtml(lead.id)}">
          <input type="text" name="note" maxlength="500" placeholder="Add follow-up comment or note..." aria-label="Add comment or note" />
          <button type="submit" class="admin-action-btn">Save note</button>
        </form>
      </div>
    </article>`;
}

function renderAdminView() {
  const notifBox = document.getElementById("admin-notifications");
  const markSeenBtn = document.getElementById("admin-mark-seen");
  const filterBox = document.getElementById("admin-filters");
  const board = document.getElementById("admin-board");
  if (!board) return;

  const freshNotifs = allLeads.filter(isFreshLead);
  if (markSeenBtn) markSeenBtn.hidden = freshNotifs.length === 0;

  if (notifBox) {
    if (freshNotifs.length) {
      notifBox.hidden = false;
      notifBox.innerHTML = `
        <div class="admin-notif-head">
          <span class="admin-notif-dot" aria-hidden="true"></span>
          <h3>Fresh lead notifications (${freshNotifs.length})</h3>
        </div>
        <div class="admin-notif-list">
          ${freshNotifs.map((lead) => renderLeadCard(lead, { isNotif: true })).join("")}
        </div>`;
    } else {
      notifBox.hidden = true;
      notifBox.innerHTML = "";
    }
  }

  const counts = {
    all: allLeads.length,
    searching: allLeads.filter((l) => leadStatus(l) === "searching").length,
    follow_up: allLeads.filter((l) => leadStatus(l) === "follow_up").length,
    booked: allLeads.filter((l) => leadStatus(l) === "booked").length,
  };

  if (filterBox) {
    const tabs = [
      ["all", `All (${counts.all})`],
      ["searching", `Fresh (${counts.searching})`],
      ["follow_up", `Follow up (${counts.follow_up})`],
      ["booked", `Booked (${counts.booked})`],
    ];
    filterBox.innerHTML = tabs.map(([key, label]) => (
      `<button type="button" class="admin-filter-btn ${adminFilter === key ? "is-active" : ""}" data-filter="${key}" role="tab" aria-selected="${adminFilter === key ? "true" : "false"}">${label}</button>`
    )).join("");
  }

  const visible = adminFilter === "all"
    ? allLeads
    : allLeads.filter((l) => leadStatus(l) === adminFilter);

  if (!visible.length) {
    board.innerHTML = `<p class="empty-note">No leads in this view yet.</p>`;
    return;
  }

  board.innerHTML = `<div class="admin-cards-grid">${visible.map((lead) => renderLeadCard(lead)).join("")}</div>`;
}

async function handleAdminAction(action, id) {
  const lead = allLeads.find((l) => l.id === id);
  if (!lead) return;

  if (action === "delete-ask") {
    confirmDeleteIds.add(id);
    renderAdminView();
    return;
  }
  if (action === "delete-cancel") {
    confirmDeleteIds.delete(id);
    renderAdminView();
    return;
  }
  if (action === "delete-confirm") {
    confirmDeleteIds.delete(id);
    liveNotifiedIds.delete(id);
    try {
      await deleteDoc(doc(db, "leads", id));
      if (lead.loadId) {
        await deleteDoc(doc(db, "loads", lead.loadId)).catch(() => {});
      }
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
    return;
  }
  if (action === "follow_up") {
    liveNotifiedIds.delete(id);
    await updateDoc(doc(db, "leads", id), {
      status: "follow_up",
      followUpAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

document.getElementById("admin-panel")?.addEventListener("click", async (e) => {
  const filterBtn = e.target.closest("[data-filter]");
  if (filterBtn) {
    adminFilter = filterBtn.dataset.filter || "all";
    renderAdminView();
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
    console.error(err);
  } finally {
    actionBtn.disabled = false;
  }
});

document.getElementById("admin-panel")?.addEventListener("submit", async (e) => {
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
    console.error(err);
  } finally {
    if (submit) submit.disabled = false;
  }
});

function listenMyLeads() {
  stopMyLeads();
  const list = document.getElementById("my-leads");
  myLeadsUnsub = onSnapshot(collection(db, "leads"), (snap) => {
    const uid = currentUser?.uid;
    const phone = digits(profile?.phone);
    const mine = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((lead) => leadStatus(lead) !== "deleted")
      .filter((lead) => {
        if (uid && (lead.posterUid === uid || lead.customerUid === uid)) return true;
        if (phone && digits(lead.contactPhone) === phone) return true;
        return false;
      })
      .sort((a, b) => postedMs(b) - postedMs(a));
    paintMyLeads(mine);
  }, () => {
    if (list) list.innerHTML = `<p class="empty-note">Could not load your posts.</p>`;
  });
}

function paintMyLeads(rows) {
  const list = document.getElementById("my-leads");
  if (!list) return;
  if (!rows.length) {
    list.innerHTML = `<p class="empty-note">No loads posted on this account yet. Use Book truck on the home page.</p>`;
    return;
  }
  list.innerHTML = rows.map((lead) => `
    <article class="user-load-card">
      <p class="user-load-when">${escapeHtml(formatStamp(lead.createdAt || lead.createdAtMs))}</p>
      <h3>${escapeHtml(lead.loadingLocation || "—")} <span>→</span> ${escapeHtml(lead.unloadingLocation || "—")}</h3>
      <dl>
        <div><dt>Size</dt><dd>${escapeHtml(sizeText(lead))}</dd></div>
        <div><dt>Weight</dt><dd>${escapeHtml(lead.tonnage != null ? `${lead.tonnage} T` : "—")}</dd></div>
        <div><dt>Distance</dt><dd>${escapeHtml(kmText(lead))}</dd></div>
      </dl>
    </article>`).join("");
}

completeGoogleRedirect().catch((err) => {
  if (!auth.currentUser) {
    paintLoggedOutGate();
    showGateError(err);
  }
});

paintLoggedOutGate();
