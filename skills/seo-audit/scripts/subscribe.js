// subscribe.js — pure logic for weekly email tracking subscriptions.
// Storage/sending live in functions/api/subscribe.js (Cloudflare KV +
// Resend when configured). Rules: double opt-in (confirm link before
// anything is sent), one-click unsubscribe, max 5 tracked URLs per
// email, public URLs only. Privacy copy is part of the product.

export const MAX_PER_EMAIL = 5;

export function validateSubscription({ email, url } = {}) {
  const e = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) {
    return { ok: false, code: "invalid-email",
      message: { en: "That email address does not look right.",
        zh: "這個信箱看起來不對，請檢查一下。" } };
  }
  let u;
  try { u = new URL(/^https?:\/\//i.test(url || "") ? url : `https://${url}`); }
  catch {
    return { ok: false, code: "invalid-url",
      message: { en: "That URL does not look right.", zh: "這個網址看起來不對。" } };
  }
  if (!["http:", "https:"].includes(u.protocol)
    || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(u.hostname)) {
    return { ok: false, code: "blocked-url",
      message: { en: "Only public website URLs can be tracked.",
        zh: "只能追蹤公開網站的網址。" } };
  }
  return { ok: true, email: e, url: u.toString() };
}

export function newToken(random = () => crypto.randomUUID()) {
  return random().replace(/-/g, "");
}

export const PRIVACY_NOTE = {
  en: "We store only your email, the URL you track, and the last scores — nothing else. "
    + "Nothing is sent until you click the confirm link in your inbox. "
    + "Every report has a one-click unsubscribe that deletes the subscription immediately. "
    + "Max 5 tracked URLs per email.",
  zh: "我們只存你的信箱、追蹤的網址和上次分數，其他都不存。"
    + "你點了信箱裡的確認連結才會開始寄；每封報告都有一鍵退訂，退訂立刻刪除。"
    + "每個信箱最多追蹤 5 個網址。",
};

// Compare a fresh audit with the stored snapshot for the weekly mail.
export function trackingChanges(previous, report) {
  const now = {
    seo: report.score ?? report.averageScore ?? null,
    design: report.design?.score ?? null,
    security: report.security?.score ?? null,
  };
  const changes = [];
  if (previous?.scores) {
    for (const k of ["seo", "design", "security"]) {
      if (now[k] !== null && previous.scores[k] !== null
        && previous.scores[k] !== undefined && now[k] !== previous.scores[k]) {
        changes.push({ subject: k, before: previous.scores[k], after: now[k],
          delta: now[k] - previous.scores[k] });
      }
    }
  }
  const prevP0 = new Set(previous?.p0Ids || []);
  const newP0 = (report.actionPlan?.tiers?.P0 || [])
    .filter((i) => !prevP0.has(i.id))
    .map((i) => ({ id: i.id, title: i.title }));
  const secHeaders = (report.security?.checks || [])
    .filter((c) => c.id.startsWith("sec-header") || c.id === "sec-hsts")
    .map((c) => ({ id: c.id, status: c.status }));
  const prevHeaders = new Map((previous?.secHeaders || []).map((h) => [h.id, h.status]));
  const lostHeaders = secHeaders
    .filter((h) => prevHeaders.get(h.id) === "pass" && h.status !== "pass")
    .map((h) => h.id);
  return { scores: now, changes, newP0, lostHeaders,
    snapshot: { scores: now,
      p0Ids: (report.actionPlan?.tiers?.P0 || []).map((i) => i.id),
      secHeaders, auditedAt: new Date().toISOString() } };
}
