// safebrowsing.js — Google Safe Browsing Lookup API v4: is this URL
// listed for phishing/malware? Needs the user's own (free) Google
// Cloud API key. Lookup API is free for non-commercial use only;
// commercial use requires Google Web Risk (documented in README).

const SB_ENDPOINT = "https://safebrowsing.googleapis.com/v4/threatMatches:find";

export function parseSafeBrowsing(data) {
  const matches = (data?.matches || []).map((m) => ({
    threatType: m.threatType,
    platformType: m.platformType,
    url: m.threat?.url || null,
  }));
  return { source: "Google Safe Browsing Lookup API", listed: matches.length > 0, matches };
}

export async function fetchSafeBrowsing(url, { key = null,
  fetchImpl = fetch, timeoutMs = 30000 } = {}) {
  if (!key) {
    throw new Error(
      "Safe Browsing needs your own free Google Cloud API key: pass "
      + "--psi-key KEY or set GOOGLE_API_KEY. 需要你自己的免費 Google Cloud API key。");
  }
  let resp;
  try {
    resp = await fetchImpl(`${SB_ENDPOINT}?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client: { clientId: "seo-audit-skill", clientVersion: "1.4.0" },
        threatInfo: {
          threatTypes: ["MALWARE", "SOCIAL_ENGINEERING",
            "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
          platformTypes: ["ANY_PLATFORM"],
          threatEntryTypes: ["URL"],
          threatEntries: [{ url }],
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new Error(`Safe Browsing request failed (${err?.message || err}). No verdict was produced.`);
  }
  const data = await resp.json().catch(() => null);
  if (!resp.ok || data?.error) {
    throw new Error(`Safe Browsing error: ${data?.error?.message || `HTTP ${resp.status}`}. No verdict was produced.`);
  }
  return parseSafeBrowsing(data || {});
}

// Security-check item shape (same as src/security.js checks) so a hit
// flows into the action plan as P0 with a plain-language consequence.
export function safeBrowsingCheck(result) {
  if (!result) return null;
  if (!result.listed) {
    return {
      id: "sec-safe-browsing", source: "security", status: "pass",
      severity: "critical",
      title: { en: "Not listed by Google Safe Browsing", zh: "未被 Google 安全瀏覽列管" },
      evidence: { en: "Safe Browsing Lookup returned no matches.", zh: "Safe Browsing 查詢無命中紀錄。" },
      evidenceText: "Safe Browsing 查詢無命中紀錄。",
      fix: { en: "Nothing to do; keep the site clean and re-check after major changes.", zh: "不用處理；保持網站乾淨，大改版後再查一次。" },
      verify: { en: "Re-run with --safe-browsing.", zh: "用 --safe-browsing 重跑一次。" },
      effortHours: 0.5,
    };
  }
  const types = [...new Set(result.matches.map((m) => m.threatType))].join(", ");
  return {
    id: "sec-safe-browsing", source: "security", status: "fail",
    severity: "critical",
    title: { en: "Listed by Google Safe Browsing", zh: "被 Google 安全瀏覽列管（釣魚／惡意）" },
    evidence: {
      en: `Safe Browsing matches: ${types}. Chrome shows a full-page warning to visitors.`,
      zh: `Safe Browsing 命中：${types}。Chrome 會對客人顯示整頁警告。`,
    },
    evidenceText: `Safe Browsing 命中：${types}。Chrome 會對客人顯示整頁警告。`,
    fix: {
      en: "Clean the site first (remove injected pages/scripts, update everything, change passwords), then request a review in Google Search Console > Security issues. If it is a false positive, the same review form is the appeal path.",
      zh: "先清站（移除被注入的頁面／script、全部更新、改密碼），再到 Google Search Console「安全性問題」申請複查；若是誤判，同一個複查表單就是申訴管道。",
    },
    verify: { en: "Re-run with --safe-browsing until no matches; Search Console shows the issue cleared.", zh: "用 --safe-browsing 重跑到無命中，且 Search Console 顯示問題已解除。" },
    effortHours: 4,
  };
}
