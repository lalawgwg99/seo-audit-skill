// security.js — passive security hygiene checks.
// Only public responses are inspected: response headers, the page HTML,
// and the existence + content signature of a short list of well-known
// sensitive paths. No injection, XSS, login or fuzzing probes — ever.
// This is a hygiene check, not a penetration test: finding nothing here
// does not mean a site has no vulnerabilities. Evidence for sensitive
// paths reports path + status only, never the content itself.

const bi = (en, zh) => ({ en, zh });

function check(id, status, severity, title, evidence, fix, effortHours = 0.5) {
  return {
    id, source: "security", status, severity, title,
    evidence, evidenceText: evidence.zh,
    fix,
    verify: bi(
      `Re-run: "${id}" should pass.`,
      `重測，「${id}」變 pass。`,
    ),
    effortHours,
  };
}

// Sensitive paths probed once per site. `signature` decides exposure by
// content shape so SPA fallbacks (HTTP 200 + index.html for every path)
// are never misread as a leak.
export const SENSITIVE_PATHS = [
  { path: "/.env", kind: "env" },
  { path: "/.git/HEAD", kind: "git-head" },
  { path: "/.git/config", kind: "git-config" },
  { path: "/.DS_Store", kind: "ds-store" },
  { path: "/backup.zip", kind: "zip" },
  { path: "/backup.sql", kind: "sql" },
  { path: "/wp-config.php.bak", kind: "php-bak" },
];

