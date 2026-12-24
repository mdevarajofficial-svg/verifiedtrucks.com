import { STATES, POPULAR_ROUTES } from "/assets/routes-data.js";

const statesRoot = document.getElementById("states-grid");
const popularRoot = document.getElementById("popular-routes");
const searchInput = document.getElementById("route-search");

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function slug(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function renderPopular(filter = "") {
  if (!popularRoot) return;
  const q = filter.trim().toLowerCase();
  const list = q
    ? POPULAR_ROUTES.filter(([a, b]) => a.toLowerCase().includes(q) || b.toLowerCase().includes(q))
    : POPULAR_ROUTES;

  if (!list.length) {
    popularRoot.innerHTML = `<p class="vt-table-note">No preset route matched "${escapeHtml(filter)}". You can still type any city directly in the homepage booking form.</p>`;
    return;
  }

  popularRoot.innerHTML = list.map(([from, to]) => {
    const href = `/?mode=ptl&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}#quote`;
    return `<a class="vt-route-card" href="${href}">
      <strong>${escapeHtml(from)} → ${escapeHtml(to)}</strong>
      <span>PTL 50% OFF</span>
    </a>`;
  }).join("");
}

function renderStates(filter = "") {
  if (!statesRoot) return;
  const q = filter.trim().toLowerCase();
  const list = q
    ? STATES.map((st) => {
      const stateMatch = st.name.toLowerCase().includes(q);
      const cities = stateMatch ? st.cities : st.cities.filter((c) => c.toLowerCase().includes(q));
      return cities.length ? { ...st, cities } : null;
    }).filter(Boolean)
    : STATES;

  if (!list.length) {
    statesRoot.innerHTML = `<p class="vt-table-note">No state or city matched "${escapeHtml(filter)}". Every Indian pincode is supported on the booking form.</p>`;
    return;
  }

  statesRoot.innerHTML = list.map((st) => `
    <article class="vt-state-card" id="${slug(st.name)}">
      <div class="vt-state-head">
        <h3>${escapeHtml(st.name)}</h3>
        <a class="vt-section-link" href="/?mode=ptl&from=${encodeURIComponent(st.cities[0] || st.name)}#quote">Book PTL</a>
      </div>
      <ul class="vt-city-links">
        ${st.cities.map((c) => `<li><a href="/?mode=ptl&from=${encodeURIComponent(c)}#quote">${escapeHtml(c)}</a></li>`).join("")}
      </ul>
    </article>
  `).join("");
}

renderPopular();
renderStates();

searchInput?.addEventListener("input", () => {
  const val = searchInput.value;
  renderPopular(val);
  renderStates(val);
});
