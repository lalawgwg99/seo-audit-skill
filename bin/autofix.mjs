#!/usr/bin/env node
// autofix CLI — mechanical SEO/security fixes as a previewable diff.
// Usage:
//   node bin/autofix.mjs [path|owner/repo] [--site-url https://example.com]
//                        [--apply] [--pr] [--json] [--lang en|zh]
//
// Default is a dry run: prints the diff, writes nothing.
// --apply writes the files. --pr creates a branch, commits, pushes and
// opens a PR with gh (never pushes to main/master). You confirm by
// choosing the flag; nothing happens without it.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { planFixes, planToPatch, prBody, AUTOFIX_CATALOG } from "../src/autofix.js";
import { analyze } from "../src/audit-core.js";

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const lang = opt("--lang") === "en" ? "en" : "zh";
const siteUrl = opt("--site-url");
const target = args.find((a) => !a.startsWith("--") && a !== siteUrl && a !== opt("--lang")) || ".";
const T = lang === "en" ? {
  dry: "Dry run — nothing written. Add --apply to write, or --pr to open a pull request.",
  none: "Nothing to autofix. Mechanical items are already in place.",
  manual: "Needs human confirmation:",
  score: (b, a) => `Home page SEO score (local estimate): ${b} -> ${a}`,
  applied: (n) => `Wrote ${n} file(s). Review with git diff before committing.`,
  prNoGh: "gh CLI not found or not logged in. Branch is pushed; open the PR from the compare URL above, body saved to autofix-pr-body.md.",
} : {
  dry: "預覽模式，沒寫入任何檔案。加 --apply 寫入，或 --pr 開 Pull Request。",
  none: "沒有可自動修的項目，機械性項目都齊了。",
  manual: "需要人工確認：",
  score: (b, a) => `首頁 SEO 分數（本機估算）：${b} → ${a}`,
  applied: (n) => `已寫入 ${n} 個檔案。commit 前先用 git diff 看過。`,
  prNoGh: "找不到 gh 或未登入。分支已推送，請用上面的 compare 連結開 PR，內文存在 autofix-pr-body.md。",
};

function git(cwd, ...a) {
  return execFileSync("git", a, { cwd, encoding: "utf8" }).trim();
}

let root = target;
if (/^[\w.-]+\/[\w.-]+$/.test(target) && !existsSync(target)) {
  root = mkdtempSync(join(tmpdir(), "autofix-"));
  console.error(`Cloning ${target} -> ${root}`);
  execFileSync("git", ["clone", "--depth", "1", `https://github.com/${target}.git`, root],
    { stdio: "inherit" });
}
if (!existsSync(root)) { console.error(`Not found: ${target}`); process.exit(2); }

const SKIP = new Set([".git", "node_modules", "dist", "build", ".next"]);
function collect(dir, out = new Map()) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    const rel = relative(root, full);
    if (statSync(full).isDirectory()) collect(full, out);
    else if (/\.html?$/i.test(name) || ["robots.txt", "_headers", "sitemap.xml"].includes(rel)
      || /(^|\/)(favicon\.(svg|ico|png)|icon\.(svg|png))$/i.test(rel)) {
      out.set(rel, /\.html?$|robots\.txt|_headers|sitemap\.xml/i.test(rel)
        ? readFileSync(full, "utf8") : "");
    }
  }
  return out;
}

const files = collect(root);
const plan = planFixes(files, { siteUrl });

// Local before/after estimate on the home page, when we have one.
let scores = null;
const homeBefore = files.get("index.html");
if (homeBefore && siteUrl) {
  const ctx = { url: siteUrl, finalUrl: siteUrl, status: 200, robotsTxt: null, sitemap: null };
  const homeAfter = plan.changes.find((c) => c.path === "index.html")?.after ?? homeBefore;
  scores = { before: analyze(homeBefore, ctx).score, after: analyze(homeAfter, ctx).score };
}

if (args.includes("--json")) {
  console.log(JSON.stringify({
    fixes: plan.fixes, manual: plan.manual, scores,
    changedFiles: plan.changes.map((c) => c.path),
    patch: planToPatch(plan),
  }, null, 2));
  process.exit(0);
}

if (!plan.changes.length) {
  console.log(T.none);
  for (const m of plan.manual) console.log(`- ${m.path}: ${m.note[lang]}`);
  process.exit(0);
}

const byId = new Map(AUTOFIX_CATALOG.map((c) => [c.id, c]));
for (const f of plan.fixes) console.log(`- ${f.path}: ${byId.get(f.id)?.[lang] || f.id} (${f.detail})`);
if (scores) console.log(T.score(scores.before, scores.after));
console.log("\n" + planToPatch(plan));
if (plan.manual.length) {
  console.log(T.manual);
  for (const m of plan.manual) console.log(`- ${m.path}: ${m.note[lang]}`);
}

function apply() {
  for (const c of plan.changes) writeFileSync(join(root, c.path), c.after);
}

if (args.includes("--pr")) {
  let branch;
  try { branch = git(root, "rev-parse", "--abbrev-ref", "HEAD"); }
  catch { console.error("Not a git repo; --pr needs one. Use --apply instead."); process.exit(2); }
  const base = branch;
  const fixBranch = `autofix/seo-${new Date().toISOString().slice(0, 10)}`;
  if (fixBranch === base) { console.error("Refusing: fix branch equals base."); process.exit(2); }
  git(root, "checkout", "-b", fixBranch);
  apply();
  git(root, "add", "-A");
  git(root, "commit", "-m", "autofix: mechanical SEO/security items (missing tags and config only)");
  git(root, "push", "-u", "origin", fixBranch);
  const body = prBody(plan, { siteUrl, lang, scores });
  try {
    const url = execFileSync("gh", ["pr", "create", "--base", base, "--head", fixBranch,
      "--title", lang === "en" ? "Autofix: mechanical SEO/security items" : "自動修復：機械性 SEO／安全項目",
      "--body", body], { cwd: root, encoding: "utf8" }).trim();
    console.log(url);
  } catch {
    writeFileSync(join(root, "autofix-pr-body.md"), body);
    console.log(T.prNoGh);
  }
} else if (args.includes("--apply")) {
  apply();
  console.log(T.applied(plan.changes.length));
} else {
  console.log(T.dry);
}
