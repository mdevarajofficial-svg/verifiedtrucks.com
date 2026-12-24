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
