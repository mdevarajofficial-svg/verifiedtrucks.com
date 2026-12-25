import {
  INDIAN_STATES,
  amountInWordsINR,
  escapeHtml,
  formatDateShort,
  formatINR,
  invoiceStatusMeta,
  isInvoiceOverdue,
  renderGstInvoiceSheetHtml,
  safeImgSrc,
  safeUpiHref,
  stateNameByCode,
} from "./gst-shared.js";
import { resizeLogoFileToDataUrl, runPdfButtonDownload, sanitizeLogoInput } from "./pdf-export.js";

let _getIdToken = async () => "";
let _getLeads = () => [];
let _onCountChange = () => {};

let billingTab = "invoices"; // invoices | settings
let statusFilter = "all";    // all | unpaid | partial | paid | overdue
let searchQuery = "";
let settings = null;
let invoices = [];
let loadedOnce = false;
let loading = false;
let loadError = "";
let confirmDeleteId = "";
let activeInvoiceId = "";
let activeQrCache = new Map(); // id -> { upiLink, upiQrDataUrl, bal }
let mounted = false;

function digits(v) {
  return String(v || "").replace(/\D/g, "");
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(baseIso, days) {
  const d = new Date(`${baseIso || todayIso()}T00:00:00`);
  if (Number.isNaN(d.getTime())) return todayIso();
  d.setDate(d.getDate() + Math.max(0, Number(days) || 0));
  return d.toISOString().slice(0, 10);
}

function stateOptionsHtml(selectedCode = "") {
  const sc = String(selectedCode || "").padStart(2, "0");
  return `<option value="">Select state</option>` + INDIAN_STATES.map(([code, name]) => (
    `<option value="${escapeHtml(code)}" ${sc === code ? "selected" : ""}>${escapeHtml(code)} — ${escapeHtml(name)}</option>`
  )).join("");
}

function shareUrlFor(inv) {
  if (!inv?.id || !inv?.shareToken) return "";
  return `${window.location.origin}/invoice.html?id=${encodeURIComponent(inv.id)}&token=${encodeURIComponent(inv.shareToken)}`;
}

function buildWhatsAppInvoiceMsg(inv) {
  const sellerName = inv.seller?.companyName || settings?.companyName || "Verified Trucks";
  const link = shareUrlFor(inv);
  const lines = [
    `Hello ${inv.customer?.contactName || inv.customer?.name || ""},`,
    `Here is your GST Tax Invoice from *${sellerName}*:`,
    `• Invoice No: *${inv.invoiceNo}*`,
    `• Date: ${formatDateShort(inv.invoiceDate)}`,
    inv.routeFrom || inv.routeTo ? `• Route: ${inv.routeFrom || "—"} → ${inv.routeTo || "—"}` : "",
    inv.vehicleNo ? `• Vehicle: ${inv.vehicleNo}` : "",
    inv.lrNo ? `• LR No: ${inv.lrNo}` : "",
    `• Total Amount: *${formatINR(inv.grandTotal)}*`,
    inv.paidAmount > 0 ? `• Paid: ${formatINR(inv.paidAmount)}` : "",
    inv.balanceDue > 0.01 ? `• Balance Due: *${formatINR(inv.balanceDue)}*` : `• Status: *PAID*`,
    inv.dueDate && inv.balanceDue > 0.01 ? `• Due Date: ${formatDateShort(inv.dueDate)}` : "",
    inv.seller?.upiId && inv.balanceDue > 0.01 ? `• UPI ID: ${inv.seller.upiId}` : "",
    link ? `\nView / Pay Invoice:\n${link}` : "",
    "\nThank you for your business!",
  ].filter(Boolean);
  return lines.join("\n");
}

function whatsappInvoiceHref(inv) {
  const num = digits(inv.customer?.phone).slice(-10);
  const msg = buildWhatsAppInvoiceMsg(inv);
  if (num.length === 10) return `https://wa.me/91${num}?text=${encodeURIComponent(msg)}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

async function apiFetch(url, options = {}) {
  const token = await _getIdToken();
  if (!token) {
    throw new Error("Admin session required. Please sign in with Google again.");
  }
  const headers = {
    ...(options.headers || {}),
    Authorization: `Bearer ${token}`,
  };
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function initGstBilling({ getIdToken, getLeads, onCountChange }) {
  _getIdToken = getIdToken;
  _getLeads = getLeads;
  _onCountChange = onCountChange || (() => {});
  if (mounted) return;
  mounted = true;
  wireModalListeners();
}

export function getInvoicesCount() {
  return invoices.length;
}

export function getSellerSettings() {
  return settings || null;
}

export async function saveDefaultSellerLogo(logoUrl) {
  if (!settings?.companyName) return null;
  const cleanLogo = sanitizeLogoInput(logoUrl);
  const res = await apiFetch("/api/billing/settings", {
    method: "POST",
    body: JSON.stringify({ ...settings, logoUrl: cleanLogo }),
  });
  if (res.settings) settings = res.settings;
  return settings;
}

export async function ensureBillingLoaded(force = false) {
  if (loading) return;
  if (loadedOnce && !force) return;
  loading = true;
  loadError = "";
  try {
    const data = await apiFetch("/api/billing/invoices");
    invoices = Array.isArray(data.invoices) ? data.invoices : [];
    settings = data.settings || null;
    loadedOnce = true;
    _onCountChange(invoices.length);
  } catch (err) {
    loadError = err?.message || "Could not load GST billing data.";
  } finally {
    loading = false;
  }
}

function showToast(text, type = "success") {
  let box = document.getElementById("gst-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "gst-toast";
    box.className = "gst-toast no-print";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = text;
  box.className = `gst-toast is-${type} is-visible no-print`;
  clearTimeout(box._t);
  box._t = setTimeout(() => box.classList.remove("is-visible"), 3200);
}

async function copyText(text, label = "Copied to clipboard") {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label, "success");
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast(label, "success");
  }
}

function billingStats() {
  let totalBilled = 0;
  let totalCollected = 0;
  let totalPending = 0;
  let overdueCount = 0;
  let overdueAmt = 0;
  invoices.forEach((inv) => {
    totalBilled += Number(inv.grandTotal || 0);
    totalCollected += Number(inv.paidAmount || 0);
    totalPending += Number(inv.balanceDue || 0);
    if (isInvoiceOverdue(inv)) {
      overdueCount += 1;
      overdueAmt += Number(inv.balanceDue || 0);
    }
  });
  return {
    totalBilled: round2(totalBilled),
    totalCollected: round2(totalCollected),
    totalPending: round2(totalPending),
    overdueCount,
    overdueAmt: round2(overdueAmt),
  };
}

function matchesBillingSearch(inv) {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return true;
  return [
    inv.invoiceNo,
    inv.customer?.name,
    inv.customer?.gstin,
    inv.customer?.phone,
    inv.customer?.email,
    inv.lrNo,
    inv.vehicleNo,
    inv.routeFrom,
    inv.routeTo,
  ].filter(Boolean).join(" ").toLowerCase().includes(q);
}

export async function renderBillingSection(container) {
  if (!container) return;
  if (!loadedOnce && !loading) {
    container.innerHTML = `<div class="empty-note">Loading GST Billing workspace…</div>`;
    await ensureBillingLoaded(false);
  }
  if (loadError) {
    container.innerHTML = `
      <div class="pf-card">
        <p class="form-message error">${escapeHtml(loadError)}</p>
        <button type="button" class="admin-action-btn is-book" id="gst-retry-btn" style="margin-top:12px;">Retry</button>
      </div>`;
    document.getElementById("gst-retry-btn")?.addEventListener("click", async () => {
      await ensureBillingLoaded(true);
      renderBillingSection(container);
    });
    return;
  }

  const stats = billingStats();
  const subTabsHtml = `
    <div class="gst-top-bar">
      <div class="gst-subtabs" role="tablist" aria-label="GST billing views">
        <button type="button" class="gst-subtab ${billingTab === "invoices" ? "is-active" : ""}" data-gst-tab="invoices" role="tab">Invoices (${invoices.length})</button>
        <button type="button" class="gst-subtab ${billingTab === "settings" ? "is-active" : ""}" data-gst-tab="settings" role="tab">Company &amp; Bank Settings</button>
      </div>
      <div class="gst-top-actions">
        ${billingTab === "invoices" && invoices.length ? `<button type="button" class="pf-tool-btn" id="gst-export-csv">Export CSV</button>` : ""}
        <button type="button" class="pf-btn-primary" id="gst-new-invoice-btn">+ Create GST Invoice</button>
      </div>
    </div>`;

  const kpiHtml = `
    <div class="gst-kpi-row">
      <div class="gst-kpi">
        <span>Total Billed</span>
        <strong class="tabular-mono">${escapeHtml(formatINR(stats.totalBilled, { decimals: 0 }))}</strong>
        <small>${invoices.length} invoice${invoices.length === 1 ? "" : "s"}</small>
      </div>
      <div class="gst-kpi is-green">
        <span>Collected</span>
        <strong class="tabular-mono">${escapeHtml(formatINR(stats.totalCollected, { decimals: 0 }))}</strong>
        <small>${invoices.filter((i) => i.paymentStatus === "paid").length} fully paid</small>
      </div>
      <div class="gst-kpi is-amber">
        <span>Pending Due</span>
        <strong class="tabular-mono">${escapeHtml(formatINR(stats.totalPending, { decimals: 0 }))}</strong>
        <small>${invoices.filter((i) => Number(i.balanceDue || 0) > 0.01).length} awaiting payment</small>
      </div>
      <div class="gst-kpi ${stats.overdueCount ? "is-danger" : ""}">
        <span>Overdue</span>
        <strong class="tabular-mono">${escapeHtml(formatINR(stats.overdueAmt, { decimals: 0 }))}</strong>
        <small>${stats.overdueCount} past due date</small>
      </div>
    </div>`;

  const upiNotice = !settings?.upiId
    ? `<div class="gst-setup-banner">
         <div>
           <strong>Add your UPI ID &amp; Bank Details</strong>
           <span>Customers can scan &amp; pay straight from every GST invoice once you set your company &amp; payment details.</span>
         </div>
         <button type="button" class="admin-action-btn is-book" data-gst-tab="settings">Setup Company Details</button>
       </div>`
    : "";

  if (billingTab === "settings") {
    container.innerHTML = `${subTabsHtml}${renderSettingsFormHtml(settings || {})}`;
    bindBillingSectionEvents(container);
    bindSettingsFormEvents(container);
    return;
  }

  const filtered = invoices.filter((inv) => {
    const meta = invoiceStatusMeta(inv);
    if (statusFilter !== "all" && meta.key !== statusFilter) return false;
    return matchesBillingSearch(inv);
  });

  const filterBtns = [
    ["all", `All (${invoices.length})`],
    ["unpaid", `Unpaid (${invoices.filter((i) => invoiceStatusMeta(i).key === "unpaid").length})`],
    ["partial", `Partial (${invoices.filter((i) => invoiceStatusMeta(i).key === "partial").length})`],
    ["overdue", `Overdue (${invoices.filter((i) => invoiceStatusMeta(i).key === "overdue").length})`],
    ["paid", `Paid (${invoices.filter((i) => invoiceStatusMeta(i).key === "paid").length})`],
  ];

  const tableHtml = filtered.length
    ? `<div class="leaderboard-wrap">
         <table class="lead-table lr-ledger-table gst-ledger-table">
           <thead>
             <tr>
               <th>Invoice &amp; Date</th>
               <th>Customer &amp; GSTIN</th>
               <th>Route / LR</th>
               <th class="gi-r">Grand Total</th>
               <th class="gi-r">Paid / Balance</th>
               <th>Status</th>
               <th>Actions</th>
             </tr>
           </thead>
           <tbody>
             ${filtered.map((inv) => {
               const meta = invoiceStatusMeta(inv);
               const isConfirmDel = confirmDeleteId === inv.id;
               return `
                 <tr>
                   <td>
                     <strong class="tabular-mono">${escapeHtml(inv.invoiceNo)}</strong>
                     <div class="lr-cell-sub">${escapeHtml(formatDateShort(inv.invoiceDate))}${inv.dueDate ? ` · Due ${escapeHtml(formatDateShort(inv.dueDate))}` : ""}</div>
                   </td>
                   <td>
                     <strong>${escapeHtml(inv.customer?.name || "—")}</strong>
                     <div class="lr-cell-sub tabular-mono">${escapeHtml(inv.customer?.gstin || "B2C / Unregistered")}${inv.customer?.phone ? ` · ${escapeHtml(inv.customer.phone)}` : ""}</div>
                   </td>
                   <td>
                     <div>${inv.routeFrom || inv.routeTo ? `${escapeHtml(inv.routeFrom || "—")} → ${escapeHtml(inv.routeTo || "—")}` : "—"}</div>
                     <div class="lr-cell-sub tabular-mono">${inv.lrNo ? `LR ${escapeHtml(inv.lrNo)}` : ""}${inv.vehicleNo ? `${inv.lrNo ? " · " : ""}${escapeHtml(inv.vehicleNo)}` : ""}</div>
                   </td>
                   <td class="gi-r">
                     <strong class="tabular-mono">${escapeHtml(formatINR(inv.grandTotal))}</strong>
                     <div class="lr-cell-sub">${inv.reverseCharge ? "RCM" : `${inv.supplyType === "inter" ? "IGST" : "CGST+SGST"} ${escapeHtml(formatINR(inv.taxTotal, { decimals: 0 }))}`}</div>
                   </td>
                   <td class="gi-r">
                     <div class="tabular-mono gst-paid-line">Paid: ${escapeHtml(formatINR(inv.paidAmount || 0))}</div>
                     <strong class="tabular-mono ${Number(inv.balanceDue || 0) > 0.01 ? "gst-due-text" : "gst-clear-text"}">Due: ${escapeHtml(formatINR(inv.balanceDue || 0))}</strong>
                   </td>
                   <td>
                     <span class="status-tag ${escapeHtml(meta.cls)}">${escapeHtml(meta.label)}</span>
                   </td>
                   <td>
                     <div class="lr-ledger-btns gst-row-actions">
                       <button type="button" class="admin-action-btn is-book" data-gst-act="view" data-gst-id="${escapeHtml(inv.id)}">View</button>
                       ${Number(inv.balanceDue || 0) > 0.01 ? `<button type="button" class="admin-action-btn is-wa" data-gst-act="pay" data-gst-id="${escapeHtml(inv.id)}">Collect</button>` : `<button type="button" class="admin-action-btn" data-gst-act="pay" data-gst-id="${escapeHtml(inv.id)}">Payments</button>`}
                       <a class="admin-action-btn" href="${escapeHtml(whatsappInvoiceHref(inv))}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
                       <button type="button" class="admin-action-btn" data-gst-act="copy" data-gst-id="${escapeHtml(inv.id)}">Link</button>
                       <button type="button" class="admin-action-btn" data-gst-act="edit" data-gst-id="${escapeHtml(inv.id)}">Edit</button>
                       ${isConfirmDel
                         ? `<button type="button" class="admin-action-btn is-danger" data-gst-act="del-yes" data-gst-id="${escapeHtml(inv.id)}">Confirm</button>
                            <button type="button" class="admin-action-btn" data-gst-act="del-no" data-gst-id="${escapeHtml(inv.id)}">No</button>`
                         : `<button type="button" class="admin-action-btn is-delete" data-gst-act="del-ask" data-gst-id="${escapeHtml(inv.id)}">Del</button>`
                       }
                     </div>
                   </td>
                 </tr>`;
             }).join("")}
           </tbody>
         </table>
       </div>`
    : `<div class="empty-note">
         ${invoices.length ? "No GST invoices match this filter." : "No GST invoices created yet. Click “+ Create GST Invoice” to generate your first tax invoice and collect payments via UPI or bank transfer."}
       </div>`;

  container.innerHTML = `
    ${subTabsHtml}
    ${kpiHtml}
    ${upiNotice}
    <div class="gst-filter-toolbar">
      <div class="pf-subfilters gst-status-pills">
        ${filterBtns.map(([k, lbl]) => (
          `<button type="button" class="admin-filter-btn ${statusFilter === k ? "is-active" : ""}" data-gst-filter="${k}">${lbl}</button>`
        )).join("")}
      </div>
      <input type="search" id="gst-search-input" class="pf-search" placeholder="Search invoice no, customer, GSTIN, LR..." value="${escapeHtml(searchQuery)}" />
    </div>
    ${tableHtml}`;

  bindBillingSectionEvents(container);
}

function renderSettingsFormHtml(s) {
  const logoSrc = safeImgSrc(s.logoUrl);
  return `
    <form id="gst-settings-form" class="gst-settings-card" novalidate>
      <div class="gst-settings-grid">
        <section class="gst-settings-sec">
          <h3>Custom Company Identity</h3>
          <p class="pf-hint">These details print on every new GST Tax Invoice you create.</p>

          <div class="gst-logo-row">
            <div class="gst-logo-preview">
              ${logoSrc ? `<img id="gst-set-logo-img" src="${escapeHtml(logoSrc)}" alt="Company logo preview" />` : `<span id="gst-set-logo-empty">No logo</span>`}
            </div>
            <div class="gst-logo-controls">
              <input type="hidden" id="gst-set-logo-url" value="${escapeHtml(s.logoUrl || "")}" />
              <input type="file" id="gst-set-logo-file" accept="image/png,image/jpeg,image/webp" hidden />
              <div class="doc-logo-actions">
                <button type="button" class="admin-action-btn" id="gst-set-logo-pick">Upload Company Logo</button>
                <button type="button" class="admin-action-btn" id="gst-set-logo-clear">Remove</button>
              </div>
              <input type="url" id="gst-set-logo-url-input" class="doc-logo-url-input" maxlength="500" placeholder="Or paste image URL (https://...)" value="${escapeHtml(/^https?:\/\//i.test(s.logoUrl || "") ? s.logoUrl : "")}" />
              <small class="gst-micro">PNG/JPG/WebP, auto-resized for clean PDF printing &amp; downloads.</small>
            </div>
          </div>

          <div class="lr-grid-2">
            <label class="pf-field"><span>Company Legal Name *</span><input id="gst-set-name" type="text" required maxlength="140" value="${escapeHtml(s.companyName || "")}" placeholder="e.g. Nivinnya Transport and Logistics" /></label>
            <label class="pf-field"><span>Trade Name / Brand</span><input id="gst-set-trade" type="text" maxlength="100" value="${escapeHtml(s.tradeName || "")}" placeholder="e.g. Verified Trucks" /></label>
            <label class="pf-field"><span>Tagline</span><input id="gst-set-tagline" type="text" maxlength="120" value="${escapeHtml(s.tagline || "")}" placeholder="e.g. PTL & FTL Road Freight" /></label>
            <label class="pf-field"><span>Website</span><input id="gst-set-website" type="text" maxlength="200" value="${escapeHtml(s.website || "")}" placeholder="https://verifiedtrucks.com" /></label>
            <label class="pf-field"><span>GSTIN (15 chars)</span><input id="gst-set-gstin" type="text" maxlength="15" value="${escapeHtml(s.gstin || "")}" placeholder="29GJUPD9836C1ZL" class="tabular-mono" /></label>
            <label class="pf-field"><span>PAN</span><input id="gst-set-pan" type="text" maxlength="10" value="${escapeHtml(s.pan || "")}" placeholder="GJUPD9836C" class="tabular-mono" /></label>
            <label class="pf-field"><span>UDYAM / MSME Reg No.</span><input id="gst-set-udyam" type="text" maxlength="40" value="${escapeHtml(s.udyam || "")}" placeholder="UDYAM-KR-02-0125116" class="tabular-mono" /></label>
            <label class="pf-field"><span>CIN (Optional)</span><input id="gst-set-cin" type="text" maxlength="32" value="${escapeHtml(s.cin || "")}" class="tabular-mono" /></label>
            <label class="pf-field gst-span-2"><span>Registered Office Address</span><textarea id="gst-set-address" rows="2" maxlength="360">${escapeHtml(s.address || "")}</textarea></label>
            <label class="pf-field"><span>City</span><input id="gst-set-city" type="text" maxlength="80" value="${escapeHtml(s.city || "")}" /></label>
            <label class="pf-field"><span>State &amp; GST Code</span><select id="gst-set-state-code">${stateOptionsHtml(s.stateCode || "29")}</select></label>
            <label class="pf-field"><span>Pincode</span><input id="gst-set-pincode" type="text" maxlength="6" inputmode="numeric" value="${escapeHtml(s.pincode || "")}" class="tabular-mono" /></label>
            <label class="pf-field"><span>Phone Number(s)</span><input id="gst-set-phone" type="text" maxlength="80" value="${escapeHtml(s.phone || "")}" placeholder="9113265599, 6363655596" /></label>
            <label class="pf-field gst-span-2"><span>Billing Email</span><input id="gst-set-email" type="email" maxlength="160" value="${escapeHtml(s.email || "")}" /></label>
          </div>
        </section>

        <section class="gst-settings-sec">
          <h3>Bank Account &amp; UPI Collection</h3>
          <p class="pf-hint">Shown on invoices and generates a scannable UPI QR code for instant payment collection.</p>
          <div class="lr-grid-2">
            <label class="pf-field"><span>UPI ID (for QR Pay)</span><input id="gst-set-upi" type="text" maxlength="100" value="${escapeHtml(s.upiId || "")}" placeholder="business@okaxis / @ybl" class="tabular-mono" /></label>
            <label class="pf-field"><span>UPI Payee Name</span><input id="gst-set-upi-name" type="text" maxlength="80" value="${escapeHtml(s.upiPayeeName || s.companyName || "")}" /></label>
            <label class="pf-field gst-span-2"><span>Bank Account Holder Name</span><input id="gst-set-acc-name" type="text" maxlength="120" value="${escapeHtml(s.accountName || "")}" /></label>
            <label class="pf-field"><span>Bank Name</span><input id="gst-set-bank" type="text" maxlength="100" value="${escapeHtml(s.bankName || "")}" placeholder="e.g. HDFC Bank" /></label>
            <label class="pf-field"><span>Branch</span><input id="gst-set-branch" type="text" maxlength="100" value="${escapeHtml(s.branch || "")}" placeholder="e.g. Attibele" /></label>
            <label class="pf-field"><span>Account Number</span><input id="gst-set-acc-no" type="text" maxlength="40" value="${escapeHtml(s.accountNumber || "")}" class="tabular-mono" /></label>
            <label class="pf-field"><span>IFSC Code</span><input id="gst-set-ifsc" type="text" maxlength="20" value="${escapeHtml(s.ifsc || "")}" placeholder="HDFC0001234" class="tabular-mono" /></label>
          </div>

          <h3 style="margin-top:22px;">Invoice Numbering &amp; Defaults</h3>
          <div class="lr-grid-2">
            <label class="pf-field"><span>Invoice Prefix</span><input id="gst-set-prefix" type="text" maxlength="32" value="${escapeHtml(s.invoicePrefix || "NVL/26-27/")}" class="tabular-mono" /></label>
            <label class="pf-field"><span>Next Sequence No.</span><input id="gst-set-seq" type="number" min="1" value="${escapeHtml(String(s.nextSeq || 1))}" class="tabular-mono" /></label>
            <label class="pf-field"><span>Default HSN / SAC Code</span><input id="gst-set-hsn" type="text" maxlength="20" value="${escapeHtml(s.defaultHsnSac || "996511")}" class="tabular-mono" /></label>
            <label class="pf-field"><span>Default GST Rate</span>
              <select id="gst-set-gst-rate">
                ${[0, 5, 12, 18, 28].map((r) => `<option value="${r}" ${Number(s.defaultGstRate ?? 5) === r ? "selected" : ""}>${r}% GST</option>`).join("")}
              </select>
            </label>
            <label class="pf-field"><span>Default Due Days</span><input id="gst-set-due-days" type="number" min="0" max="365" value="${escapeHtml(String(s.defaultDueDays ?? 15))}" /></label>
            <label class="pf-field"><span>Signature Title</span><input id="gst-set-sign" type="text" maxlength="80" value="${escapeHtml(s.signatureLabel || "Authorized Signatory")}" /></label>
            <label class="pf-field gst-span-2"><span>Default Terms &amp; Conditions</span><textarea id="gst-set-terms" rows="4" maxlength="1200">${escapeHtml(s.defaultTerms || "")}</textarea></label>
          </div>
        </section>
      </div>

      <p id="gst-settings-msg" class="form-message" hidden></p>
      <div class="gst-settings-actions">
        <button type="submit" class="pf-btn-primary" id="gst-settings-save">Save Company &amp; Billing Settings</button>
      </div>
    </form>`;
}

function bindBillingSectionEvents(container) {
  container.querySelectorAll("[data-gst-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      billingTab = btn.dataset.gstTab || "invoices";
      renderBillingSection(container);
    });
  });

  container.querySelectorAll("[data-gst-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      statusFilter = btn.dataset.gstFilter || "all";
      renderBillingSection(container);
    });
  });

  const searchInput = document.getElementById("gst-search-input");
  searchInput?.addEventListener("input", () => {
    searchQuery = searchInput.value || "";
    const pos = searchInput.selectionStart;
    renderBillingSection(container);
    const next = document.getElementById("gst-search-input");
    if (next) {
      next.focus();
      try { next.setSelectionRange(pos, pos); } catch { /* ignore */ }
    }
  });

  document.getElementById("gst-new-invoice-btn")?.addEventListener("click", () => openInvoiceModal(null));
  document.getElementById("gst-export-csv")?.addEventListener("click", exportInvoicesCsv);

  container.querySelectorAll("[data-gst-act]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const act = btn.dataset.gstAct;
      const id = btn.dataset.gstId;
      const inv = invoices.find((x) => x.id === id);
      if (!inv) return;

      if (act === "view") return openInvoiceViewer(inv);
      if (act === "pay") return openPaymentModal(inv);
      if (act === "edit") return openInvoiceModal(inv);
      if (act === "copy") return copyText(shareUrlFor(inv), "Customer invoice link copied!");
      if (act === "del-ask") {
        confirmDeleteId = id;
        renderBillingSection(container);
        return;
      }
      if (act === "del-no") {
        confirmDeleteId = "";
        renderBillingSection(container);
        return;
      }
      if (act === "del-yes") {
        confirmDeleteId = "";
        btn.disabled = true;
        try {
          await apiFetch(`/api/billing/invoices/${encodeURIComponent(id)}`, { method: "DELETE" });
          invoices = invoices.filter((x) => x.id !== id);
          activeQrCache.delete(id);
          _onCountChange(invoices.length);
          showToast(`Deleted invoice ${inv.invoiceNo}`);
          renderBillingSection(container);
        } catch (err) {
          showToast(err?.message || "Could not delete invoice", "error");
        }
      }
    });
  });
}

function bindSettingsFormEvents(container) {
  const form = document.getElementById("gst-settings-form");
  const gstinInput = document.getElementById("gst-set-gstin");
  const panInput = document.getElementById("gst-set-pan");
  const stateSelect = document.getElementById("gst-set-state-code");
  const fileInput = document.getElementById("gst-set-logo-file");
  const logoHidden = document.getElementById("gst-set-logo-url");

  gstinInput?.addEventListener("input", () => {
    const val = gstinInput.value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15);
    gstinInput.value = val;
    if (val.length >= 2 && INDIAN_STATES.some(([c]) => c === val.slice(0, 2))) {
      stateSelect.value = val.slice(0, 2);
    }
    if (val.length >= 12 && !panInput.value.trim()) {
      panInput.value = val.slice(2, 12);
    }
  });

  const logoUrlText = document.getElementById("gst-set-logo-url-input");
  const renderSettingsLogo = (raw) => {
    const clean = safeImgSrc(raw);
    const wrap = container.querySelector(".gst-logo-preview");
    if (!wrap) return;
    wrap.innerHTML = clean
      ? `<img id="gst-set-logo-img" src="${escapeHtml(clean)}" alt="Company logo preview" />`
      : `<span id="gst-set-logo-empty">No logo</span>`;
  };

  document.getElementById("gst-set-logo-pick")?.addEventListener("click", () => fileInput?.click());
  document.getElementById("gst-set-logo-clear")?.addEventListener("click", () => {
    if (logoHidden) logoHidden.value = "";
    if (logoUrlText) logoUrlText.value = "";
    renderSettingsLogo("");
  });
  logoUrlText?.addEventListener("input", () => {
    const raw = logoUrlText.value.trim();
    if (!raw) return;
    const clean = sanitizeLogoInput(raw);
    if (clean) {
      if (logoHidden) logoHidden.value = clean;
      renderSettingsLogo(clean);
    }
  });

  fileInput?.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    try {
      const dataUrl = await resizeLogoFileToDataUrl(file, 320, 140);
      if (logoHidden) logoHidden.value = dataUrl;
      if (logoUrlText) logoUrlText.value = "";
      renderSettingsLogo(dataUrl);
    } catch (err) {
      showToast(err?.message || "Could not process logo image.", "error");
    }
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = document.getElementById("gst-settings-msg");
    const btn = document.getElementById("gst-settings-save");
    const stateCode = stateSelect?.value || "29";
    const payload = {
      companyName: document.getElementById("gst-set-name")?.value.trim() || "",
      tradeName: document.getElementById("gst-set-trade")?.value.trim() || "",
      tagline: document.getElementById("gst-set-tagline")?.value.trim() || "",
      website: document.getElementById("gst-set-website")?.value.trim() || "",
      logoUrl: logoHidden?.value || "",
      gstin: gstinInput?.value.trim().toUpperCase() || "",
      pan: panInput?.value.trim().toUpperCase() || "",
      udyam: document.getElementById("gst-set-udyam")?.value.trim().toUpperCase() || "",
      cin: document.getElementById("gst-set-cin")?.value.trim().toUpperCase() || "",
      address: document.getElementById("gst-set-address")?.value.trim() || "",
      city: document.getElementById("gst-set-city")?.value.trim() || "",
      stateCode,
      state: stateNameByCode(stateCode),
      pincode: digits(document.getElementById("gst-set-pincode")?.value).slice(0, 6),
      phone: document.getElementById("gst-set-phone")?.value.trim() || "",
      email: document.getElementById("gst-set-email")?.value.trim() || "",
      upiId: document.getElementById("gst-set-upi")?.value.trim() || "",
      upiPayeeName: document.getElementById("gst-set-upi-name")?.value.trim() || "",
      accountName: document.getElementById("gst-set-acc-name")?.value.trim() || "",
      bankName: document.getElementById("gst-set-bank")?.value.trim() || "",
      branch: document.getElementById("gst-set-branch")?.value.trim() || "",
      accountNumber: document.getElementById("gst-set-acc-no")?.value.trim() || "",
      ifsc: document.getElementById("gst-set-ifsc")?.value.trim().toUpperCase() || "",
      invoicePrefix: document.getElementById("gst-set-prefix")?.value.trim() || "NVL/26-27/",
      nextSeq: Number(document.getElementById("gst-set-seq")?.value || 1),
      defaultHsnSac: document.getElementById("gst-set-hsn")?.value.trim() || "996511",
      defaultGstRate: Number(document.getElementById("gst-set-gst-rate")?.value ?? 5),
      defaultDueDays: Number(document.getElementById("gst-set-due-days")?.value ?? 15),
      signatureLabel: document.getElementById("gst-set-sign")?.value.trim() || "Authorized Signatory",
      defaultTerms: document.getElementById("gst-set-terms")?.value || "",
    };
    if (btn) btn.disabled = true;
    try {
      const data = await apiFetch("/api/billing/settings", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      settings = data.settings;
      if (msg) {
        msg.hidden = false;
        msg.className = "form-message success";
        msg.textContent = "Company & billing settings saved.";
      }
      showToast("Company details saved!");
    } catch (err) {
      if (msg) {
        msg.hidden = false;
        msg.className = "form-message error";
        msg.textContent = err?.message || "Could not save settings.";
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}


function exportInvoicesCsv() {
  const header = [
    "Invoice No", "Invoice Date", "Due Date", "Customer", "Customer GSTIN",
    "Place of Supply", "Supply Type", "Reverse Charge", "LR No", "Vehicle No",
    "Taxable Value", "CGST", "SGST", "IGST", "Round Off", "Grand Total",
    "Paid Amount", "Balance Due", "Status",
  ];
  const csvEsc = (v) => {
    const s = String(v ?? "");
    return `"${s.replaceAll('"', '""')}"`;
  };
  const rows = invoices.map((inv) => [
    inv.invoiceNo, inv.invoiceDate, inv.dueDate || "", inv.customer?.name || "",
    inv.customer?.gstin || "", `${inv.placeOfSupply || ""} ${inv.placeOfSupplyCode ? `(${inv.placeOfSupplyCode})` : ""}`.trim(),
    inv.supplyType === "inter" ? "IGST" : "CGST+SGST", inv.reverseCharge ? "YES" : "NO",
    inv.lrNo || "", inv.vehicleNo || "", inv.taxableTotal, inv.cgstTotal, inv.sgstTotal,
    inv.igstTotal, inv.roundOff, inv.grandTotal, inv.paidAmount || 0, inv.balanceDue || 0,
    invoiceStatusMeta(inv).label,
  ].map(csvEsc).join(","));

  const blob = new Blob([[header.map(csvEsc).join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `gst-invoices-${todayIso()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ================= INVOICE CREATE / EDIT MODAL =================
function addInvoiceItemRow(item = {}) {
  const tbody = document.getElementById("gst-items-body");
  if (!tbody) return;
  const defHsn = settings?.defaultHsnSac || "996511";
  const defGst = Number(settings?.defaultGstRate ?? 5);
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input type="text" data-gcol="description" maxlength="240" value="${escapeHtml(item.description || "")}" placeholder="e.g. Freight charges Bengaluru to Hyderabad" /></td>
    <td><input type="text" data-gcol="hsnSac" maxlength="20" value="${escapeHtml(item.hsnSac || defHsn)}" class="tabular-mono" /></td>
    <td><input type="number" data-gcol="qty" min="0" step="0.01" value="${escapeHtml(String(item.qty ?? 1))}" class="tabular-mono" /></td>
    <td><input type="text" data-gcol="unit" maxlength="20" value="${escapeHtml(item.unit || "Trip")}" /></td>
    <td><input type="number" data-gcol="rate" min="0" step="0.01" value="${escapeHtml(String(item.rate ?? ""))}" placeholder="0.00" class="tabular-mono" /></td>
    <td><input type="number" data-gcol="discount" min="0" step="0.01" value="${escapeHtml(String(item.discount ?? 0))}" class="tabular-mono" /></td>
    <td>
      <select data-gcol="gstRate">
        ${[0, 5, 12, 18, 28].map((r) => `<option value="${r}" ${Number(item.gstRate ?? defGst) === r ? "selected" : ""}>${r}%</option>`).join("")}
      </select>
    </td>
    <td class="gi-r tabular-mono gst-row-total">₹0.00</td>
    <td><button type="button" class="lr-remove-row" aria-label="Remove item">×</button></td>`;
  tbody.appendChild(tr);
  recalcInvoicePreview();
}

function recalcInvoicePreview() {
  const supplyType = document.getElementById("gst-supply-type")?.value === "inter" ? "inter" : "intra";
  const rcm = Boolean(document.getElementById("gst-rcm")?.checked);
  const rows = Array.from(document.querySelectorAll("#gst-items-body tr"));

  let taxableItems = 0;
  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  let firstGst = Number(settings?.defaultGstRate ?? 5);

  rows.forEach((tr, idx) => {
    const qty = Math.max(0, Number(tr.querySelector('[data-gcol="qty"]')?.value || 0));
    const rate = Math.max(0, Number(tr.querySelector('[data-gcol="rate"]')?.value || 0));
    const gross = round2(qty * rate);
    const disc = Math.max(0, Math.min(gross, Number(tr.querySelector('[data-gcol="discount"]')?.value || 0)));
    const taxVal = round2(Math.max(0, gross - disc));
    const gstRate = Number(tr.querySelector('[data-gcol="gstRate"]')?.value ?? firstGst);
    if (idx === 0) firstGst = gstRate;

    let lineTax = 0;
    if (supplyType === "inter") {
      const iAmt = round2((taxVal * gstRate) / 100);
      igst += iAmt;
      lineTax = iAmt;
    } else {
      const cAmt = round2((taxVal * (gstRate / 2)) / 100);
      const sAmt = round2((taxVal * (gstRate / 2)) / 100);
      cgst += cAmt;
      sgst += sAmt;
      lineTax = cAmt + sAmt;
    }
    taxableItems += taxVal;
    const totalEl = tr.querySelector(".gst-row-total");
    if (totalEl) totalEl.textContent = formatINR(rcm ? taxVal : round2(taxVal + lineTax));
  });

  const extra = round2(Math.max(0, Number(document.getElementById("gst-extra-amt")?.value || 0)));
  if (extra > 0) {
    if (supplyType === "inter") igst += round2((extra * firstGst) / 100);
    else {
      cgst += round2((extra * (firstGst / 2)) / 100);
      sgst += round2((extra * (firstGst / 2)) / 100);
    }
  }
  const taxableTotal = round2(taxableItems + extra);
  cgst = round2(cgst);
  sgst = round2(sgst);
  igst = round2(igst);
  const taxTotal = round2(cgst + sgst + igst);
  const preRound = rcm ? taxableTotal : round2(taxableTotal + taxTotal);
  const grand = Math.round(preRound);
  const roundOff = round2(grand - preRound);

  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText("gst-prev-taxable", formatINR(taxableTotal));
  setText("gst-prev-cgst", formatINR(cgst));
  setText("gst-prev-sgst", formatINR(sgst));
  setText("gst-prev-igst", formatINR(igst));
  setText("gst-prev-round", `${roundOff > 0 ? "+" : ""}${formatINR(roundOff)}`);
  setText("gst-prev-grand", formatINR(grand));
  setText("gst-prev-words", amountInWordsINR(grand));

  const cgstRow = document.getElementById("gst-prev-cgst-row");
  const sgstRow = document.getElementById("gst-prev-sgst-row");
  const igstRow = document.getElementById("gst-prev-igst-row");
  const rcmNote = document.getElementById("gst-prev-rcm-note");
  if (cgstRow) cgstRow.hidden = supplyType === "inter";
  if (sgstRow) sgstRow.hidden = supplyType === "inter";
  if (igstRow) igstRow.hidden = supplyType !== "inter";
  if (rcmNote) {
    rcmNote.hidden = !rcm;
    rcmNote.textContent = `RCM active: GST (${formatINR(taxTotal)}) shown separately as payable by recipient.`;
  }
}

function autoDetectSupplyType() {
  const sellerCode = String(settings?.stateCode || "29").padStart(2, "0");
  const posCode = String(document.getElementById("gst-pos-code")?.value || "").padStart(2, "0");
  const supplySel = document.getElementById("gst-supply-type");
  if (supplySel && posCode && posCode !== "00") {
    supplySel.value = posCode === sellerCode ? "intra" : "inter";
  }
  recalcInvoicePreview();
}

function populateLeadPicker() {
  const sel = document.getElementById("gst-lead-picker");
  if (!sel) return;
  const leads = _getLeads() || [];
  sel.innerHTML = `<option value="">— Optional: Auto-fill from a Dispatch Lead / LR —</option>` + leads.slice(0, 80).map((l) => {
    const label = `${l.lr?.lrNo ? `LR ${l.lr.lrNo} · ` : ""}${l.customerName || l.contactPhone || "Lead"} (${l.loadingLocation || "?"} → ${l.unloadingLocation || "?"})${l.quoteAmount ? ` · ₹${l.quoteAmount}` : ""}`;
    return `<option value="${escapeHtml(l.id)}">${escapeHtml(label)}</option>`;
  }).join("");
}

function applyLeadToForm(lead) {
  if (!lead) return;
  document.getElementById("gst-lead-id").value = lead.id || "";
  document.getElementById("gst-cust-name").value = lead.lr?.consignor?.name || lead.companyName || lead.customerName || "";
  document.getElementById("gst-cust-contact").value = lead.customerName || "";
  document.getElementById("gst-cust-gstin").value = (lead.lr?.consignor?.gstNo || "").toUpperCase();
  document.getElementById("gst-cust-phone").value = digits(lead.contactPhone || lead.lr?.consignor?.phoneNo).slice(-10);
  document.getElementById("gst-cust-email").value = lead.customerEmail || "";
  document.getElementById("gst-cust-address").value = lead.lr?.consignor?.address || lead.pickupAddress || lead.loadingLocation || "";
  document.getElementById("gst-lr-no").value = lead.lr?.lrNo || "";
  document.getElementById("gst-vehicle-no").value = lead.lr?.vehicleNo || lead.assignedVehicleNumber || "";
  document.getElementById("gst-route-from").value = lead.lr?.from || lead.loadingLocation || "";
  document.getElementById("gst-route-to").value = lead.lr?.to || lead.unloadingLocation || "";
  document.getElementById("gst-eway").value = lead.lr?.consignor?.eWayBillNo || "";

  const gstin = document.getElementById("gst-cust-gstin").value;
  if (gstin.length >= 2 && INDIAN_STATES.some(([c]) => c === gstin.slice(0, 2))) {
    document.getElementById("gst-pos-code").value = gstin.slice(0, 2);
    document.getElementById("gst-cust-state-code").value = gstin.slice(0, 2);
    autoDetectSupplyType();
  }

  const rawRate = Number(lead.quoteAmount || String(lead.lr?.totals?.freight || "").replace(/[^0-9.]/g, "") || 0);
  const tbody = document.getElementById("gst-items-body");
  if (tbody) {
    tbody.innerHTML = "";
    const routeText = lead.loadingLocation || lead.unloadingLocation ? ` (${lead.loadingLocation || ""} to ${lead.unloadingLocation || ""})` : "";
    const desc = `Road Freight Charges${routeText}${lead.sizeFeet ? ` · ${lead.sizeFeet} ft` : ""}${lead.bodyType ? ` ${lead.bodyType}` : ""}`;
    addInvoiceItemRow({
      description: desc,
      hsnSac: settings?.defaultHsnSac || "996511",
      qty: 1,
      unit: "Trip",
      rate: rawRate > 0 ? rawRate : "",
      discount: 0,
      gstRate: settings?.defaultGstRate ?? 5,
    });
  }
}

export async function openInvoiceFromLead(lead) {
  await ensureBillingLoaded(false);
  openInvoiceModal(null, lead);
}

function openInvoiceModal(existing = null, prefillLead = null) {
  const modal = document.getElementById("gst-invoice-modal");
  if (!modal) return;
  const isEdit = Boolean(existing?.id);
  const today = todayIso();
  const defDue = addDaysIso(today, settings?.defaultDueDays ?? 15);
  const autoNo = `${settings?.invoicePrefix || "NVL/26-27/"}${String(settings?.nextSeq || 1).padStart(3, "0")}`;

  document.getElementById("gst-modal-title").textContent = isEdit ? `Edit Invoice ${existing.invoiceNo}` : "Create GST Tax Invoice";
  document.getElementById("gst-inv-id").value = existing?.id || "";
  document.getElementById("gst-lead-id").value = existing?.leadId || "";
  document.getElementById("gst-inv-no").value = existing?.invoiceNo || autoNo;
  document.getElementById("gst-inv-date").value = existing?.invoiceDate || today;
  document.getElementById("gst-due-date").value = existing?.dueDate || defDue;

  const posSelect = document.getElementById("gst-pos-code");
  const custStateSelect = document.getElementById("gst-cust-state-code");
  const sellerState = settings?.stateCode || "29";
  if (posSelect) posSelect.innerHTML = stateOptionsHtml(existing?.placeOfSupplyCode || sellerState);
  if (custStateSelect) custStateSelect.innerHTML = stateOptionsHtml(existing?.customer?.stateCode || sellerState);

  document.getElementById("gst-supply-type").value = existing?.supplyType || "intra";
  document.getElementById("gst-rcm").checked = Boolean(existing?.reverseCharge);
  document.getElementById("gst-lr-no").value = existing?.lrNo || "";
  document.getElementById("gst-vehicle-no").value = existing?.vehicleNo || "";
  document.getElementById("gst-route-from").value = existing?.routeFrom || "";
  document.getElementById("gst-route-to").value = existing?.routeTo || "";
  document.getElementById("gst-eway").value = existing?.eWayBillNo || "";

  document.getElementById("gst-cust-name").value = existing?.customer?.name || "";
  document.getElementById("gst-cust-contact").value = existing?.customer?.contactName || "";
  document.getElementById("gst-cust-gstin").value = existing?.customer?.gstin || "";
  document.getElementById("gst-cust-phone").value = existing?.customer?.phone || "";
  document.getElementById("gst-cust-email").value = existing?.customer?.email || "";
  document.getElementById("gst-cust-address").value = existing?.customer?.address || "";

  document.getElementById("gst-extra-label").value = existing?.extraChargeLabel || "";
  document.getElementById("gst-extra-amt").value = existing?.extraChargeAmount || "";
  document.getElementById("gst-notes").value = existing?.notes || "";
  document.getElementById("gst-terms").value = existing?.terms != null ? existing.terms : (settings?.defaultTerms || "");

  const advWrap = document.getElementById("gst-advance-wrap");
  if (advWrap) advWrap.hidden = isEdit;
  if (!isEdit) {
    document.getElementById("gst-adv-amt").value = "";
    document.getElementById("gst-adv-ref").value = "";
  }

  const tbody = document.getElementById("gst-items-body");
  tbody.innerHTML = "";
  if (existing?.items?.length) {
    existing.items.forEach(addInvoiceItemRow);
  } else {
    addInvoiceItemRow({ hsnSac: settings?.defaultHsnSac || "996511", qty: 1, unit: "Trip", gstRate: settings?.defaultGstRate ?? 5 });
  }

  populateLeadPicker();
  if (prefillLead && !isEdit) applyLeadToForm(prefillLead);

  const initLogo = existing ? (existing.seller?.logoUrl || "") : (settings?.logoUrl || "");
  setInvModalLogo(initLogo);
  const saveDefChk = document.getElementById("gst-inv-logo-save-default");
  if (saveDefChk) saveDefChk.checked = false;

  const msg = document.getElementById("gst-inv-msg");
  if (msg) msg.hidden = true;
  recalcInvoicePreview();
  modal.hidden = false;
}

function setInvModalLogo(rawUrl) {
  const clean = sanitizeLogoInput(rawUrl);
  const hidden = document.getElementById("gst-inv-logo-url");
  const urlInput = document.getElementById("gst-inv-logo-url-input");
  const preview = document.getElementById("gst-inv-logo-preview");
  if (hidden) hidden.value = clean;
  if (urlInput && /^https?:\/\//i.test(clean)) urlInput.value = clean;
  else if (urlInput && !rawUrl) urlInput.value = "";
  const safe = safeImgSrc(clean);
  if (preview) {
    preview.innerHTML = safe
      ? `<img src="${escapeHtml(safe)}" alt="Invoice logo preview" />`
      : `<span>No logo</span>`;
  }
}

async function fetchQrForInvoice(inv) {
  const cached = activeQrCache.get(inv.id);
  if (cached && cached.bal === inv.balanceDue) return cached;
  try {
    const data = await apiFetch(`/api/billing/invoices/${encodeURIComponent(inv.id)}/qr`);
    const entry = { upiLink: data.upiLink || "", upiQrDataUrl: data.upiQrDataUrl || "", bal: inv.balanceDue };
    activeQrCache.set(inv.id, entry);
    return entry;
  } catch {
    return { upiLink: "", upiQrDataUrl: "", bal: inv.balanceDue };
  }
}

async function openInvoiceViewer(inv) {
  activeInvoiceId = inv.id;
  const mount = document.getElementById("gst-sheet-mount");
  const modal = document.getElementById("gst-view-modal");
  if (!mount || !modal) return;
  const title = document.getElementById("gst-view-title");
  if (title) title.textContent = `Tax Invoice · ${inv.invoiceNo}`;
  const qr = await fetchQrForInvoice(inv);
  mount.innerHTML = renderGstInvoiceSheetHtml(inv, qr.upiLink, qr.upiQrDataUrl);
  const waBtn = document.getElementById("gst-view-wa-btn");
  if (waBtn) waBtn.href = whatsappInvoiceHref(inv);
  const payBtn = document.getElementById("gst-view-pay-btn");
  if (payBtn) payBtn.textContent = Number(inv.balanceDue || 0) > 0.01 ? "Collect Payment" : "View Payments";
  modal.hidden = false;
}

async function openPaymentModal(inv) {
  activeInvoiceId = inv.id;
  const modal = document.getElementById("gst-payment-modal");
  if (!modal) return;
  const qr = await fetchQrForInvoice(inv);
  const qrImg = safeImgSrc(qr.upiQrDataUrl);
  const safeUpi = safeUpiHref(qr.upiLink);

  document.getElementById("gst-pay-inv-id").value = inv.id;
  document.getElementById("gst-pay-title").textContent = `Collect Payment · ${inv.invoiceNo}`;
  document.getElementById("gst-pay-cust").textContent = inv.customer?.name || "Customer";
  document.getElementById("gst-pay-grand").textContent = formatINR(inv.grandTotal);
  document.getElementById("gst-pay-paid").textContent = formatINR(inv.paidAmount || 0);
  document.getElementById("gst-pay-due").textContent = formatINR(inv.balanceDue || 0);

  const amtInput = document.getElementById("gst-pay-amount");
  const dateInput = document.getElementById("gst-pay-date");
  if (amtInput) amtInput.value = Number(inv.balanceDue || 0) > 0.01 ? String(inv.balanceDue) : "";
  if (dateInput) dateInput.value = todayIso();
  document.getElementById("gst-pay-ref").value = "";
  document.getElementById("gst-pay-notes").value = "";

  const formWrap = document.getElementById("gst-pay-form-wrap");
  if (formWrap) formWrap.hidden = Number(inv.balanceDue || 0) <= 0.01;

  const qrPanel = document.getElementById("gst-pay-qr-panel");
  if (qrPanel) {
    if (qrImg && Number(inv.balanceDue || 0) > 0.01) {
      qrPanel.hidden = false;
      qrPanel.innerHTML = `
        <img src="${escapeHtml(qrImg)}" alt="UPI QR code" width="136" height="136" />
        <div>
          <strong>Scan &amp; Pay ${escapeHtml(formatINR(inv.balanceDue))}</strong>
          <p class="tabular-mono">UPI ID: ${escapeHtml(inv.seller?.upiId || "")}</p>
          <div class="gst-qr-btns">
            ${safeUpi ? `<a class="admin-action-btn is-wa" href="${escapeHtml(safeUpi)}">Open UPI App</a>` : ""}
            <a class="admin-action-btn" href="${escapeHtml(whatsappInvoiceHref(inv))}" target="_blank" rel="noopener noreferrer">Send Reminder</a>
            <button type="button" class="admin-action-btn" id="gst-pay-copy-link">Copy Link</button>
          </div>
        </div>`;
      document.getElementById("gst-pay-copy-link")?.addEventListener("click", () => copyText(shareUrlFor(inv), "Payment link copied!"));
    } else {
      qrPanel.hidden = true;
      qrPanel.innerHTML = "";
    }
  }

  const histBox = document.getElementById("gst-pay-history");
  if (histBox) {
    const pays = Array.isArray(inv.payments) ? inv.payments : [];
    histBox.innerHTML = pays.length
      ? pays.map((p) => `
          <div class="gst-pay-hist-row">
            <div>
              <strong class="tabular-mono">${escapeHtml(formatINR(p.amount))}</strong>
              <span>${escapeHtml(formatDateShort(p.date))} · ${escapeHtml(p.method)}${p.reference ? ` · <span class="tabular-mono">${escapeHtml(p.reference)}</span>` : ""}</span>
              ${p.notes ? `<small>${escapeHtml(p.notes)}</small>` : ""}
            </div>
            <button type="button" class="admin-action-btn is-delete" data-del-pay="${escapeHtml(p.id)}">Remove</button>
          </div>`).join("")
      : `<p class="gst-micro">No payments recorded yet.</p>`;

    histBox.querySelectorAll("[data-del-pay]").forEach((rm) => {
      rm.addEventListener("click", async () => {
        rm.disabled = true;
        try {
          const res = await apiFetch(`/api/billing/invoices/${encodeURIComponent(inv.id)}/payment/${encodeURIComponent(rm.dataset.delPay)}`, { method: "DELETE" });
          replaceInvoiceInState(res.invoice, res.upiLink, res.upiQrDataUrl);
          openPaymentModal(res.invoice);
          const board = document.getElementById("admin-board");
          if (board) renderBillingSection(board);
          showToast("Payment entry removed");
        } catch (err) {
          showToast(err?.message || "Could not remove payment", "error");
        }
      });
    });
  }

  const msg = document.getElementById("gst-pay-msg");
  if (msg) msg.hidden = true;
  modal.hidden = false;
}

function replaceInvoiceInState(inv, upiLink = "", upiQrDataUrl = "") {
  const idx = invoices.findIndex((x) => x.id === inv.id);
  if (idx >= 0) invoices[idx] = inv;
  else invoices.unshift(inv);
  activeQrCache.set(inv.id, { upiLink, upiQrDataUrl, bal: inv.balanceDue });
  _onCountChange(invoices.length);
}

function wireModalListeners() {
  document.getElementById("gst-add-item-btn")?.addEventListener("click", () => addInvoiceItemRow());
  document.getElementById("gst-items-body")?.addEventListener("click", (e) => {
    const rm = e.target.closest(".lr-remove-row");
    if (rm) {
      rm.closest("tr")?.remove();
      recalcInvoicePreview();
    }
  });
  document.getElementById("gst-items-body")?.addEventListener("input", recalcInvoicePreview);
  document.getElementById("gst-items-body")?.addEventListener("change", recalcInvoicePreview);
  document.getElementById("gst-extra-amt")?.addEventListener("input", recalcInvoicePreview);
  document.getElementById("gst-supply-type")?.addEventListener("change", recalcInvoicePreview);
  document.getElementById("gst-rcm")?.addEventListener("change", recalcInvoicePreview);

  const invLogoFile = document.getElementById("gst-inv-logo-file");
  const invLogoUrlInput = document.getElementById("gst-inv-logo-url-input");
  document.getElementById("gst-inv-logo-pick")?.addEventListener("click", () => invLogoFile?.click());
  document.getElementById("gst-inv-logo-reset")?.addEventListener("click", () => {
    setInvModalLogo(settings?.logoUrl || "");
  });
  document.getElementById("gst-inv-logo-clear")?.addEventListener("click", () => {
    setInvModalLogo("");
  });
  invLogoUrlInput?.addEventListener("input", () => {
    const raw = invLogoUrlInput.value.trim();
    if (!raw) return;
    const clean = sanitizeLogoInput(raw);
    if (clean) setInvModalLogo(clean);
  });
  invLogoFile?.addEventListener("change", async () => {
    const file = invLogoFile.files?.[0];
    invLogoFile.value = "";
    if (!file) return;
    try {
      const dataUrl = await resizeLogoFileToDataUrl(file, 320, 140);
      if (invLogoUrlInput) invLogoUrlInput.value = "";
      setInvModalLogo(dataUrl);
    } catch (err) {
      showToast(err?.message || "Could not process logo image.", "error");
    }
  });

  document.getElementById("gst-lead-picker")?.addEventListener("change", (e) => {
    const id = e.target.value;
    if (!id) return;
    const lead = (_getLeads() || []).find((l) => l.id === id);
    if (lead) applyLeadToForm(lead);
  });

  document.getElementById("gst-cust-gstin")?.addEventListener("input", (e) => {
    const val = e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15);
    e.target.value = val;
    if (val.length >= 2 && INDIAN_STATES.some(([c]) => c === val.slice(0, 2))) {
      document.getElementById("gst-cust-state-code").value = val.slice(0, 2);
      document.getElementById("gst-pos-code").value = val.slice(0, 2);
      autoDetectSupplyType();
    }
  });

  document.getElementById("gst-pos-code")?.addEventListener("change", autoDetectSupplyType);
  document.getElementById("gst-cust-state-code")?.addEventListener("change", (e) => {
    if (e.target.value) {
      document.getElementById("gst-pos-code").value = e.target.value;
      autoDetectSupplyType();
    }
  });

  document.getElementById("gst-inv-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = document.getElementById("gst-inv-msg");
    const btn = document.getElementById("gst-inv-save-btn");
    const items = Array.from(document.querySelectorAll("#gst-items-body tr")).map((tr) => ({
      description: tr.querySelector('[data-gcol="description"]')?.value.trim() || "",
      hsnSac: tr.querySelector('[data-gcol="hsnSac"]')?.value.trim() || "996511",
      qty: Number(tr.querySelector('[data-gcol="qty"]')?.value || 0),
      unit: tr.querySelector('[data-gcol="unit"]')?.value.trim() || "Trip",
      rate: Number(tr.querySelector('[data-gcol="rate"]')?.value || 0),
      discount: Number(tr.querySelector('[data-gcol="discount"]')?.value || 0),
      gstRate: Number(tr.querySelector('[data-gcol="gstRate"]')?.value ?? 5),
    })).filter((it) => it.description || it.rate > 0);

    const posCode = document.getElementById("gst-pos-code")?.value || "";
    const custStateCode = document.getElementById("gst-cust-state-code")?.value || posCode;
    const isEdit = Boolean(document.getElementById("gst-inv-id")?.value);

    const payload = {
      id: document.getElementById("gst-inv-id")?.value || "",
      leadId: document.getElementById("gst-lead-id")?.value || "",
      invoiceNo: document.getElementById("gst-inv-no")?.value.trim() || "",
      invoiceDate: document.getElementById("gst-inv-date")?.value || todayIso(),
      dueDate: document.getElementById("gst-due-date")?.value || "",
      placeOfSupplyCode: posCode,
      placeOfSupply: stateNameByCode(posCode),
      supplyType: document.getElementById("gst-supply-type")?.value || "intra",
      reverseCharge: Boolean(document.getElementById("gst-rcm")?.checked),
      lrNo: document.getElementById("gst-lr-no")?.value.trim() || "",
      vehicleNo: document.getElementById("gst-vehicle-no")?.value.trim().toUpperCase() || "",
      routeFrom: document.getElementById("gst-route-from")?.value.trim() || "",
      routeTo: document.getElementById("gst-route-to")?.value.trim() || "",
      eWayBillNo: document.getElementById("gst-eway")?.value.trim() || "",
      customer: {
        name: document.getElementById("gst-cust-name")?.value.trim() || "",
        contactName: document.getElementById("gst-cust-contact")?.value.trim() || "",
        gstin: document.getElementById("gst-cust-gstin")?.value.trim().toUpperCase() || "",
        phone: digits(document.getElementById("gst-cust-phone")?.value).slice(-10),
        email: document.getElementById("gst-cust-email")?.value.trim() || "",
        address: document.getElementById("gst-cust-address")?.value.trim() || "",
        stateCode: custStateCode,
        state: stateNameByCode(custStateCode),
      },
      items,
      extraChargeLabel: document.getElementById("gst-extra-label")?.value.trim() || "",
      extraChargeAmount: Number(document.getElementById("gst-extra-amt")?.value || 0),
      notes: document.getElementById("gst-notes")?.value.trim() || "",
      terms: document.getElementById("gst-terms")?.value || "",
      initialPaidAmount: isEdit ? 0 : Number(document.getElementById("gst-adv-amt")?.value || 0),
      initialPaidMethod: document.getElementById("gst-adv-method")?.value || "UPI",
      initialPaidRef: document.getElementById("gst-adv-ref")?.value.trim() || "",
      customLogoUrl: sanitizeLogoInput(document.getElementById("gst-inv-logo-url")?.value || ""),
      saveLogoAsDefault: Boolean(document.getElementById("gst-inv-logo-save-default")?.checked),
    };

    if (btn) btn.disabled = true;
    try {
      const data = await apiFetch("/api/billing/invoices", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      replaceInvoiceInState(data.invoice, data.upiLink, data.upiQrDataUrl);
      if (data.settings) settings = data.settings;
      else if (settings && data.nextSeq) settings.nextSeq = data.nextSeq;
      document.getElementById("gst-invoice-modal").hidden = true;
      const board = document.getElementById("admin-board");
      if (board && document.querySelector('[data-admin-section="billing"].is-active')) {
        renderBillingSection(board);
      }
      showToast(isEdit ? `Updated ${data.invoice.invoiceNo}` : `Created GST Invoice ${data.invoice.invoiceNo}`);
      openInvoiceViewer(data.invoice);
    } catch (err) {
      if (msg) {
        msg.hidden = false;
        msg.className = "form-message error";
        msg.textContent = err?.message || "Could not save GST invoice.";
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  document.getElementById("gst-pay-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("gst-pay-inv-id")?.value;
    const msg = document.getElementById("gst-pay-msg");
    const btn = document.getElementById("gst-pay-save-btn");
    if (!id) return;
    if (btn) btn.disabled = true;
    try {
      const data = await apiFetch(`/api/billing/invoices/${encodeURIComponent(id)}/payment`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(document.getElementById("gst-pay-amount")?.value || 0),
          date: document.getElementById("gst-pay-date")?.value || todayIso(),
          method: document.getElementById("gst-pay-method")?.value || "UPI",
          reference: document.getElementById("gst-pay-ref")?.value.trim() || "",
          notes: document.getElementById("gst-pay-notes")?.value.trim() || "",
        }),
      });
      replaceInvoiceInState(data.invoice, data.upiLink, data.upiQrDataUrl);
      const board = document.getElementById("admin-board");
      if (board && document.querySelector('[data-admin-section="billing"].is-active')) {
        renderBillingSection(board);
      }
      showToast(`Recorded payment of ${formatINR(document.getElementById("gst-pay-amount")?.value || 0)}`);
      openPaymentModal(data.invoice);
    } catch (err) {
      if (msg) {
        msg.hidden = false;
        msg.className = "form-message error";
        msg.textContent = err?.message || "Could not record payment.";
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  document.getElementById("gst-pay-full-btn")?.addEventListener("click", () => {
    const inv = invoices.find((x) => x.id === activeInvoiceId);
    const amtInput = document.getElementById("gst-pay-amount");
    if (inv && amtInput && Number(inv.balanceDue || 0) > 0) {
      amtInput.value = String(inv.balanceDue);
    }
  });

  document.getElementById("gst-view-pdf-btn")?.addEventListener("click", (e) => {
    const inv = invoices.find((x) => x.id === activeInvoiceId);
    const sheet = document.querySelector("#gst-sheet-mount .gst-sheet");
    runPdfButtonDownload(
      e.currentTarget,
      sheet,
      `GST-Invoice-${inv?.invoiceNo || "invoice"}`,
      { fitOnePage: false },
      (err) => showToast(err?.message || "Could not create PDF.", "error"),
    );
  });

  document.getElementById("gst-view-print-btn")?.addEventListener("click", () => {
    document.body.classList.add("printing-invoice");
    const cleanup = () => document.body.classList.remove("printing-invoice");
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
    setTimeout(cleanup, 1200);
  });

  document.getElementById("gst-view-copy-btn")?.addEventListener("click", () => {
    const inv = invoices.find((x) => x.id === activeInvoiceId);
    if (inv) copyText(shareUrlFor(inv), "Customer invoice link copied!");
  });

  document.getElementById("gst-view-pay-btn")?.addEventListener("click", () => {
    const inv = invoices.find((x) => x.id === activeInvoiceId);
    if (inv) {
      document.getElementById("gst-view-modal").hidden = true;
      openPaymentModal(inv);
    }
  });
}
