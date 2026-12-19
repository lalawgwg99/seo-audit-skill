// file-generator.js — sitemap.xml / robots.txt / llms.txt generator.
// Diagnosis becomes delivery: paste a site URL (and optionally the
// page URLs you know exist), get files you can copy or download.
// Nothing is invented: only URLs the user supplied (plus the site
// root they typed) go in; llms.txt uses the title/description the
// user supplied or a clearly marked TODO.

const escXml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
  .replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function normalizeSiteUrl(input) {
  let raw = String(input || "").trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
  try {
    const u = new URL(raw);
    if (!["http:", "https:"].includes(u.protocol)) return null;
    return u;
  } catch { return null; }
}

// generateFiles({ siteUrl, urls, title, description })
// -> { sitemap, robots, llms, urlCount, skipped } | { error }
export function generateFiles({ siteUrl, urls = [], title = "", description = "" } = {}) {
  const site = normalizeSiteUrl(siteUrl);
  if (!site) return { error: "invalid site URL" };
  const origin = site.origin;
  const seen = new Set();
  const clean = [];
  let skipped = 0;
  const push = (u) => {
    const key = u.href;
    if (seen.has(key)) return;
    seen.add(key); clean.push(u.href);
  };
  push(new URL("/", origin));
  for (const raw of urls) {
    const line = String(raw || "").trim();
    if (!line) continue;
    if (/\s/.test(line)) { skipped++; continue; }
    let u;
    try { u = new URL(line, origin + "/"); } catch { skipped++; continue; }
    if (u.origin !== origin || !["http:", "https:"].includes(u.protocol)) { skipped++; continue; }
    u.hash = "";
    push(u);
  }
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`
    + clean.map((u) => `  <url><loc>${escXml(u)}</loc></url>`).join("\n")
    + `\n</urlset>\n`;
  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
  const name = String(title || "").trim() || site.hostname;
  const desc = String(description || "").trim();
  const llms = `# ${name}\n\n`
    + (desc ? `> ${desc}\n\n` : `> TODO: one line describing what this site does.\n\n`)
    + `## Pages\n\n`
    + clean.map((u) => `- [${u === origin + "/" ? name : new URL(u).pathname}](${u})`).join("\n")
    + `\n`;
  return { sitemap, robots, llms, urlCount: clean.length, skipped, origin };
}
