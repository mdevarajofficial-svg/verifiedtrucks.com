const LEADS_DB =
  "https://gen-lang-client-0967001467-default-rtdb.asia-southeast1.firebasedatabase.app";

export async function saveLiveLead(payload) {
  const body = {
    ...payload,
    createdAt: { ".sv": "timestamp" },
    createdAtMs: Date.now(),
  };
  const res = await fetch(`${LEADS_DB}/leads.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Live leads database ${res.status}${text ? `: ${text.slice(0, 180)}` : ""}`);
  }
  return res.json();
}
