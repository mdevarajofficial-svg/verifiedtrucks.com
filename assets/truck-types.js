const FLEET_CATALOG = [
  { name: "Tata Ace Mini Truck", feet: "7", payload: "0.75 T", body: "open", img: "/assets/vehicles/ace-open.png", use: "Shop stock, local & short-haul goods" },
  { name: "Tata Ace Closed", feet: "7", payload: "0.75 T", body: "container", img: "/assets/vehicles/ace-container.png", use: "Cartons, fragile & rain-safe city loads" },
  { name: "Tata Intra / Bolero Pickup", feet: "8", payload: "1.5 T", body: "open", img: "/assets/vehicles/intra-open.png", use: "Hardware, appliances & light industrial" },
  { name: "Ashok Leyland Dost Closed", feet: "8", payload: "1.5 T", body: "container", img: "/assets/vehicles/dost-container.png", use: "FMCG, garments & sealed retail boxes" },
  { name: "Tata Intra V70 Open", feet: "10", payload: "2.0 T", body: "open", img: "/assets/vehicles/v70-open.png", use: "Machinery parts & wholesale supply" },
  { name: "Bada Dost Container", feet: "10", payload: "2.0 T", body: "container", img: "/assets/vehicles/bada-dost-container.png", use: "Weather-sensitive B2B replenishment" },
  { name: "Eicher Pro 2049XP", feet: "12", payload: "2.5 T", body: "container", img: "/assets/vehicles/eicher-2049xp-container.png", use: "Regional hubs & commercial goods" },
  { name: "Tata 407 Open", feet: "14", payload: "4.0 T", body: "open", img: "/assets/vehicles/tata-407-open.png", use: "Factory dispatch & construction supply" },
  { name: "Tata 407 / Eicher Closed", feet: "14", payload: "4.0 T", body: "container", img: "/assets/vehicles/tata-407-container.png", use: "Most popular PTL & FTL intercity truck" },
  { name: "Tata 1109 / Eicher 2059", feet: "17", payload: "6.0 T", body: "container", img: "/assets/vehicles/eicher-mid-container.png", use: "Interstate pallets, electronics & retail" },
  { name: "Tata LPT 20–24 ft Open", feet: "20", payload: "9.0 T", body: "open", img: "/assets/truck-open-medium.png", use: "Steel, pipes & heavy industrial cargo" },
  { name: "Tata LPT 20–24 ft Closed", feet: "20", payload: "9.0 T", body: "container", img: "/assets/truck-container-medium.png", use: "Long-haul sealed commercial loads" },
  { name: "32 ft Multi-Axle Open", feet: "32", payload: "15.0 T", body: "open", img: "/assets/truck-open-large.png", use: "Oversized industrial & machinery freight" },
  { name: "32 ft Multi-Axle Container", feet: "32", payload: "15.0 T", body: "container", img: "/assets/truck-container-large.png", use: "Pan-India FMCG, auto & corporate cargo" },
];

const grid = document.getElementById("vt-fleet-grid");

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderFleet(filter = "all") {
  if (!grid) return;
  document.querySelectorAll("[data-fleet-filter]").forEach((btn) => {
    const active = btn.dataset.fleetFilter === filter;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });

  const list = filter === "all"
    ? FLEET_CATALOG
    : FLEET_CATALOG.filter((item) => item.body === filter);

  grid.innerHTML = list.map((item) => {
    const bodyLabel = item.body === "open" ? "Open Body" : "Closed Container";
    const ptlHref = `/?mode=ptl&feet=${item.feet}&body=${item.body}#quote`;
    const ftlHref = `/?mode=ftl&feet=${item.feet}&body=${item.body}#quote`;
    return `
      <article class="vt-fleet-card">
        <div class="vt-fleet-visual">
          <img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.name)} (${escapeHtml(item.feet)} ft ${bodyLabel})" loading="lazy" referrerpolicy="no-referrer" />
        </div>
        <div class="vt-fleet-body">
          <span class="vt-fleet-meta">${escapeHtml(item.feet)} ft · ${escapeHtml(item.payload)} · ${bodyLabel}</span>
          <h3>${escapeHtml(item.name)}</h3>
          <p class="vt-section-sub" style="margin:0;font-size:0.9rem;">${escapeHtml(item.use)}</p>
          <div class="vt-fleet-actions">
            <a class="vt-btn-lime" href="${ptlHref}" style="padding:9px 8px;font-size:0.82rem;">PTL 50% Off</a>
            <a class="vt-btn-navy" href="${ftlHref}" style="padding:9px 8px;font-size:0.82rem;">Book FTL</a>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

document.querySelectorAll("[data-fleet-filter]").forEach((btn) => {
  btn.addEventListener("click", () => renderFleet(btn.dataset.fleetFilter));
});

renderFleet("all");
