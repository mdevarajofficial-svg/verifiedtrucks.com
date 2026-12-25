let _html2canvasPromise = null;
let _jspdfPromise = null;

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-vendor-src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "1") return resolve();
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.dataset.vendorSrc = src;
    s.addEventListener("load", () => {
      s.dataset.loaded = "1";
      resolve();
    }, { once: true });
    s.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
    document.head.appendChild(s);
  });
}

async function ensurePdfLibs() {
  if (!window.html2canvas) {
    if (!_html2canvasPromise) {
      _html2canvasPromise = loadScriptOnce("/vendor/html2canvas.min.js");
    }
    await _html2canvasPromise;
  }
  if (!window.jspdf?.jsPDF) {
    if (!_jspdfPromise) {
      _jspdfPromise = loadScriptOnce("/vendor/jspdf.umd.min.js");
    }
    await _jspdfPromise;
  }
  if (!window.html2canvas || !window.jspdf?.jsPDF) {
    throw new Error("PDF generator libraries could not be loaded.");
  }
  return { html2canvas: window.html2canvas, jsPDF: window.jspdf.jsPDF };
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Converts same-origin or CORS-enabled images into inline data URLs inside
 * the cloned PDF stage. If a third-party image blocks CORS, removes it from
 * the clone only so PDF export never fails with a tainted canvas error.
 */
async function sanitizeImagesForCanvas(root) {
  const imgs = Array.from(root.querySelectorAll("img"));
  await Promise.all(imgs.map(async (img) => {
    const rawSrc = img.getAttribute("src") || "";
    if (!rawSrc) {
      img.remove();
      return;
    }
    if (/^data:image\//i.test(rawSrc)) {
      if (!img.complete) {
        await new Promise((r) => {
          img.addEventListener("load", r, { once: true });
          img.addEventListener("error", r, { once: true });
          setTimeout(r, 2000);
        });
      }
      return;
    }
    try {
      const parsed = new URL(rawSrc, window.location.href);
      const isSameOrigin = parsed.origin === window.location.origin;
      const res = await fetch(parsed.href, {
        mode: isSameOrigin ? "same-origin" : "cors",
        credentials: isSameOrigin ? "same-origin" : "omit",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      if (!/^image\//i.test(blob.type)) throw new Error("Not an image");
      const dataUrl = await blobToDataUrl(blob);
      img.removeAttribute("crossorigin");
      img.src = dataUrl;
      await new Promise((r) => {
        if (img.complete) return r();
        img.addEventListener("load", r, { once: true });
        img.addEventListener("error", r, { once: true });
        setTimeout(r, 2000);
      });
    } catch {
      img.remove();
    }
  }));
}

function triggerBlobDownload(pdf, filename) {
  const safeName = safePdfFilename(filename);
  const blob = pdf.output("blob");
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = safeName;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  } catch {
    URL.revokeObjectURL(url);
    pdf.save(safeName);
  }
}

export function safePdfFilename(raw, fallback = "document") {
  const base = String(raw || fallback)
    .trim()
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return `${base || fallback}.pdf`;
}

/**
 * Renders any DOM sheet element into a crisp A4 portrait downloadable PDF.
 * Clones into an offscreen desktop-width stage (794px) so mobile devices
 * also produce clean full-width A4 documents with full header, logo, and footer.
 */
export async function downloadElementAsPdf(sourceEl, filename, options = {}) {
  if (!sourceEl) throw new Error("Nothing to export.");
  const { fitOnePage = false, stageWidth = 794, marginMm = 6 } = options;
  const { html2canvas, jsPDF } = await ensurePdfLibs();

  const wrapper = document.createElement("div");
  wrapper.setAttribute("aria-hidden", "true");
  wrapper.style.position = "absolute";
  wrapper.style.left = "-9999px";
  wrapper.style.top = "0";
  wrapper.style.width = `${stageWidth}px`;
  wrapper.style.background = "#ffffff";
  wrapper.style.padding = "0";
  wrapper.style.margin = "0";
  wrapper.style.pointerEvents = "none";
  wrapper.style.overflow = "visible";

  const clone = sourceEl.cloneNode(true);
  clone.style.width = "100%";
  clone.style.maxWidth = "none";
  clone.style.margin = "0";
  clone.style.boxShadow = "none";
  clone.style.borderRadius = "0";
  clone.style.background = "#ffffff";
  clone.style.opacity = "1";
  clone.style.visibility = "visible";
  // Ensure nested headers/footers/brands remain visible even if print CSS exists
  clone.querySelectorAll(".lrm-company-head, .gi-top").forEach((el) => {
    el.style.visibility = "visible";
    el.style.opacity = "1";
  });
  clone.querySelectorAll(".lrm-pod-zone").forEach((el) => {
    el.style.visibility = "visible";
    el.style.opacity = "1";
  });

  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  try {
    if (document.fonts?.ready) {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
    }
    await sanitizeImagesForCanvas(wrapper);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const captureHeight = Math.max(
      Math.ceil(wrapper.getBoundingClientRect().height),
      wrapper.scrollHeight,
      clone.scrollHeight,
      200,
    );

    const canvas = await html2canvas(wrapper, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#ffffff",
      logging: false,
      x: 0,
      y: 0,
      scrollX: 0,
      scrollY: 0,
      width: stageWidth,
      height: captureHeight,
      windowWidth: stageWidth,
      windowHeight: captureHeight,
    });

    if (!canvas || canvas.width === 0 || canvas.height === 0) {
      throw new Error("Rendered document canvas was empty.");
    }

    const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
    const pageW = 210;
    const pageH = 297;
    const usableW = pageW - marginMm * 2;
    const usableH = pageH - marginMm * 2;

    const imgW = usableW;
    const imgH = (canvas.height * imgW) / canvas.width;

    if (fitOnePage || imgH <= usableH * 1.1) {
      let drawW = imgW;
      let drawH = imgH;
      if (drawH > usableH) {
        const ratio = usableH / drawH;
        drawW = drawW * ratio;
        drawH = usableH;
      }
      const x = marginMm + (usableW - drawW) / 2;
      const y = marginMm;
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", x, y, drawW, drawH, undefined, "FAST");
    } else {
      const pxPerMm = canvas.width / usableW;
      const sliceHeightPx = Math.floor(usableH * pxPerMm);
      let offsetPx = 0;
      let pageIndex = 0;

      while (offsetPx < canvas.height) {
        const hPx = Math.min(sliceHeightPx, canvas.height - offsetPx);
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = hPx;
        const ctx = pageCanvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(canvas, 0, offsetPx, canvas.width, hPx, 0, 0, canvas.width, hPx);

        if (pageIndex > 0) pdf.addPage();
        const sliceMmH = (hPx * usableW) / canvas.width;
        pdf.addImage(pageCanvas.toDataURL("image/png"), "PNG", marginMm, marginMm, usableW, sliceMmH, undefined, "FAST");

        offsetPx += hPx;
        pageIndex += 1;
      }
    }

    triggerBlobDownload(pdf, filename);
  } finally {
    wrapper.remove();
  }
}

export async function runPdfButtonDownload(btn, getTarget, getFilename, options = {}, onError = null) {
  if (!btn || btn.dataset.pdfBusy === "1") return;
  const target = typeof getTarget === "function" ? getTarget() : getTarget;
  if (!target) {
    if (typeof onError === "function") onError(new Error("Document is still loading. Please try again."));
    return;
  }
  const prevText = btn.textContent;
  btn.dataset.pdfBusy = "1";
  btn.disabled = true;
  btn.textContent = "Creating PDF…";
  try {
    const name = typeof getFilename === "function" ? getFilename() : getFilename;
    await downloadElementAsPdf(target, name, options);
  } catch (err) {
    if (typeof onError === "function") onError(err);
    else console.error("PDF download failed:", err);
  } finally {
    btn.dataset.pdfBusy = "";
    btn.disabled = false;
    btn.textContent = prevText;
  }
}

export function resizeLogoFileToDataUrl(file, maxW = 320, maxH = 140) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(png|jpeg|webp)$/i.test(file.type)) {
      reject(new Error("Please select a PNG, JPG, or WebP logo image."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not load image file."));
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        let dataUrl = canvas.toDataURL("image/png");
        if (dataUrl.length > 180000) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          dataUrl = canvas.toDataURL("image/jpeg", 0.88);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export function sanitizeLogoInput(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(s) && s.length <= 220000) return s;
  if (s.startsWith("/") && !s.startsWith("//") && s.length <= 240 && !/[<>"']/.test(s)) return s;
  try {
    const parsed = new URL(s);
    if ((parsed.protocol === "https:" || parsed.protocol === "http:") && s.length <= 500) return parsed.toString();
  } catch {
    /* ignore */
  }
  return "";
}
