// pagespeed.js — optional Google PageSpeed Insights (PSI) lab + field
// metrics for the CLI. The web checker stays a static estimate; only
// the CLI offers this measured path, with the source and the lab/field
// distinction always labelled. No key: PSI's keyless quota is small
// and often exhausted — when the API refuses, we say a (free) key is
// needed instead of inventing numbers.

const PSI_ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const round = (v, places = 0) => (v === null ? null
  : Math.round(v * 10 ** places) / 10 ** places);

export function parsePageSpeed(data, strategy = "mobile") {
  const lh = data?.lighthouseResult || {};
  const audits = lh.audits || {};
  const field = data?.loadingExperience?.metrics || {};
  const fieldCls = num(field.CUMULATIVE_LAYOUT_SHIFT_SCORE?.percentile);
  return {
    source: "Google PageSpeed Insights",
    strategy,
    lab: {
      note: {
        en: "Lab data: one simulated load in Google's test environment.",
        zh: "實驗室數據：Google 測試環境模擬載入一次的結果。",
      },
      performanceScore: num(lh.categories?.performance?.score) !== null
        ? Math.round(lh.categories.performance.score * 100) : null,
      lcpMs: round(num(audits["largest-contentful-paint"]?.numericValue)),
      cls: round(num(audits["cumulative-layout-shift"]?.numericValue), 3),
      inpMs: round(num(audits["interaction-to-next-paint"]?.numericValue)),
      tbtMs: round(num(audits["total-blocking-time"]?.numericValue)),
      fcpMs: round(num(audits["first-contentful-paint"]?.numericValue)),
    },
    field: {
      note: {
        en: "Field data: real Chrome users over the last 28 days (CrUX). Absent when the site has too little traffic — that is not a failure.",
        zh: "真實使用者數據：過去 28 天真實 Chrome 使用者（CrUX）。流量太少的站會沒有這份數據，那不是網站壞掉。",
      },
      overallCategory: data?.loadingExperience?.overall_category || null,
      lcpMs: round(num(field.LARGEST_CONTENTFUL_PAINT_MS?.percentile)),
      // CrUX reports CLS percentile x100 (5 means 0.05).
      cls: fieldCls === null ? null : round(fieldCls / 100, 3),
      inpMs: round(num(field.INTERACTION_TO_NEXT_PAINT?.percentile)),
    },
  };
}

export async function fetchPageSpeed(url, { key = null, strategy = "mobile",
  fetchImpl = fetch, timeoutMs = 60000 } = {}) {
  const params = new URLSearchParams({
    url, strategy, category: "performance",
  });
  if (key) params.set("key", key);
  let resp;
  try {
    resp = await fetchImpl(`${PSI_ENDPOINT}?${params}`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new Error(
      `PageSpeed Insights request failed (${err?.message || err}). `
      + "No measured data was produced; the static estimate above still stands.");
  }
  const data = await resp.json().catch(() => null);
  if (!resp.ok || data?.error) {
    const msg = data?.error?.message || `HTTP ${resp.status}`;
    if (resp.status === 429 || /quota|rate/i.test(msg)) {
      throw new Error(
        "PageSpeed Insights quota exceeded for keyless requests. "
        + "Get a free API key (Google Cloud Console > PageSpeed Insights API) "
        + "and pass --psi-key KEY or set PSI_API_KEY. "
        + "免費配額用完了，請申請免費 key 後用 --psi-key 或環境變數 PSI_API_KEY 提供。");
    }
    throw new Error(`PageSpeed Insights error: ${msg}. No measured data was produced.`);
  }
  return parsePageSpeed(data, strategy);
}
