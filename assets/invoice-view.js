import {
  escapeHtml,
  formatDateShort,
  formatINR,
  invoiceStatusMeta,
  renderGstInvoiceSheetHtml,
  safeImgSrc,
  safeUpiHref,
} from "./gst-shared.js";
import { runPdfButtonDownload } from "./pdf-export.js";

const params = new URLSearchParams(window.location.search);
const id = params.get("id") || "";
const token = params.get("token") || "";

const loadingEl = document.getElementById("pub-inv-loading");
const errEl = document.getElementById("pub-inv-error");
const errMsgEl = document.getElementById("pub-inv-error-msg");
const payBarEl = document.getElementById("pub-pay-bar");
const mountEl = document.getElementById("pub-inv-mount");
const pdfBtn = document.getElementById("pub-pdf-btn");
const printBtn = document.getElementById("pub-print-btn");
const topUpiBtn = document.getElementById("pub-upi-top-btn");
const brandNameEl = document.getElementById("pub-brand-name");
let currentInvoiceNo = "invoice";

function showError(msg) {
  if (loadingEl) loadingEl.hidden = true;
  if (errEl) errEl.hidden = false;
  if (errMsgEl) errMsgEl.textContent = msg;
}

async function copyValue(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    const prev = btn.textContent;
    btn.textContent = "Copied!";
    setTimeout(() => { btn.textContent = prev; }, 1600);
  } catch {
    /* ignore */
  }
}

function triggerPdfDownload(btn) {
  const sheet = mountEl?.querySelector(".gst-sheet");
  runPdfButtonDownload(btn, sheet, `GST-Invoice-${currentInvoiceNo}`, {}, (err) => {
    if (errEl && errMsgEl) {
      errEl.hidden = false;
      errMsgEl.textContent = err?.message || "Could not create PDF. Please use the Print button instead.";
    }
  });
}

pdfBtn?.addEventListener("click", (e) => triggerPdfDownload(e.currentTarget));

printBtn?.addEventListener("click", () => {
  document.body.classList.add("printing-invoice");
  window.print();
  setTimeout(() => document.body.classList.remove("printing-invoice"), 1000);
});

async function load() {
  if (!id || !token) {
    showError("Missing invoice reference or security token. Please use the exact link sent by the transporter.");
    return;
  }
  try {
    const res = await fetch(`/api/billing/invoices/${encodeURIComponent(id)}/public?token=${encodeURIComponent(token)}`, {
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.invoice) {
      showError(data.error || "Invoice could not be found.");
      return;
    }
    const inv = data.invoice;
    const upiLink = safeUpiHref(data.upiLink || "");
    const qrSrc = safeImgSrc(data.upiQrDataUrl || "");
    const meta = invoiceStatusMeta(inv);
    const isPaid = meta.key === "paid" || Number(inv.balanceDue || 0) <= 0.01;

    currentInvoiceNo = inv.invoiceNo || inv.id || "invoice";
    document.title = `Invoice ${inv.invoiceNo} — ${inv.seller?.companyName || "Verified Trucks"}`;
    if (brandNameEl && inv.seller?.companyName) brandNameEl.textContent = inv.seller.companyName;
    if (loadingEl) loadingEl.hidden = true;
    if (pdfBtn) pdfBtn.hidden = false;
    if (printBtn) printBtn.hidden = false;
    if (topUpiBtn && upiLink && !isPaid) {
      topUpiBtn.href = upiLink;
      topUpiBtn.textContent = `Pay ${formatINR(inv.balanceDue, { decimals: 0 })} via UPI`;
      topUpiBtn.hidden = false;
    }

    if (payBarEl) {
      payBarEl.hidden = false;
      payBarEl.innerHTML = `
        <div class="pub-pay-main">
          <div>
            <span class="status-tag ${escapeHtml(meta.cls)}">${escapeHtml(meta.label)}</span>
            <h1 class="pub-pay-title">${isPaid ? "Payment Received — Thank You" : `Balance Due: ${escapeHtml(formatINR(inv.balanceDue))}`}</h1>
            <p class="pub-pay-sub">
              Invoice <strong class="tabular-mono">${escapeHtml(inv.invoiceNo)}</strong>
              ${inv.dueDate && !isPaid ? ` · Due ${escapeHtml(formatDateShort(inv.dueDate))}` : ""}
              · Total ${escapeHtml(formatINR(inv.grandTotal))}
              ${inv.paidAmount > 0 ? ` · Paid ${escapeHtml(formatINR(inv.paidAmount))}` : ""}
            </p>
            <div class="pub-pay-actions">
              ${upiLink && !isPaid ? `<a class="pf-btn-primary" href="${escapeHtml(upiLink)}">Pay via GPay / PhonePe / Paytm</a>` : ""}
              ${inv.seller?.upiId && !isPaid ? `<button type="button" class="pf-btn-outline" id="pub-copy-upi">Copy UPI: ${escapeHtml(inv.seller.upiId)}</button>` : ""}
              ${inv.seller?.accountNumber && !isPaid ? `<button type="button" class="pf-btn-outline" id="pub-copy-bank">Copy Bank A/C</button>` : ""}
              <button type="button" class="pf-btn-outline" id="pub-pdf-inline">Download PDF</button>
              <button type="button" class="pf-btn-outline" id="pub-print-inline">Print</button>
            </div>
          </div>
          ${qrSrc && !isPaid ? `
            <div class="pub-pay-qr">
              <img src="${escapeHtml(qrSrc)}" alt="UPI payment QR code" width="128" height="128" />
              <span>Scan to pay exact balance</span>
            </div>` : ""}
        </div>`;

      document.getElementById("pub-copy-upi")?.addEventListener("click", (e) => copyValue(inv.seller.upiId, e.currentTarget));
      document.getElementById("pub-copy-bank")?.addEventListener("click", (e) => {
        const text = [
          inv.seller.accountName,
          inv.seller.bankName,
          `A/C: ${inv.seller.accountNumber}`,
          inv.seller.ifsc ? `IFSC: ${inv.seller.ifsc}` : "",
        ].filter(Boolean).join(" | ");
        copyValue(text, e.currentTarget);
      });
      document.getElementById("pub-pdf-inline")?.addEventListener("click", (e) => triggerPdfDownload(e.currentTarget));
      document.getElementById("pub-print-inline")?.addEventListener("click", () => {
        document.body.classList.add("printing-invoice");
        window.print();
        setTimeout(() => document.body.classList.remove("printing-invoice"), 1000);
      });
    }

    if (mountEl) {
      mountEl.hidden = false;
      mountEl.innerHTML = renderGstInvoiceSheetHtml(inv, upiLink, qrSrc);
    }
  } catch {
    showError("Unable to load invoice right now. Please check your connection and try again.");
  }
}

load();
