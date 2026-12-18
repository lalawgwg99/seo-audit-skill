// Weekly email tracking subscriptions.
// Storage: Cloudflare KV binding SUBSCRIBE_KV. Sending: Resend
// (env RESEND_API_KEY + MAIL_FROM). Both are optional at deploy time:
// when unconfigured this returns an honest 503 with setup steps
// instead of pretending mail will be sent. Note: Resend's free tier
// without a verified domain can only send to the account owner —
// verify a sending domain to mail subscribers.
// Flow: POST {email,url} -> stored pending + confirm mail ->
// GET ?confirm=TOKEN activates -> GET ?unsubscribe=TOKEN deletes.
// Weekly re-audit runs in workers/subscribe-cron (separate Worker
// with a cron trigger; Pages has no cron).

import { validateSubscription, newToken, MAX_PER_EMAIL, PRIVACY_NOTE }
  from "../../src/subscribe.js";

const CORS = { "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS" };
const hits = new Map();
function rateLimited(request) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => t > now - 3600_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 10; // 10 subscription attempts/hour/IP
}

async function sendMail(env, { to, subject, text }) {
  if (!env.RESEND_API_KEY) return { sent: false, reason: "no-mail-channel" };
  const resp = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM || "Site Health <onboarding@resend.dev>",
      to, subject, text }),
  });
  return { sent: resp.ok, status: resp.status };
}

const notConfigured = () => Response.json({
  error: "Email tracking is not switched on yet on this deployment.",
  errorZh: "這個部署還沒開通 Email 追蹤。",
  code: "subscribe-not-configured",
  setup: [
    "Create a Cloudflare KV namespace and bind it as SUBSCRIBE_KV (Pages > Settings > Bindings).",
    "Set RESEND_API_KEY (and MAIL_FROM with a verified domain — free tier without one only mails the account owner).",
    "Deploy workers/subscribe-cron with the same KV binding for the weekly re-audit.",
  ],
  privacy: PRIVACY_NOTE,
}, { status: 503, headers: CORS });

// KV list() returns at most 1000 keys per call; page through with the
// cursor or the per-email cap silently undercounts past 1000 subs.
export async function countSubscriptions(kv, email) {
  let mine = 0;
  let cursor;
  do {
    const page = await kv.list({ prefix: "sub:", ...(cursor ? { cursor } : {}) });
    for (const key of page.keys) {
      const raw = await kv.get(key.name);
      if (raw && JSON.parse(raw).email === email) mine++;
      if (mine >= MAX_PER_EMAIL) return mine;
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return mine;
}

export async function onRequestOptions() {
  return new Response(null, { headers: CORS });
}

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const kv = env.SUBSCRIBE_KV;
  if (!kv) return notConfigured();
  const confirm = params.get("confirm");
  const unsubscribe = params.get("unsubscribe");
  if (confirm) {
    const raw = await kv.get(`pending:${confirm}`);
    if (!raw) return Response.json({ error: "Confirm link expired or already used.",
      errorZh: "確認連結已失效或已使用。", code: "confirm-invalid" },
      { status: 404, headers: CORS });
    const sub = JSON.parse(raw);
    await kv.put(`sub:${sub.id}`, JSON.stringify({ ...sub, active: true,
      confirmedAt: new Date().toISOString() }));
    await kv.delete(`pending:${confirm}`);
    return Response.json({ ok: true,
      message: "Tracking active. One report a week; unsubscribe link in every mail.",
      messageZh: "追蹤已啟用。每週一封報告，每封都有一鍵退訂。" }, { headers: CORS });
  }
  if (unsubscribe) {
    const raw = await kv.get(`sub:${unsubscribe}`);
    if (raw) await kv.delete(`sub:${unsubscribe}`);
    return Response.json({ ok: true,
      message: "Unsubscribed and deleted.", messageZh: "已退訂並刪除資料。" },
      { headers: CORS });
  }
  return Response.json({ privacy: PRIVACY_NOTE,
    configured: true, mailChannel: !!env.RESEND_API_KEY }, { headers: CORS });
}

export async function onRequestPost({ request, env }) {
  const kv = env.SUBSCRIBE_KV;
  if (!kv) return notConfigured();
  if (rateLimited(request)) {
    return Response.json({ error: "Too many attempts. Try again later.",
      errorZh: "嘗試太頻繁，等一下再試。", code: "rate-limited" },
      { status: 429, headers: CORS });
  }
  const body = await request.json().catch(() => ({}));
  const valid = validateSubscription(body);
  if (!valid.ok) {
    return Response.json({ error: valid.message.en, errorZh: valid.message.zh,
      code: valid.code }, { status: 400, headers: CORS });
  }
  const mine = await countSubscriptions(kv, valid.email);
  if (mine >= MAX_PER_EMAIL) {
    return Response.json({
      error: `This email already tracks ${MAX_PER_EMAIL} URLs (the cap).`,
      errorZh: `這個信箱已追蹤 ${MAX_PER_EMAIL} 個網址（上限）。`,
      code: "subscription-cap" }, { status: 400, headers: CORS });
  }
  const id = newToken();
  const confirmToken = newToken();
  const sub = { id, email: valid.email, url: valid.url, active: false,
    createdAt: new Date().toISOString(), snapshot: null };
  await kv.put(`pending:${confirmToken}`, JSON.stringify(sub),
    { expirationTtl: 86400 });
  const origin = new URL(request.url).origin;
  const mail = await sendMail(env, {
    to: valid.email,
    subject: "確認訂閱網站健檢追蹤 / Confirm site health tracking",
    text: `你訂閱了每週追蹤 ${valid.url} 的健檢分數。\n`
      + `點這個連結確認（24 小時內有效）：${origin}/api/subscribe?confirm=${confirmToken}\n`
      + `不是你訂閱的就忽略這封信，什麼都不會發生。\n\n`
      + `Confirm weekly tracking for ${valid.url}:\n`
      + `${origin}/api/subscribe?confirm=${confirmToken}\n`
      + `If this was not you, ignore this mail.`,
  });
  return Response.json({
    ok: true,
    mailSent: mail.sent,
    message: mail.sent
      ? "Confirm mail sent — click the link to activate."
      : "Subscription stored, but the mail channel is not configured, so no confirm mail could be sent yet.",
    messageZh: mail.sent
      ? "確認信已寄出，點連結啟用追蹤。"
      : "訂閱已儲存，但寄信通道尚未設定，確認信還寄不出去。",
    privacy: PRIVACY_NOTE,
  }, { headers: CORS });
}
