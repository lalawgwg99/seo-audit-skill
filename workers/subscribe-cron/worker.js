// Weekly re-audit worker for email tracking subscriptions.
// Deploy separately (Pages has no cron):
//   cd workers/subscribe-cron && npx wrangler deploy
// Bind the same KV namespace as SUBSCRIBE_KV and set RESEND_API_KEY /
// MAIL_FROM secrets. Cron: Mondays 01:00 UTC (see wrangler.toml).
// SSL expiry is not checked here (Workers cannot read peer certs);
// the CLI --ssl flag covers it locally.

import { auditUrl } from "../../src/fetch-audit.js";
import { trackingChanges } from "../../src/subscribe.js";

async function sendMail(env, { to, subject, text }) {
  if (!env.RESEND_API_KEY) return false;
  const resp = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM || "Site Health <onboarding@resend.dev>",
      to, subject, text }),
  });
  return resp.ok;
}

export default {
  async scheduled(_event, env) {
    const kv = env.SUBSCRIBE_KV;
    if (!kv) return;
    const origin = env.SITE_ORIGIN || "https://seo-audit-skill.pages.dev";
    const list = await kv.list({ prefix: "sub:" });
    for (const key of list.keys) {
      const raw = await kv.get(key.name);
      if (!raw) continue;
      const sub = JSON.parse(raw);
      if (!sub.active) continue;
      let report;
      try { report = await auditUrl(sub.url); }
      catch { continue; } // unreachable this week; try again next week
      const diff = trackingChanges(sub.snapshot, report);
      const lines = [
        `${sub.url} 每週健檢`,
        `SEO ${diff.scores.seo ?? "—"} · 設計 ${diff.scores.design ?? "—"} · 安全 ${diff.scores.security ?? "—"}`,
      ];
      for (const c of diff.changes) {
        lines.push(`變化：${c.subject} ${c.before} → ${c.after}（${c.delta > 0 ? "+" : ""}${c.delta}）`);
      }
      for (const p of diff.newP0) lines.push(`新 P0：${p.title.zh}`);
      for (const h of diff.lostHeaders) lines.push(`安全標頭消失：${h}`);
      if (!diff.changes.length && !diff.newP0.length && !diff.lostHeaders.length) {
        lines.push("本週沒有變化。");
      }
      lines.push(`完整報告：${origin}/?url=${encodeURIComponent(sub.url)}`);
      lines.push(`退訂（一鍵刪除）：${origin}/api/subscribe?unsubscribe=${sub.id}`);
      await sendMail(env, { to: sub.email,
        subject: `每週健檢：${sub.url}`, text: lines.join("\n") });
      await kv.put(key.name, JSON.stringify({ ...sub, snapshot: diff.snapshot }));
    }
  },
};
