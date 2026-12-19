#!/usr/bin/env node
// autofix CLI — mechanical SEO/security fixes as a previewable diff.
// Usage:
//   node bin/autofix.mjs [path|owner/repo] [--site-url https://example.com]
//                        [--apply] [--pr] [--json] [--lang en|zh]
//                        [--retest] [--retest-url https://preview.example]
//
// --retest closes the loop: audit the live site before, then after
// --apply show the local before/after diff, after --pr say plainly
// that a live retest must wait for merge + deploy (or audit the
// --retest-url preview deploy and diff against the live before).
//
// Default is a dry run: prints the diff, writes nothing.
// --apply writes the files. --pr creates a branch, commits, pushes and
// opens a PR with gh (never pushes to main/master). You confirm by
// choosing the flag; nothing happens without it.
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { planFixes, planToPatch, prBody, AUTOFIX_CATALOG } from "../src/autofix.js";
import { analyze } from "../src/audit-core.js";
import { diffReports, formatRetest, retestInstructions } from "../src/retest.js";

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const lang = opt("--lang") === "en" ? "en" : "zh";
const siteUrl = opt("--site-url");
const retestUrl = opt("--retest-url");
const wantRetest = args.includes("--retest") || !!retestUrl;
const target = args.find((a) => !a.startsWith("--") && a !== siteUrl && a !== retestUrl && a !== opt("--lang")) || ".";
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
const MAX_DEPTH = 12, MAX_FILES = 5000, MAX_FILE_BYTES = 2_000_000;
function collect(dir, out = new Map(), depth = 0) {
  if (depth > MAX_DEPTH || out.size >= MAX_FILES) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name) || out.size >= MAX_FILES) continue;
    const full = join(dir, name);
    const rel = relative(root, full);
    const st = lstatSync(full);
    // Never follow symlinks: a cloned repo can point index.html (or a
    // whole directory) outside the repo, and --apply must not write
    // through it.
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) collect(full, out, depth + 1);
    else if (/\.html?$/i.test(name) || ["robots.txt", "_headers", "sitemap.xml"].includes(rel)
      || /(^|\/)(favicon\.(svg|ico|png)|icon\.(svg|png))$/i.test(rel)) {
      if (st.size > MAX_FILE_BYTES) continue;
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

// Retest: live "before" snapshot, taken before anything is written.
let liveBefore = null, retestDiff = null, retestNote = null;
if (wantRetest && siteUrl) {
  try {
    const { auditUrl } = await import("../src/fetch-audit.js");
    liveBefore = await auditUrl(siteUrl);
  } catch (e) {
    retestNote = lang === "en"
      ? `Live before-audit failed (${e.code || e.message}); retest diff unavailable, fix plan unaffected.`
      : `修前線上檢測失敗（${e.code || e.message}），無法給複測對照，修復計畫不受影響。`;
  }
}
async function runRetest(mode) {
  if (!wantRetest) return;
  const lines = [];
  if (retestNote) lines.push(retestNote);
  if (retestUrl && liveBefore) {
    try {
      const { auditUrl } = await import("../src/fetch-audit.js");
      const after = await auditUrl(retestUrl);
      retestDiff = diffReports(liveBefore, after);
      lines.push(formatRetest(retestDiff, { lang,
        note: lang === "en" ? `After = preview deploy ${retestUrl}` : `修後 = 預覽部署 ${retestUrl}` }));
    } catch (e) {
      lines.push(lang === "en" ? `Preview retest failed (${e.code || e.message}).`
        : `預覽複測失敗（${e.code || e.message}）。`);
    }
  } else if (mode === "apply" && homeBefore) {
    const ctx = { url: siteUrl, finalUrl: siteUrl, status: 200, robotsTxt: null, sitemap: null };
    const homeAfter = plan.changes.find((c) => c.path === "index.html")?.after ?? homeBefore;
    retestDiff = diffReports(analyze(homeBefore, ctx), analyze(homeAfter, ctx));
    lines.push(formatRetest(retestDiff, { lang,
      note: lang === "en"
        ? "Local files only — the live site changes after you commit and deploy."
        : "這是本機檔案對照；commit 並部署後，線上站才會變。" }));
    lines.push(...retestInstructions({ siteUrl, lang }));
  } else {
    // --pr or dry run: nothing is live yet, do not pretend otherwise.
    lines.push(...retestInstructions({ siteUrl, lang }));
  }
  if (lines.length) console.log("\n" + lines.join("\n"));
}

if (args.includes("--json")) {
  console.log(JSON.stringify({
    fixes: plan.fixes, manual: plan.manual, scores,
    changedFiles: plan.changes.map((c) => c.path),
    retest: retestDiff, retestNote,
    retestInstructions: wantRetest ? retestInstructions({ siteUrl, lang }) : null,
    patch: planToPatch(plan),
  }, null, 2));
  process.exit(0);
}

if (!plan.changes.length) {
  console.log(T.none);
  for (const m of plan.manual) console.log(`- ${m.path}: ${m.note[lang]}`);
  await runRetest("none");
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
  const rootReal = realpathSync(root);
  for (const c of plan.changes) {
    const target = resolve(rootReal, c.path);
    if (target !== rootReal && !target.startsWith(rootReal + sep)) {
      throw new Error(`Refusing to write outside the repo: ${c.path}`);
    }
    // A symlink planted at the target (or its parent) must not let the
    // write escape the repo.
    let probe = target;
    while (probe !== rootReal && !existsSync(probe)) probe = resolve(probe, "..");
    if (lstatSync(probe).isSymbolicLink()
      || (realpathSync(probe) !== rootReal
        && !realpathSync(probe).startsWith(rootReal + sep))) {
      throw new Error(`Refusing to write through a symlink: ${c.path}`);
    }
    writeFileSync(target, c.after);
  }
}

if (args.includes("--pr")) {
  let branch;
  try { branch = git(root, "rev-parse", "--abbrev-ref", "HEAD"); }
  catch { console.error("Not a git repo; --pr needs one. Use --apply instead."); process.exit(2); }
  const base = branch;
  // Timestamped name + numeric suffix: running --pr twice in one day
  // must not die on "branch already exists".
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  let fixBranch = `autofix/seo-${stamp}`;
  for (let n = 2; ; n++) {
    try { git(root, "rev-parse", "--verify", "--quiet", `refs/heads/${fixBranch}`); }
    catch { break; }
    fixBranch = `autofix/seo-${stamp}-${n}`;
  }
  if (fixBranch === base) { console.error("Refusing: fix branch equals base."); process.exit(2); }
  git(root, "checkout", "-b", fixBranch);
  apply();
  // Stage ONLY the files autofix changed. `git add -A` would sweep
  // untracked files (a local .env, unfinished work) into the pushed
  // branch.
  git(root, "add", "--", ...plan.changes.map((c) => c.path));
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
  await runRetest("pr");
} else if (args.includes("--apply")) {
  apply();
  console.log(T.applied(plan.changes.length));
  await runRetest("apply");
} else {
  console.log(T.dry);
  await runRetest("dry");
}
