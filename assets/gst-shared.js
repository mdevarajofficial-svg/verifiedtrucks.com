export const INDIAN_STATES = [
  ["01", "Jammu & Kashmir"],
  ["02", "Himachal Pradesh"],
  ["03", "Punjab"],
  ["04", "Chandigarh"],
  ["05", "Uttarakhand"],
  ["06", "Haryana"],
  ["07", "Delhi"],
  ["08", "Rajasthan"],
  ["09", "Uttar Pradesh"],
  ["10", "Bihar"],
  ["11", "Sikkim"],
  ["12", "Arunachal Pradesh"],
  ["13", "Nagaland"],
  ["14", "Manipur"],
  ["15", "Mizoram"],
  ["16", "Tripura"],
  ["17", "Meghalaya"],
  ["18", "Assam"],
  ["19", "West Bengal"],
  ["20", "Jharkhand"],
  ["21", "Odisha"],
  ["22", "Chhattisgarh"],
  ["23", "Madhya Pradesh"],
  ["24", "Gujarat"],
  ["26", "Dadra & Nagar Haveli and Daman & Diu"],
  ["27", "Maharashtra"],
  ["28", "Andhra Pradesh (Old)"],
  ["29", "Karnataka"],
  ["30", "Goa"],
  ["31", "Lakshadweep"],
  ["32", "Kerala"],
  ["33", "Tamil Nadu"],
  ["34", "Puducherry"],
  ["35", "Andaman & Nicobar Islands"],
  ["36", "Telangana"],
  ["37", "Andhra Pradesh"],
  ["38", "Ladakh"],
];