export function sensitiveSignature(kind, text, contentType = "") {
  if (!text) return false;
  const head = text.slice(0, 4096);
  const isHtml = /<!doctype html|<html[\s>]/i.test(head.slice(0, 512))
    || /text\/html/i.test(contentType);
  if (kind === "zip") return head.startsWith("PK\x03\x04") || head.startsWith("PK\x05\x06") || head.startsWith("PK\x07\x08");
  if (kind === "ds-store") return head.includes("Bud1") && !isHtml;
  if (isHtml) return false; // SPA fallback / soft-404 page, not a leak
  switch (kind) {
    case "env": {
      // Two or more KEY=value lines, or a single line whose key name
      // alone says secret (a one-line .env with one API key is still
      // a leak; a one-line config flag is not).
      // Case-insensitive: lowercase keys (api_key=...) are common in
      // real .env files and used to slip past as "not exposed".
      const lines = head.match(/^[A-Za-z][A-Za-z0-9_]{2,}\s*=\s*\S+/gm) || [];
      if (lines.length >= 2) return true;
      return lines.length === 1 &&
        /(KEY|SECRET|TOKEN|PASSWORD|PASSWD|DATABASE_URL|DSN|PRIVATE|CREDENTIAL)/i.test(lines[0]);
    }
    case "git-head":
      return /^ref:\s*refs\//m.test(head) || /^[0-9a-f]{40}\s*$/m.test(head);
    case "git-config":
      return /\[core\]/.test(head) && /repositoryformatversion/.test(head);
    case "sql":
      return /\b(CREATE TABLE|INSERT INTO|DROP TABLE)\b/i.test(head);
    case "php-bak":
      // With or without the <?php tag: DB constants / password
      // assignments are the signature either way.
      return /(DB_(NAME|USER|PASSWORD|HOST)|define\s*\(\s*['"][A-Z_]+['"]\s*,|\$[a-z_]*password\s*=)/i.test(head)
        && (/<\?php/.test(head) || /DB_|password/i.test(head));
    default:
      return false;
  }
}

// Directory-listing feature in a page body (autoindex pages).
export function looksLikeDirectoryListing(html) {
  if (!html) return false;
  return /<title>\s*Index of \//i.test(html)
    || (/Parent Directory/.test(html) && /<a href="\.\.\/"/.test(html));
}

const OLD_LIBS = [
  {
    name: "jQuery", re: /jquery[-./](\d+)\.(\d+)\.(\d+)/i,
    outdated: ([a, b]) => a < 3 || (a === 3 && b < 5),
    note: bi("jQuery before 3.5.0 has known XSS issues (e.g. CVE-2020-11022/11023).",
      "jQuery 3.5.0 之前有已知 XSS 漏洞（如 CVE-2020-11022/11023）。"),
  },
  {
    name: "AngularJS", re: /angular[-./](1)\.(\d+)\.(\d+)/i,
    outdated: () => true,
    note: bi("AngularJS 1.x is end-of-life since 2022 and no longer receives security fixes.",
      "AngularJS 1.x 已於 2022 年停止維護，不再有安全修補。"),
  },
  {
    name: "Bootstrap", re: /bootstrap[-./](\d+)\.(\d+)\.(\d+)/i,
    outdated: ([a, b, c]) => a < 3
      || (a === 3 && (b < 4 || (b === 4 && c < 1)))
      || (a === 4 && (b < 3 || (b === 3 && c < 1))),
    note: bi("Bootstrap before 3.4.1 / 4.3.1 has known XSS issues in its JS plugins.",
      "Bootstrap 3.4.1／4.3.1 之前的 JS 外掛有已知 XSS 漏洞。"),
  },
];

export function oldLibraryFindings(html) {
  const srcs = [...String(html || "").matchAll(/<script\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)]
    .map((m) => m[1] ?? m[2] ?? m[3]).filter(Boolean);
  const found = [];
  for (const src of srcs) {
    for (const lib of OLD_LIBS) {
      const m = src.match(lib.re);
      if (!m) continue;
      const ver = [Number(m[1]), Number(m[2]), Number(m[3])];
      if (lib.outdated(ver)) {
        found.push({ name: lib.name, version: ver.join("."), note: lib.note });
      }
    }
  }
  return found;
}

// securityChecks({ headers, html, finalUrl, status, httpsRedirect,
// sensitive }) — headers: plain object, lowercase keys; set-cookie may
// be an array. sensitive: [{ path, status, exposed }] from the probe
// step, or null when not probed (crawl sub-pages reuse the home result).
export function securityChecks({
  headers = {}, html = "", finalUrl = "", httpsRedirect = null, sensitive = null,
} = {}) {
  const h = (name) => {
    const v = headers[name];
    return Array.isArray(v) ? v.join(", ") : (v || "");
  };
  const isHttps = /^https:/i.test(finalUrl);
  const checks = [];
  const add = (...a) => checks.push(check(...a));

  // --- transport ---
  add("sec-https", isHttps ? "pass" : "fail", "critical",
    bi("Served over HTTPS", "使用 HTTPS"),
    isHttps
      ? bi(`Final URL is HTTPS: ${finalUrl}`, `最終網址是 HTTPS：${finalUrl}`)
      : bi(`Final URL is plain HTTP: ${finalUrl}`, `最終網址是未加密的 HTTP：${finalUrl}`),
    bi("Install a TLS certificate and redirect all HTTP traffic to HTTPS.",
      "安裝 TLS 憑證，把所有 HTTP 流量轉址到 HTTPS。"), 2);

  if (httpsRedirect !== null && isHttps) {
    add("sec-https-redirect", httpsRedirect ? "pass" : "warn", "major",
      bi("HTTP redirects to HTTPS", "HTTP 會強制跳轉 HTTPS"),
      httpsRedirect
        ? bi("The http:// address redirects to https://.", "http:// 位址會轉址到 https://。")
        : bi("The http:// address did not redirect to https:// — visitors typing the bare domain may land on the unencrypted version.",
            "http:// 位址沒有轉址到 https://——直接打網域的訪客可能落在未加密版本。"),
      bi("Add a permanent (301) redirect from http to https at the server/CDN.",
        "在伺服器／CDN 加上 http → https 的永久轉址（301）。"), 0.5);
  }

  const mixed = [
    ...String(html).matchAll(/<(?:img|script|link|iframe|source|video|audio)\b[^>]*(?:src|href)\s*=\s*(?:["']http:\/\/[^"']+|http:\/\/[^\s>]+)/gi),
    // srcset candidates, CSS url()/@import and meta refresh load
    // subresources too — http:// there is the same mixed content.
    ...String(html).matchAll(/\bsrcset\s*=\s*["'][^"']*http:\/\//gi),
    ...String(html).matchAll(/url\(\s*["']?http:\/\//gi),
    ...String(html).matchAll(/@import\s+(?:url\()?\s*["']http:\/\//gi),
    ...String(html).matchAll(/<meta\b[^>]*http-equiv\s*=\s*["']refresh["'][^>]*content\s*=\s*["'][^"']*http:\/\//gi),
  ];
  add("sec-mixed-content", mixed.length ? "fail" : "pass", "major",
    bi("No mixed content", "沒有混合內容"),
    mixed.length
      ? bi(`${mixed.length} resource(s) load over plain http:// on this page.`,
          `這一頁有 ${mixed.length} 個資源用未加密的 http:// 載入。`)
      : bi("No http:// subresources found in the HTML.", "HTML 裡沒有用 http:// 載入的資源。"),
    bi("Change subresource URLs to https:// (or protocol-relative) so browsers do not block or warn.",
      "把資源網址改成 https://，避免瀏覽器擋下或跳警告。"), 1);

  const insecureForms = [...String(html).matchAll(/<form\b[^>]*>/gi)]
    .map((m) => m[0])
    .filter((tag) => /action\s*=\s*["']http:\/\//i.test(tag));
  const passwordForms = [...String(html).matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)]
    .filter((m) => /type\s*=\s*["']password["']/i.test(m[0]))
    .filter((m) => {
      const tag = m[0].match(/<form\b[^>]*>/i)?.[0] || "";
      return /method\s*=\s*["']?get/i.test(tag) || /action\s*=\s*["']http:\/\//i.test(tag) || !isHttps;
    });
  const formIssues = insecureForms.length + passwordForms.length;
  add("sec-form-transport", formIssues ? "fail" : "pass", "critical",
    bi("Forms submit over HTTPS", "表單用 HTTPS 傳送"),
    formIssues
      ? bi(`${insecureForms.length} form(s) post to http://, ${passwordForms.length} password form(s) are not safely submitted.`,
          `${insecureForms.length} 個表單送到 http://，${passwordForms.length} 個密碼表單傳送方式不安全。`)
      : bi("No form submits over plain HTTP.", "沒有表單用未加密的 HTTP 傳送。"),
    bi("Point every form action at https:// and never send passwords with GET.",
      "所有表單 action 改 https://，密碼絕不用 GET 傳送。"), 1);

  // --- headers ---
  const csp = h("content-security-policy");
  const scriptSrc = (csp.match(/script-src([^;]*)/i) || csp.match(/default-src([^;]*)/i) || [])[1] || "";
  const cspUnsafe = /'unsafe-inline'|'unsafe-eval'/.test(scriptSrc);
  add("sec-csp", !csp ? "fail" : cspUnsafe ? "warn" : "pass", "major",
    bi("Content-Security-Policy header", "Content-Security-Policy 標頭"),
    !csp ? bi("No Content-Security-Policy header — the browser has no allowlist limiting where scripts may load from.",
          "沒有 Content-Security-Policy 標頭——瀏覽器沒有清單限制 script 能從哪裡載入。")
      : cspUnsafe ? bi(`CSP present but script sources allow 'unsafe-inline'/'unsafe-eval', which removes most XSS protection: ${csp.slice(0, 120)}`,
          `有 CSP，但 script 來源放行 'unsafe-inline'/'unsafe-eval'，XSS 防護大打折扣：${csp.slice(0, 120)}`)
      : bi(`CSP present without unsafe script sources: ${csp.slice(0, 120)}`, `有 CSP 且 script 來源未放行 unsafe：${csp.slice(0, 120)}`),
    bi("Add a Content-Security-Policy header, starting with default-src 'self' and loosening only what the site needs.",
      "加上 Content-Security-Policy 標頭，先用 default-src 'self'，只放寬網站真的需要的來源。"), 2);

  const hsts = h("strict-transport-security");
  const hstsAge = Number((hsts.match(/max-age\s*=\s*(\d+)/i) || [])[1]) || 0;
  const hstsStrong = hstsAge >= 15552000 && /includesubdomains/i.test(hsts);
  add("sec-hsts", !isHttps ? "warn" : !hsts ? "fail" : hstsStrong ? "pass" : "warn", "major",
    bi("HSTS header", "HSTS 標頭"),
    !hsts ? bi("No Strict-Transport-Security header — a first visit over http can still be downgraded.",
          "沒有 Strict-Transport-Security 標頭——第一次用 http 連進來仍可能被降級攻擊。")
      : hstsStrong ? bi(`HSTS strong (max-age ${hstsAge}, includeSubDomains).`, `HSTS 夠強（max-age ${hstsAge}、含子網域）。`)
      : bi(`HSTS present but weak: ${hsts.slice(0, 80)} — want max-age of 180+ days and includeSubDomains.`,
          `有 HSTS 但不夠強：${hsts.slice(0, 80)}——建議 max-age 180 天以上並含子網域。`),
    bi("Add Strict-Transport-Security: max-age=31536000; includeSubDomains once HTTPS is stable everywhere.",
      "HTTPS 全站穩定後，加上 Strict-Transport-Security: max-age=31536000; includeSubDomains。"), 0.5);

  const frame = h("x-frame-options") || (/frame-ancestors/i.test(csp) ? "frame-ancestors" : "");
  add("sec-frame", frame ? "pass" : "warn", "major",
    bi("Clickjacking protection (X-Frame-Options / frame-ancestors)", "防點擊劫持（X-Frame-Options／frame-ancestors）"),
    frame ? bi(`Framing restricted via: ${frame.slice(0, 80)}`, `已限制被嵌入：${frame.slice(0, 80)}`)
      : bi("Nothing stops other sites from embedding this page in an iframe (clickjacking).",
          "沒有任何設定阻止其他網站把這一頁嵌進 iframe（點擊劫持）。"),
    bi("Send X-Frame-Options: DENY (or SAMEORIGIN), or frame-ancestors 'none' in the CSP.",
      "送出 X-Frame-Options: DENY（或 SAMEORIGIN），或在 CSP 加 frame-ancestors 'none'。"), 0.5);

  const nosniff = /nosniff/i.test(h("x-content-type-options"));
  add("sec-nosniff", nosniff ? "pass" : "warn", "minor",
    bi("X-Content-Type-Options: nosniff", "X-Content-Type-Options: nosniff"),
    nosniff ? bi("nosniff is set.", "已設定 nosniff。")
      : bi("No X-Content-Type-Options: nosniff — browsers may guess file types and execute uploads as scripts.",
          "沒有 X-Content-Type-Options: nosniff——瀏覽器可能自己猜檔案類型，把上傳檔當 script 執行。"),
    bi("Add X-Content-Type-Options: nosniff to all responses.", "所有回應加上 X-Content-Type-Options: nosniff。"), 0.5);

  const referrer = h("referrer-policy");
  add("sec-referrer", referrer ? "pass" : "warn", "minor",
    bi("Referrer-Policy header", "Referrer-Policy 標頭"),
    referrer ? bi(`Referrer-Policy: ${referrer.slice(0, 60)}`, `Referrer-Policy：${referrer.slice(0, 60)}`)
      : bi("No Referrer-Policy — full page URLs (which may contain tokens) can leak to third-party sites.",
          "沒有 Referrer-Policy——完整頁面網址（可能含 token）會洩漏給第三方網站。"),
    bi("Add Referrer-Policy: strict-origin-when-cross-origin (or stricter).",
      "加上 Referrer-Policy: strict-origin-when-cross-origin（或更嚴格）。"), 0.5);

  const permissions = h("permissions-policy");
  add("sec-permissions", permissions ? "pass" : "warn", "minor",
    bi("Permissions-Policy header", "Permissions-Policy 標頭"),
    permissions ? bi(`Permissions-Policy present: ${permissions.slice(0, 80)}`, `有 Permissions-Policy：${permissions.slice(0, 80)}`)
      : bi("No Permissions-Policy — embedded content can request camera/microphone/geolocation without an allowlist.",
          "沒有 Permissions-Policy——嵌入的內容可以要求相機／麥克風／定位，沒有清單限制。"),
    bi("Add a Permissions-Policy that disables features the site does not use, e.g. camera=(), microphone=(), geolocation=().",
      "加上 Permissions-Policy 關掉網站用不到的功能，例如 camera=(), microphone=(), geolocation=()。"), 0.5);

  // --- cookies ---
  const cookies = Array.isArray(headers["set-cookie"])
    ? headers["set-cookie"]
    : headers["set-cookie"] ? [headers["set-cookie"]] : [];
  if (!cookies.length) {
    add("sec-cookies", "pass", "minor",
      bi("Cookie flags", "Cookie 安全旗標"),
      bi("This response sets no cookies.", "這個回應沒有設定 cookie。"),
      bi("Nothing to do here; when cookies are set, use Secure, HttpOnly and SameSite.",
        "這裡不用處理；之後有設 cookie 時記得加 Secure、HttpOnly、SameSite。"), 0.5);
  } else {
    const bad = cookies.filter((c) => {
      const lower = String(c).toLowerCase();
      return (isHttps && !/;\s*secure/.test(lower))
        || !/;\s*httponly/.test(lower)
        || !/;\s*samesite/.test(lower);
    });
    add("sec-cookies", bad.length === cookies.length && cookies.length ? "fail" : bad.length ? "warn" : "pass", "major",
      bi("Cookie flags (Secure / HttpOnly / SameSite)", "Cookie 安全旗標（Secure／HttpOnly／SameSite）"),
      bad.length
        ? bi(`${bad.length} of ${cookies.length} cookie(s) miss Secure, HttpOnly or SameSite.`,
            `${cookies.length} 個 cookie 裡有 ${bad.length} 個缺少 Secure、HttpOnly 或 SameSite。`)
        : bi(`All ${cookies.length} cookie(s) carry Secure, HttpOnly and SameSite.`,
            `${cookies.length} 個 cookie 都有 Secure、HttpOnly、SameSite。`),
      bi("Set Secure, HttpOnly and SameSite=Lax (or Strict) on session cookies.",
        "登入相關 cookie 加上 Secure、HttpOnly、SameSite=Lax（或 Strict）。"), 1);
  }

  // --- version disclosure ---
  const leaks = ["server", "x-powered-by", "x-aspnet-version"]
    .map((name) => [name, h(name)])
    .filter(([, v]) => /\d+\.\d+/.test(v));
  add("sec-version-leak", leaks.length ? "warn" : "pass", "minor",
    bi("No server version disclosure", "沒有洩漏伺服器版本"),
    leaks.length
      ? bi(`Version numbers exposed: ${leaks.map(([n, v]) => `${n}: ${v.slice(0, 60)}`).join("; ")}`,
          `洩漏了版本號：${leaks.map(([n, v]) => `${n}: ${v.slice(0, 60)}`).join("；")}`)
      : bi("No version numbers in Server / X-Powered-By headers.", "Server／X-Powered-By 標頭沒有版本號。"),
    bi("Remove version numbers from Server and X-Powered-By headers; they tell attackers exactly which exploits to try.",
      "拿掉 Server 與 X-Powered-By 的版本號；那等於告訴攻擊者該試哪個漏洞。"), 0.5);

  // --- old JS libraries ---
  const oldLibs = oldLibraryFindings(html);
  add("sec-old-js", oldLibs.length ? "fail" : "pass", "major",
    bi("No known-vulnerable JS library versions", "沒有已知漏洞版本的 JS 函式庫"),
    oldLibs.length
      ? bi(oldLibs.map((l) => `${l.name} ${l.version} — ${l.note.en}`).join(" "),
          oldLibs.map((l) => `${l.name} ${l.version}——${l.note.zh}`).join(" "))
      : bi("No outdated jQuery/AngularJS/Bootstrap versions detected in script URLs.",
          "script 網址裡沒偵測到過舊的 jQuery／AngularJS／Bootstrap 版本。"),
    bi("Upgrade the library to a maintained version and re-test pages that depend on it.",
      "把函式庫升級到有維護的版本，並重測依賴它的頁面。"), 4);

  // --- directory listing ---
  const listing = looksLikeDirectoryListing(html);
  add("sec-dir-listing", listing ? "fail" : "pass", "critical",
    bi("No directory listing", "沒有目錄列表外露"),
    listing
      ? bi("This page is a server directory listing (autoindex) — file names are public.",
          "這一頁是伺服器的目錄列表（autoindex）——檔案清單被公開了。")
      : bi("This page is not a directory listing.", "這一頁不是目錄列表。"),
    bi("Disable autoindex/directory listing on the server and remove anything that should not be public.",
      "關閉伺服器的 autoindex／目錄列表，移走不該公開的檔案。"), 1);

  // --- sensitive paths (probed once per site; null = not probed here) ---
  if (Array.isArray(sensitive)) {
    const exposed = sensitive.filter((s) => s.exposed);
    add("sec-sensitive-files", exposed.length ? "fail" : "pass", "critical",
      bi("No sensitive files exposed", "沒有敏感檔案外露"),
      exposed.length
        ? bi(`Exposed (path + status only, content not shown): ${exposed.map((s) => `${s.path} (HTTP ${s.status})`).join(", ")}`,
            `外露（只寫路徑與狀態，不顯示內容）：${exposed.map((s) => `${s.path}（HTTP ${s.status}）`).join("、")}`)
        : bi(`Checked ${sensitive.length} well-known sensitive paths (${SENSITIVE_PATHS.map((s) => s.path).join(", ")}); none exposed.`,
            `查了 ${sensitive.length} 個常見敏感路徑（${SENSITIVE_PATHS.map((s) => s.path).join("、")}），都沒有外露。`),
      bi("Remove the file from the web root immediately, rotate any secrets it contained, and block the path at the server.",
        "立刻把檔案移出網站根目錄、輪替裡面所有密鑰，並在伺服器擋下這個路徑。"), 1);
  }

  return checks;
}

export function securityScore(checks) {
  const factor = { pass: 1, warn: 0.5, fail: 0 };
  const scored = (checks || []).filter((c) => c && c.status in factor);
  if (!scored.length) return null;
  // An exposed sensitive file or insecure password form caps the score:
  // hygiene points must not average away a live leak.
  const capIds = new Set(["sec-sensitive-files", "sec-form-transport", "sec-dir-listing", "sec-https"]);
  const capped = scored.some((c) => capIds.has(c.id) && c.status === "fail");
  const avg = scored.reduce((s, c) => s + factor[c.status], 0) / scored.length;
  const score = Math.round(avg * 100);
  return capped ? Math.min(score, 30) : score;
}

export const SECURITY_BOUNDARY = {
  en: "Passive security hygiene check — it only reads public responses (headers, page HTML, and whether well-known sensitive paths exist). It is not a penetration test; finding nothing here does not mean the site has no vulnerabilities.",
  zh: "被動安全衛生檢查——只看公開回應（標頭、頁面 HTML、常見敏感路徑存不存在），不等於滲透測試；沒查出問題不代表沒漏洞。",
};
