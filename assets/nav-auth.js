import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
import { auth } from "/assets/firebase.js";
import { setProfileMode } from "/assets/i18n.js?v=lmpro3";

onAuthStateChanged(auth, (user) => {
  setProfileMode(Boolean(user));
});
