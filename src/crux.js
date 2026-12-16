// crux.js — Chrome UX Report API: real-user p75 field data for the
// last 28 days, labelled separately from Lighthouse lab data.
// Needs the user's own (free) Google Cloud API key. A 404 means the
// site has too little traffic for Google to publish data — that is
// stated plainly, never scored as zero.

const CRUX_ENDPOINT = "https://chromeuxreport.googleapis.com/v1/records:queryRecord";
const num = (v) => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

export function parseCrux(data, formFactor = "PHONE") {
  const metrics = data?.record?.metrics || {};
  const p75 = (id) => num(metrics[id]?.percentiles?.p75);
  return {
    source: "Chrome UX Report (CrUX) API",
    available: true,
    formFactor,
    period: {
      en: "Real Chrome users, last 28 days, 75th percentile (p75).",
      zh: "過去 28 天真實 Chrome 使用者，第 75 百分位（p75）。",
    },
    lcpMs: p75("largest_contentful_paint"),
    cls: p75("cumulative_layout_shift"),
    inpMs: p75("interaction_to_next_paint"),
    fcpMs: p75("first_contentful_paint"),
    ttfbMs: p75("experimental_time_to_first_byte"),
  };
}

export async function fetchCrux(url, { key = null, formFactor = "PHONE",
  fetchImpl = fetch, timeoutMs = 30000 } = {}) {
  if (!key) {
    throw new Error(
      "CrUX needs your own free Google Cloud API key: pass --psi-key KEY "
      + "or set GOOGLE_API_KEY. 需要你自己的免費 Google Cloud API key。");
  }
  let resp;
  try {
    resp = await fetchImpl(`${CRUX_ENDPOINT}?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, formFactor }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new Error(`CrUX request failed (${err?.message || err}). No field data was produced.`);
  }
  const data = await resp.json().catch(() => null);
  if (resp.status === 404) {
    return {
      source: "Chrome UX Report (CrUX) API",
      available: false,
      formFactor,
      note: {
        en: "Not enough visitors yet — Google has no real-user data for this URL. That is not a zero score; use the lab data instead.",
        zh: "訪客太少，Google 還沒有這個網址的真實使用者數據。這不是 0 分，先看實驗室數據就好。",
      },
    };
  }
  if (!resp.ok || data?.error) {
    throw new Error(`CrUX error: ${data?.error?.message || `HTTP ${resp.status}`}. No field data was produced.`);
  }
  return parseCrux(data, formFactor);
}
