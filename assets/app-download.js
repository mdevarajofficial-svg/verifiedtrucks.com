const apkBtn = document.getElementById("apk-download");
const playBtn = document.getElementById("play-download");
const iosBtn = document.getElementById("ios-download");
const apkNote = document.getElementById("apk-note");

function show(el, href) {
  if (!el || !href) return;
  el.href = href;
  el.hidden = false;
}

try {
  const links = await fetch("/assets/app-links.json", { cache: "no-store" }).then((r) => r.json());
  const apkUrl = links.apkUrl || "/downloads/load-market.apk";
  if (apkBtn) apkBtn.href = apkUrl;
  show(playBtn, links.playStoreUrl);
  show(iosBtn, links.appStoreUrl);

  const head = await fetch(apkUrl, { method: "HEAD", cache: "no-store" });
  if (!head.ok) throw new Error("missing apk");
  if (apkNote) apkNote.hidden = true;
} catch {
  if (apkNote) apkNote.hidden = false;
}