export function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function safeImgSrc(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
  if (s.startsWith("/") && !s.startsWith("//") && !/[<>"']/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {
    /* ignore */
  }
  return "";
}

export function safeUpiHref(raw) {
  const s = String(raw || "").trim();
  return s.startsWith("upi://pay?") ? s : "";
}

export function formatINR(amount, { decimals = 2 } = {}) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return "₹0.00";
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatDateShort(iso) {
  if (!iso) return "—";
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function stateNameByCode(code) {
  const c = String(code || "").padStart(2, "0");
  const found = INDIAN_STATES.find(([k]) => k === c);
  return found ? found[1] : "";
}

export function amountInWordsINR(num) {
  const n = Math.round((Number(num || 0) + Number.EPSILON) * 100) / 100;
  if (!Number.isFinite(n) || n <= 0) return "Rupees Zero Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const twoDigits = (v) => {
    if (v < 20) return ones[v];
    const t = Math.floor(v / 10);
    const r = v % 10;
    return `${tens[t]}${r ? ` ${ones[r]}` : ""}`;
  };

  const threeDigits = (v) => {
    const h = Math.floor(v / 100);
    const r = v % 100;
    return `${h ? `${ones[h]} Hundred${r ? " " : ""}` : ""}${r ? twoDigits(r) : ""}`;
  };

  const convertInt = (val) => {
    let x = Math.floor(val);
    if (x === 0) return "Zero";
    const parts = [];
    const crore = Math.floor(x / 10000000);
    x %= 10000000;
    const lakh = Math.floor(x / 100000);
    x %= 100000;
    const thousand = Math.floor(x / 1000);
    x %= 1000;
    if (crore) parts.push(`${convertInt(crore)} Crore`);
    if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
    if (x) parts.push(threeDigits(x));
    return parts.join(" ");
  };

  const rupees = Math.floor(n);
  const paise = Math.round((n - rupees) * 100);
  const words = `Rupees ${convertInt(rupees)}${paise ? ` and ${twoDigits(paise)} Paise` : ""} Only`;
  return words.replace(/\s+/g, " ").trim();
}

export function isInvoiceOverdue(inv) {
  if (!inv || inv.paymentStatus === "paid" || !inv.dueDate || Number(inv.balanceDue || 0) <= 0.01) return false;
  const today = new Date().toISOString().slice(0, 10);
  return String(inv.dueDate) < today;
}

export function invoiceStatusMeta(inv) {
  if (!inv) return { key: "unpaid", label: "Unpaid", cls: "is-fresh" };
  if (inv.paymentStatus === "paid" || Number(inv.balanceDue || 0) <= 0.01) {
    return { key: "paid", label: "Paid", cls: "is-reached" };
  }
  if (isInvoiceOverdue(inv)) {
    return { key: "overdue", label: "Overdue", cls: "is-overdue" };
  }
  if (inv.paymentStatus === "partial" || Number(inv.paidAmount || 0) > 0) {
    return { key: "partial", label: "Partial", cls: "is-assigned" };
  }
  return { key: "unpaid", label: "Unpaid", cls: "is-fresh" };
}

export function renderGstInvoiceSheetHtml(inv, upiLink = "", upiQrDataUrl = "") {
  const seller = inv?.seller || {};
  const cust = inv?.customer || {};
  const items = Array.isArray(inv?.items) ? inv.items : [];
  const isInter = inv?.supplyType === "inter";
  const rcm = Boolean(inv?.reverseCharge);
  const logoSrc = safeImgSrc(seller.logoUrl);
  const safeQr = safeImgSrc(upiQrDataUrl);
  const safeUpi = safeUpiHref(upiLink);
  const status = invoiceStatusMeta(inv);
  const sellerCityLine = [seller.city, seller.state, seller.pincode].filter(Boolean).join(", ");
  const posText = [inv.placeOfSupply, inv.placeOfSupplyCode ? `(${inv.placeOfSupplyCode})` : ""].filter(Boolean).join(" ");
  const hasBank = Boolean(seller.bankName || seller.accountNumber || seller.ifsc || seller.upiId);
  const termsLines = String(inv.terms || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const itemsHtml = items.map((it, idx) => `
    <tr>
      <td class="gi-c">${idx + 1}</td>
      <td class="gi-desc">
        <strong>${escapeHtml(it.description || "Freight Charges")}</strong>
      </td>
      <td class="gi-c gi-mono">${escapeHtml(it.hsnSac || "996511")}</td>
      <td class="gi-r gi-mono">${escapeHtml(String(it.qty ?? 1))} ${escapeHtml(it.unit || "")}</td>
      <td class="gi-r gi-mono">${escapeHtml(formatINR(it.rate))}</td>
      ${Number(inv.totalDiscount || 0) > 0 ? `<td class="gi-r gi-mono">${escapeHtml(formatINR(it.discount || 0))}</td>` : ""}
      <td class="gi-r gi-mono">${escapeHtml(formatINR(it.taxableValue))}</td>
      ${isInter
        ? `<td class="gi-r gi-mono">${escapeHtml(String(it.igstRate ?? it.gstRate ?? 0))}%<div class="gi-sub">${escapeHtml(formatINR(it.igstAmt || 0))}</div></td>`
        : `<td class="gi-r gi-mono">${escapeHtml(String(it.cgstRate ?? 0))}%<div class="gi-sub">${escapeHtml(formatINR(it.cgstAmt || 0))}</div></td>
           <td class="gi-r gi-mono">${escapeHtml(String(it.sgstRate ?? 0))}%<div class="gi-sub">${escapeHtml(formatINR(it.sgstAmt || 0))}</div></td>`
      }
      <td class="gi-r gi-mono"><strong>${escapeHtml(formatINR(it.lineTotal))}</strong></td>
    </tr>
  `).join("");

  const hasExtra = Number(inv.extraChargeAmount || 0) > 0;
  const extraRowHtml = hasExtra ? `
    <tr class="gi-extra-row">
      <td class="gi-c">${items.length + 1}</td>
      <td><strong>${escapeHtml(inv.extraChargeLabel || "Additional / Handling Charges")}</strong></td>
      <td class="gi-c gi-mono">${escapeHtml(items[0]?.hsnSac || "996511")}</td>
      <td class="gi-r gi-mono">1</td>
      <td class="gi-r gi-mono">${escapeHtml(formatINR(inv.extraChargeAmount))}</td>
      ${Number(inv.totalDiscount || 0) > 0 ? `<td class="gi-r gi-mono">₹0.00</td>` : ""}
      <td class="gi-r gi-mono">${escapeHtml(formatINR(inv.extraChargeAmount))}</td>
      ${isInter ? `<td class="gi-r gi-mono">—</td>` : `<td class="gi-r gi-mono">—</td><td class="gi-r gi-mono">—</td>`}
      <td class="gi-r gi-mono"><strong>${escapeHtml(formatINR(inv.extraChargeAmount))}</strong></td>
    </tr>` : "";

  const paymentsHtml = Array.isArray(inv.payments) && inv.payments.length
    ? `<div class="gi-payments-log">
        <div class="gi-section-label">Payment History</div>
        <table class="gi-mini-table">
          <thead><tr><th>Date</th><th>Mode</th><th>Reference / UTR</th><th class="gi-r">Amount</th></tr></thead>
          <tbody>
            ${inv.payments.map((p) => `
              <tr>
                <td>${escapeHtml(formatDateShort(p.date))}</td>
                <td>${escapeHtml(p.method || "UPI")}</td>
                <td class="gi-mono">${escapeHtml(p.reference || "—")}</td>
                <td class="gi-r gi-mono"><strong>${escapeHtml(formatINR(p.amount))}</strong></td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`
    : "";

  return `
    <article class="gst-sheet">
      <header class="gi-top">
        <div class="gi-seller-block">
          <div class="gi-brand-row">
            ${logoSrc ? `<img class="gi-logo" src="${escapeHtml(logoSrc)}" alt="${escapeHtml(seller.companyName || "Company logo")}" />` : ""}
            <div>
              <div class="gi-company-name">${escapeHtml(seller.companyName || "Company Name")}</div>
              ${seller.tradeName ? `<div class="gi-trade-name">${escapeHtml(seller.tradeName)}${seller.tagline ? ` · ${escapeHtml(seller.tagline)}` : ""}</div>` : ""}
            </div>
          </div>
          ${seller.address ? `<div class="gi-seller-line">${escapeHtml(seller.address)}</div>` : ""}
          ${sellerCityLine ? `<div class="gi-seller-line">${escapeHtml(sellerCityLine)}</div>` : ""}
          <div class="gi-seller-contacts">
            ${seller.phone ? `<span>Ph: ${escapeHtml(seller.phone)}</span>` : ""}
            ${seller.email ? `<span>${escapeHtml(seller.email)}</span>` : ""}
          </div>
          <div class="gi-seller-ids">
            ${seller.gstin ? `<span><strong>GSTIN:</strong> <span class="gi-mono">${escapeHtml(seller.gstin)}</span></span>` : ""}
            ${seller.pan ? `<span><strong>PAN:</strong> <span class="gi-mono">${escapeHtml(seller.pan)}</span></span>` : ""}
            ${seller.udyam ? `<span><strong>UDYAM:</strong> <span class="gi-mono">${escapeHtml(seller.udyam)}</span></span>` : ""}
            ${seller.cin ? `<span><strong>CIN:</strong> <span class="gi-mono">${escapeHtml(seller.cin)}</span></span>` : ""}
          </div>
        </div>
        <div class="gi-title-block">
          <div class="gi-doc-type">TAX INVOICE</div>
          <div class="gi-doc-sub">${rcm ? "Tax Payable on Reverse Charge (RCM)" : "Original for Recipient"}</div>
          <div class="gi-status-stamp is-${escapeHtml(status.key)}">${escapeHtml(status.label.toUpperCase())}</div>
          <dl class="gi-meta-dl">
            <div><dt>Invoice No.</dt><dd class="gi-mono">${escapeHtml(inv.invoiceNo || "—")}</dd></div>
            <div><dt>Invoice Date</dt><dd>${escapeHtml(formatDateShort(inv.invoiceDate))}</dd></div>
            ${inv.dueDate ? `<div><dt>Due Date</dt><dd>${escapeHtml(formatDateShort(inv.dueDate))}</dd></div>` : ""}
            <div><dt>Supply Type</dt><dd>${isInter ? "Inter-State (IGST)" : "Intra-State (CGST + SGST)"}</dd></div>
          </dl>
        </div>
      </header>

      <section class="gi-party-grid">
        <div class="gi-party-box">
          <div class="gi-section-label">Bill To (Customer)</div>
          <div class="gi-party-name">${escapeHtml(cust.name || "—")}</div>
          ${cust.contactName ? `<div class="gi-party-line">Attn: ${escapeHtml(cust.contactName)}</div>` : ""}
          ${cust.address ? `<div class="gi-party-line">${escapeHtml(cust.address)}</div>` : ""}
          <div class="gi-party-line">
            ${cust.state ? `State: ${escapeHtml(cust.state)}${cust.stateCode ? ` (${escapeHtml(cust.stateCode)})` : ""}` : ""}
          </div>
          <div class="gi-party-ids">
            ${cust.gstin ? `<span><strong>GSTIN:</strong> <span class="gi-mono">${escapeHtml(cust.gstin)}</span></span>` : `<span><strong>GSTIN:</strong> Unregistered / B2C</span>`}
            ${cust.phone ? `<span><strong>Ph:</strong> <span class="gi-mono">${escapeHtml(cust.phone)}</span></span>` : ""}
            ${cust.email ? `<span>${escapeHtml(cust.email)}</span>` : ""}
          </div>
        </div>
        <div class="gi-party-box gi-transport-box">
          <div class="gi-section-label">Consignment &amp; Supply Details</div>
          <dl class="gi-meta-dl">
            ${posText ? `<div><dt>Place of Supply</dt><dd>${escapeHtml(posText)}</dd></div>` : ""}
            ${(inv.routeFrom || inv.routeTo) ? `<div><dt>Route</dt><dd>${escapeHtml(inv.routeFrom || "—")} → ${escapeHtml(inv.routeTo || "—")}</dd></div>` : ""}
            ${inv.lrNo ? `<div><dt>LR / Bilty No.</dt><dd class="gi-mono">${escapeHtml(inv.lrNo)}</dd></div>` : ""}
            ${inv.vehicleNo ? `<div><dt>Vehicle No.</dt><dd class="gi-mono">${escapeHtml(inv.vehicleNo)}</dd></div>` : ""}
            ${inv.eWayBillNo ? `<div><dt>E-Way Bill No.</dt><dd class="gi-mono">${escapeHtml(inv.eWayBillNo)}</dd></div>` : ""}
            <div><dt>Reverse Charge</dt><dd>${rcm ? "YES — Payable by Recipient" : "NO"}</dd></div>
          </dl>
        </div>
      </section>

      <div class="gi-table-wrap">
        <table class="gi-items-table">
          <thead>
            <tr>
              <th style="width:36px;" class="gi-c">#</th>
              <th>Description of Goods / Services</th>
              <th style="width:76px;" class="gi-c">HSN/SAC</th>
              <th style="width:76px;" class="gi-r">Qty</th>
              <th style="width:90px;" class="gi-r">Rate</th>
              ${Number(inv.totalDiscount || 0) > 0 ? `<th style="width:80px;" class="gi-r">Disc.</th>` : ""}
              <th style="width:96px;" class="gi-r">Taxable</th>
              ${isInter
                ? `<th style="width:94px;" class="gi-r">IGST</th>`
                : `<th style="width:84px;" class="gi-r">CGST</th>
                   <th style="width:84px;" class="gi-r">SGST</th>`
              }
              <th style="width:100px;" class="gi-r">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
            ${extraRowHtml}
          </tbody>
        </table>
      </div>

      <section class="gi-summary-grid">
        <div class="gi-left-col">
          <div class="gi-words-box">
            <div class="gi-section-label">Invoice Amount in Words</div>
            <strong>${escapeHtml(amountInWordsINR(inv.grandTotal))}</strong>
            ${rcm ? `<p class="gi-rcm-note">Note: Under GTA Reverse Charge Mechanism (RCM), GST of ${escapeHtml(formatINR(inv.taxTotal))} is payable directly by the recipient/consignor to the Government.</p>` : ""}
          </div>

          ${hasBank ? `
            <div class="gi-bank-box">
              <div class="gi-bank-details">
                <div class="gi-section-label">Bank &amp; Payment Details</div>
                ${seller.accountName ? `<div><span>A/C Name:</span> <strong>${escapeHtml(seller.accountName)}</strong></div>` : ""}
                ${seller.bankName ? `<div><span>Bank:</span> <strong>${escapeHtml(seller.bankName)}${seller.branch ? `, ${escapeHtml(seller.branch)}` : ""}</strong></div>` : ""}
                ${seller.accountNumber ? `<div><span>A/C No:</span> <strong class="gi-mono">${escapeHtml(seller.accountNumber)}</strong></div>` : ""}
                ${seller.ifsc ? `<div><span>IFSC:</span> <strong class="gi-mono">${escapeHtml(seller.ifsc)}</strong></div>` : ""}
                ${seller.upiId ? `<div><span>UPI ID:</span> <strong class="gi-mono">${escapeHtml(seller.upiId)}</strong></div>` : ""}
              </div>
              ${safeQr && Number(inv.balanceDue || 0) > 0.01 ? `
                <div class="gi-qr-box">
                  <img src="${escapeHtml(safeQr)}" alt="UPI payment QR code" width="110" height="110" />
                  <span>Scan to Pay ${escapeHtml(formatINR(inv.balanceDue, { decimals: 0 }))}</span>
                  ${safeUpi ? `<a class="gi-upi-link no-print" href="${escapeHtml(safeUpi)}">Open UPI App</a>` : ""}
                </div>` : ""}
            </div>` : ""}

          ${paymentsHtml}
        </div>

        <div class="gi-totals-box">
          <div class="gi-tot-row"><span>Taxable Value</span><strong class="gi-mono">${escapeHtml(formatINR(inv.taxableTotal))}</strong></div>
          ${isInter
            ? `<div class="gi-tot-row"><span>IGST${rcm ? " (RCM)" : ""}</span><strong class="gi-mono">${escapeHtml(formatINR(inv.igstTotal))}</strong></div>`
            : `<div class="gi-tot-row"><span>CGST${rcm ? " (RCM)" : ""}</span><strong class="gi-mono">${escapeHtml(formatINR(inv.cgstTotal))}</strong></div>
               <div class="gi-tot-row"><span>SGST${rcm ? " (RCM)" : ""}</span><strong class="gi-mono">${escapeHtml(formatINR(inv.sgstTotal))}</strong></div>`
          }
          ${Number(inv.totalDiscount || 0) > 0 ? `<div class="gi-tot-row gi-muted"><span>Total Discount</span><span class="gi-mono">- ${escapeHtml(formatINR(inv.totalDiscount))}</span></div>` : ""}
          ${Math.abs(Number(inv.roundOff || 0)) > 0.001 ? `<div class="gi-tot-row gi-muted"><span>Round Off</span><span class="gi-mono">${inv.roundOff > 0 ? "+" : ""}${escapeHtml(formatINR(inv.roundOff))}</span></div>` : ""}
          <div class="gi-tot-row gi-grand"><span>Grand Total</span><strong class="gi-mono">${escapeHtml(formatINR(inv.grandTotal))}</strong></div>
          <div class="gi-tot-row gi-paid"><span>Amount Paid</span><strong class="gi-mono">${escapeHtml(formatINR(inv.paidAmount || 0))}</strong></div>
          <div class="gi-tot-row gi-balance ${Number(inv.balanceDue || 0) <= 0.01 ? "is-cleared" : ""}">
            <span>Balance Due</span>
            <strong class="gi-mono">${escapeHtml(formatINR(inv.balanceDue || 0))}</strong>
          </div>
        </div>
      </section>

      ${inv.notes ? `<div class="gi-notes-box"><div class="gi-section-label">Remarks / Notes</div><p>${escapeHtml(inv.notes)}</p></div>` : ""}

      <footer class="gi-footer">
        <div class="gi-terms">
          <div class="gi-section-label">Terms &amp; Conditions</div>
          ${termsLines.length
            ? termsLines.map((l) => `<div>${escapeHtml(l)}</div>`).join("")
            : "<div>Payment due as per agreed terms.</div>"}
        </div>
        <div class="gi-sign">
          <div>For <strong>${escapeHtml(seller.companyName || "Company")}</strong></div>
          <div class="gi-sign-space"></div>
          <div class="gi-sign-label">${escapeHtml(seller.signatureLabel || "Authorized Signatory")}</div>
        </div>
      </footer>
    </article>`;
}
