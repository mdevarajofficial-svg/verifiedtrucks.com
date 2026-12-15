import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
import { auth } from "/assets/firebase.js";
import { setProfileMode } from "/assets/i18n.js?v=home5";

function hasManualSession() {
  try {
    return Boolean(localStorage.getItem("vt_manual_session_v1"));
  } catch {
    return false;
  }
}

function syncNav() {
  setProfileMode(Boolean(auth.currentUser) || hasManualSession());
}

syncNav();
window.addEventListener("vt-auth-changed", syncNav);

onAuthStateChanged(auth, () => {
  syncNav();
});
