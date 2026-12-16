// email-health.js — domain email authentication via Google
// DNS-over-HTTPS (no key): SPF, DKIM (common selector probing, scope
// stated), DMARC, MX. Gives a score, evidence and example records.
// This is the same SPF/DMARC signal the security layer mentions —
// presented once here in depth, never double-deducted elsewhere.

const DOH = "https://dns.google/resolve";
export const DKIM_SELECTORS = ["google", "default", "selector1", "selector2",
  "k1", "k2", "mail", "dkim", "s1", "s2", "zoho", "protonmail"];

async function doh(name, type, fetchImpl, timeoutMs) {
  const resp = await fetchImpl(
    `${DOH}?name=${encodeURIComponent(name)}&type=${type}`,
    { headers: { Accept: "application/dns-json" },
      signal: AbortSignal.timeout(timeoutMs) });
  if (!resp.ok) throw new Error(`DNS-over-HTTPS HTTP ${resp.status}`);
  return resp.json();
}
const txtRecords = (data) => (data?.Answer || [])
  .map((a) => String(a.data || "").replace(/^"|"$/g, "").replace(/" "/g, ""));

export function scoreEmailHealth({ domain, spf, dkim, dmarc, mx }) {
  const checks = [];
  const C = (id, points, status, title, evidence, consequence, fix) =>
    checks.push({ id, points, status, title, evidence, consequence, fix });
  C("mail-spf", 30, spf ? "pass" : "fail",
    { en: "SPF record", zh: "SPF 紀錄" },
    { en: spf || "No v=spf1 TXT record found.", zh: spf || "找不到 v=spf1 TXT 紀錄。" },
    { en: "Without SPF, anyone can spoof mail from your domain and receivers cannot tell.",
      zh: "沒有 SPF，任何人都能冒用你的網域寄信，收信方分不出來。" },
    { en: "Add a TXT record, e.g. v=spf1 include:_spf.google.com ~all (adjust to your mail provider).",
      zh: "加 TXT 紀錄，例如 v=spf1 include:_spf.google.com ~all（依你的郵件服務調整）。" });
  C("mail-dkim", 30, dkim.found.length ? "pass" : "warn",
    { en: "DKIM signature key", zh: "DKIM 簽章金鑰" },
    { en: dkim.found.length
        ? `Found selector(s): ${dkim.found.join(", ")} (probed ${dkim.probed.length} common selectors).`
        : `No DKIM key on the ${dkim.probed.length} common selectors probed (${dkim.probed.join(", ")}). A custom selector would not be seen here.`,
      zh: dkim.found.length
        ? `找到 selector：${dkim.found.join("、")}（探測了 ${dkim.probed.length} 個常見 selector）。`
        : `探測的 ${dkim.probed.length} 個常見 selector（${dkim.probed.join("、")}）都沒有 DKIM 金鑰。自訂 selector 在這裡看不到。` },
    { en: "Without DKIM, forwarded mail often fails authentication and lands in spam.",
      zh: "沒有 DKIM，被轉寄的信常驗證失敗、進垃圾桶。" },
    { en: "Enable DKIM in your mail provider and publish the TXT record it gives you (e.g. google._domainkey).",
      zh: "在郵件服務開啟 DKIM，發布它給的 TXT 紀錄（例如 google._domainkey）。" });
  const policy = dmarc?.match(/p\s*=\s*(none|quarantine|reject)/i)?.[1]?.toLowerCase();
  C("mail-dmarc", 30, !dmarc ? "fail" : policy === "none" ? "warn" : "pass",
    { en: "DMARC policy", zh: "DMARC 政策" },
    { en: dmarc || "No _dmarc TXT record found.",
      zh: dmarc || "找不到 _dmarc TXT 紀錄。" },
    { en: "Without DMARC, receivers decide on their own what to do with spoofed mail — usually deliver it.",
      zh: "沒有 DMARC，收信方自己決定怎麼處理冒名信——通常照樣送達。" },
    { en: "Start with TXT at _dmarc: v=DMARC1; p=none; rua=mailto:you@example.com — watch reports, then move to p=quarantine / p=reject.",
      zh: "先在 _dmarc 加 TXT：v=DMARC1; p=none; rua=mailto:you@example.com——看報告後再進到 p=quarantine／p=reject。" });
  C("mail-mx", 10, mx.length ? "pass" : "warn",
    { en: "MX records (can receive mail)", zh: "MX 紀錄（能收信）" },
    { en: mx.length ? mx.join(", ") : "No MX records; this domain cannot receive mail.",
      zh: mx.length ? mx.join("、") : "沒有 MX 紀錄，這個網域收不到信。" },
    { en: "No MX is fine for a send-only domain; a business domain without it loses customer mail.",
      zh: "只寄不收的網域沒 MX 沒關係；做生意用的網域沒有會漏掉客人來信。" },
    { en: "Add the MX records your mail provider gives you.", zh: "加上郵件服務給的 MX 紀錄。" });

  const earned = checks.reduce((s, c) =>
    s + (c.status === "pass" ? c.points : c.status === "warn" ? c.points / 2 : 0), 0);
  return {
    kind: "email-health", domain, score: Math.round(earned), checks,
    boundary: {
      en: `DKIM probing covers ${DKIM_SELECTORS.length} common selectors only; a custom selector is invisible to this check and that is stated, not scored as proof of absence.`,
      zh: `DKIM 只探測 ${DKIM_SELECTORS.length} 個常見 selector；自訂 selector 這裡看不到，會明說、不當成確定沒有。`,
    },
  };
}

export async function checkEmailHealth(domain, { fetchImpl = fetch,
  timeoutMs = 15000 } = {}) {
  const host = String(domain || "").trim().toLowerCase()
    .replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host)) {
    const err = new Error("Enter a domain like example.com. 請輸入網域，例如 example.com。");
    err.code = "invalid-domain";
    throw err;
  }
  const [spfData, dmarcData, mxData] = await Promise.all([
    doh(host, "TXT", fetchImpl, timeoutMs),
    doh(`_dmarc.${host}`, "TXT", fetchImpl, timeoutMs),
    doh(host, "MX", fetchImpl, timeoutMs),
  ]);
  const dkimResults = await Promise.all(DKIM_SELECTORS.map(async (sel) => {
    try {
      const data = await doh(`${sel}._domainkey.${host}`, "TXT", fetchImpl, timeoutMs);
      const hit = txtRecords(data).some((t) => /v=DKIM1|p=[A-Za-z0-9+/=]{20,}/.test(t));
      return hit ? sel : null;
    } catch { return null; }
  }));
  return scoreEmailHealth({
    domain: host,
    spf: txtRecords(spfData).find((t) => t.toLowerCase().startsWith("v=spf1")) || null,
    dmarc: txtRecords(dmarcData).find((t) => t.toLowerCase().startsWith("v=dmarc1")) || null,
    mx: (mxData?.Answer || []).map((a) => String(a.data || "").trim()),
    dkim: { found: dkimResults.filter(Boolean), probed: DKIM_SELECTORS },
  });
}
