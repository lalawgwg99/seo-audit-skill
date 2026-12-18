// Regression tests for the 2026-12-18 NVIDIA code-audit fixes
// (docs/nvidia-code-audit-2026-12-18.md): every confirmed item gets a
// test that fails on the old code.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, symlinkSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isPrivateIp, validateUrl, readCapped } from "../src/fetch-audit.js";
import { checkExternalLink } from "../src/repo-audit.js";
import { sensitiveSignature, oldLibraryFindings, securityChecks } from "../src/security.js";
import { analyze, parseRobots, robotsBlocked } from "../src/audit-core.js";
import { staticDesignSignals, analyzeRenderedMetrics } from "../src/design-signals.js";
import { unifiedDiff } from "../src/autofix.js";
import { countSubscriptions } from "../functions/api/subscribe.js";

const ctx = { url: "https://example.com/", finalUrl: "https://example.com/",
  status: 200, robotsTxt: null, sitemap: null };
const checkOf = (report, id) => report.checks.find((c) => c.id === id);
const designOf = (html, css) =>
  Object.fromEntries(staticDesignSignals(html, css).map((c) => [c.id, c]));

// --- P1 ---
test("P1 repo deep link check: private README URLs are never fetched", async () => {
  const fetched = [];
  const fetchImpl = async (url) => {
    fetched.push(url);
    return { status: 200, headers: { get: () => null } };
  };
  assert.equal((await checkExternalLink("http://169.254.169.254/latest/", fetchImpl)).ok, false);
  assert.equal((await checkExternalLink("http://localhost:8080/admin", fetchImpl)).ok, false);
  assert.equal((await checkExternalLink("https://example.com/docs", fetchImpl)).ok, true);
  assert.deepEqual(fetched, ["https://example.com/docs"]);
  // Redirect into a private address is re-validated and blocked.
  const redir = async (url) => {
    fetched.push(url);
    return { status: 302, headers: { get: () => "http://10.0.0.1/" } };
  };
  assert.equal((await checkExternalLink("https://example.com/go", redir)).ok, false);
  assert.ok(!fetched.some((u) => u.includes("10.0.0.1")));
});

test("P1 IPv6 link-local fe80::/10 and reserved ranges blocked", () => {
  for (const ip of ["fe80::1", "fe81::1", "febf::ffff", "fec0::1", "ff02::1",
    "2001:db8::1", "fd00::1", "64:ff9b::a9fe:a9fe"]) {
    assert.equal(isPrivateIp(ip), true, ip);
  }
  assert.equal(isPrivateIp("2606:4700:4700::1111"), false);
  assert.throws(() => validateUrl("http://[fe81::1]/"));
  assert.equal(isPrivateIp("198.18.0.5"), true);
  assert.equal(isPrivateIp("198.18.0.5", { dnsResolved: true }), false, "fake-IP proxy DNS");
  assert.equal(isPrivateIp("198.19.255.1"), true);
  assert.equal(isPrivateIp("203.0.113.9"), true);
  assert.equal(isPrivateIp("8.8.8.8"), false);
});

test("P1 subscribe cap counting pages through KV list", async () => {
  const pages = [
    { keys: [{ name: "sub:1" }, { name: "sub:2" }], list_complete: false, cursor: "c2" },
    { keys: [{ name: "sub:3" }], list_complete: false, cursor: "c3" },
    { keys: [{ name: "sub:4" }, { name: "sub:5" }], list_complete: true },
  ];
  const data = { "sub:1": "a@x.tw", "sub:2": "b@x.tw", "sub:3": "a@x.tw",
    "sub:4": "a@x.tw", "sub:5": "a@x.tw" };
  let call = 0;
  const kv = {
    list: async () => pages[call++],
    get: async (name) => JSON.stringify({ email: data[name] }),
  };
  assert.equal(await countSubscriptions(kv, "a@x.tw"), 4);
  assert.equal(call, 3, "all pages read");
});

test("P1 small-text Chinese thresholds match the judgement", () => {
  const [c] = analyzeRenderedMetrics({ viewports: [
    { width: 390, smallTextRatio: 0.1, bodyFontSize: 16 }] })
    .filter((x) => x.id === "r-small-text");
  assert.equal(c.status, "warn");
  assert.match(c.evidence.zh, /≤5% 合格、5–15% 偏多、>15% 太多小字/);
});

test("P1 Bootstrap 4.0-4.2 and 3.4.0 judged outdated, fixed versions pass", () => {
  const page = (v) => `<script src="/js/bootstrap-${v}.min.js"></script>`;
  for (const v of ["2.3.2", "3.3.7", "3.4.0", "4.0.0", "4.1.3", "4.2.1", "4.3.0"]) {
    assert.equal(oldLibraryFindings(page(v)).length, 1, v);
  }
  for (const v of ["3.4.1", "4.3.1", "4.6.2", "5.3.3"]) {
    assert.equal(oldLibraryFindings(page(v)).length, 0, v);
  }
});

// --- P2 ---
test("P2 mixed content: unquoted http attributes caught", () => {
  const html = `<html><head><title>t</title></head><body><img src=http://cdn.example.com/a.png></body></html>`;
  assert.equal(checkOf(analyze(html, ctx), "mixed-content").status, "fail");
  const sec = securityChecks({ headers: {}, html, finalUrl: "https://example.com/" });
  assert.equal(sec.find((c) => c.id === "sec-mixed-content").status, "fail");
});

test("P2 sensitive signatures: one-line secret .env and tagless wp-config.bak", () => {
  assert.equal(sensitiveSignature("env", "API_KEY=sk-live-123456\n"), true);
  assert.equal(sensitiveSignature("env", "APP_ENV=production\n"), false);
  assert.equal(sensitiveSignature("env", "AAA=1\nBBB=2\n"), true);
  assert.equal(sensitiveSignature("php-bak",
    "define('DB_PASSWORD', 'hunter2');\ndefine('DB_HOST', 'localhost');"), true);
  assert.equal(sensitiveSignature("php-bak", "just some notes about password policy"), false);
});

test("P2 robots wildcard in the middle of a pattern", () => {
  const groups = parseRobots("User-agent: GPTBot\nDisallow: /*.pdf$\n");
  assert.equal(robotsBlocked(groups, "GPTBot", "/a.pdf"), true);
  assert.equal(robotsBlocked(groups, "GPTBot", "/a.pdfx"), false);
  assert.equal(robotsBlocked(groups, "GPTBot", "/index.html"), false);
  const g2 = parseRobots("User-agent: *\nDisallow: /private/*/edit\nAllow: /private/public/edit\n");
  assert.equal(robotsBlocked(g2, "AnyBot", "/private/x/edit"), true);
});

test("P2 link-text: attribute value containing > does not hide the link", () => {
  const html = `<html><body><a href="/a" title="2 > 1">產品介紹頁面</a></body></html>`;
  const c = checkOf(analyze(html, ctx), "link-text");
  assert.equal(c.status, "pass");
});

test("P2 palette counts rgb/hsl/named colours, not only hex", () => {
  const css = ".a{color:rgb(200,30,30);background:hsl(210,50%,40%)}.b{color:teal;border-color:#123456}";
  const c = designOf("<html><body>x</body></html>", [css])["d-palette"];
  assert.notEqual(c.status, "unknown");
  assert.match(c.evidence.en, /4 raw colour values/);
});

test("P2 touch check covers select and textarea", () => {
  const css = "select{height:20px} textarea{min-height:24px} button{height:48px}";
  const c = designOf("<html><body>x</body></html>", [css])["d-touch-css"];
  assert.equal(c.status, "fail");
  assert.match(c.evidence.en, /select/);
});

test("P2 max-width media rules do not apply at 390px", () => {
  const css = "@media (max-width:320px){button{height:20px}} button{height:48px}";
  const c = designOf("<html><body>x</body></html>", [css])["d-touch-css"];
  assert.equal(c.status, "pass");
  const css2 = "@media (max-width:600px){button{height:20px}}";
  assert.equal(designOf("<html><body>x</body></html>", [css2])["d-touch-css"].status, "fail");
});

test("P2 percentage lengths are unknown, not 16px-based guesses", () => {
  const css = "h1{font-size:150%}";
  const c = designOf("<html><body><h1>x</h1></body></html>", [css])["d-heading-scale"];
  assert.equal(c.status, "unknown");
});

test("P2 readCapped streams async-iterable bodies and refuses declared-oversize", async () => {
  async function* gen() { yield new TextEncoder().encode("hello "); yield new TextEncoder().encode("world!!"); }
  const streamed = await readCapped({ body: gen(), headers: { get: () => null },
    text: async () => { throw new Error("must not slurp"); } }, 8);
  assert.equal(streamed.text, "hello wo");
  const refused = await readCapped({ body: null,
    headers: { get: () => "99999999" },
    text: async () => { throw new Error("must not slurp"); } }, 1000);
  assert.equal(refused.text, "");
  assert.equal(refused.truncated, true);
});

test("P2 unifiedDiff handles huge middles without an O(NxM) table", () => {
  const before = Array.from({ length: 6000 }, (_, i) => `old ${i}`).join("\n");
  const after = Array.from({ length: 6000 }, (_, i) => `new ${i}`).join("\n");
  const diff = unifiedDiff("index.html", before, after);
  assert.match(diff, /-old 0/);
  assert.match(diff, /\+new 5999/);
  // Small edit in a big file still diffs minimally via prefix/suffix trim.
  const big = Array.from({ length: 5000 }, (_, i) => `line ${i}`);
  const edited = [...big]; edited[2500] = "changed";
  const d2 = unifiedDiff("index.html", big.join("\n"), edited.join("\n"));
  assert.match(d2, /-line 2500\n\+changed/);
  assert.ok(d2.split("\n").length < 5010);
});

test("P2 JSON-LD CJK name matches spaced visible text", () => {
  const html = `<html><head><script type="application/ld+json">{"@type":"WebSite","name":"生活計算工具"}</script></head>
    <body><h1>生活 計算 工具</h1></body></html>`;
  assert.equal(checkOf(analyze(html, ctx), "jsonld-visible").status, "pass");
});

test("P2 script weight ignores JSON-LD wherever type sits in the tag", () => {
  const ld = "x".repeat(200_000);
  const html = `<html><head><script data-note="${"a".repeat(200)}" type="application/ld+json">{"name":"${ld}"}</script></head><body>hi</body></html>`;
  const c = checkOf(analyze(html, ctx), "script-weight");
  assert.equal(c.status, "pass");
  assert.match(c.evidence, /0 KB inline/);
});

// --- autofix CLI integration ---
const autofixBin = new URL("../bin/autofix.mjs", import.meta.url).pathname;
const fixtureHtml = `<!doctype html><html><head><title>小店</title></head><body><h1>小店</h1><p>${"好物。".repeat(50)}</p></body></html>`;

function gitRepo() {
  const dir = mkdtempSync(join(tmpdir(), "autofix-fix-"));
  const git = (...a) => execFileSync("git", a, { cwd: dir, encoding: "utf8" }).trim();
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  writeFileSync(join(dir, "index.html"), fixtureHtml);
  git("add", "index.html");
  git("commit", "-qm", "init");
  const bare = mkdtempSync(join(tmpdir(), "autofix-remote-"));
  execFileSync("git", ["init", "-q", "--bare", bare]);
  git("remote", "add", "origin", bare);
  git("push", "-q", "origin", "main");
  return { dir, git, bare };
}

test("P1 autofix --pr stages only changed files, never untracked .env; twice a day works", () => {
  const { dir, git } = gitRepo();
  writeFileSync(join(dir, ".env"), "API_KEY=sk-do-not-push\n");
  writeFileSync(join(dir, "notes.txt"), "unfinished\n");
  const run = () => execFileSync("node",
    [autofixBin, dir, "--site-url", "https://example.com", "--pr"],
    { encoding: "utf8" });
  run();
  const branch1 = git("rev-parse", "--abbrev-ref", "HEAD");
  assert.match(branch1, /^autofix\/seo-/);
  const tree1 = git("ls-tree", "-r", "--name-only", "HEAD").split("\n");
  assert.ok(!tree1.includes(".env"), ".env must not be committed");
  assert.ok(!tree1.includes("notes.txt"), "untracked work must not be committed");
  assert.ok(tree1.includes("robots.txt"), "autofix change committed");
  assert.ok(existsSync(join(dir, ".env")), ".env still on disk, untouched");
  // Second run the same day, back on main: used to die on branch name.
  git("checkout", "-q", "main");
  run();
  const branch2 = git("rev-parse", "--abbrev-ref", "HEAD");
  assert.notEqual(branch2, branch1);
  const tree2 = git("ls-tree", "-r", "--name-only", "HEAD").split("\n");
  assert.ok(!tree2.includes(".env"));
});

test("P2 autofix does not write through symlinks and caps depth", () => {
  const dir = mkdtempSync(join(tmpdir(), "autofix-link-"));
  const outside = join(mkdtempSync(join(tmpdir(), "autofix-out-")), "victim.html");
  writeFileSync(outside, "ORIGINAL");
  symlinkSync(outside, join(dir, "index.html"));
  writeFileSync(join(dir, "about.html"), fixtureHtml);
  execFileSync("node", [autofixBin, dir, "--site-url", "https://example.com", "--apply"],
    { encoding: "utf8" });
  assert.equal(readFileSync(outside, "utf8"), "ORIGINAL");
  // Depth cap: a page nested past the cap is not collected/fixed.
  const deep = mkdtempSync(join(tmpdir(), "autofix-deep-"));
  let cur = deep;
  for (let i = 0; i < 16; i++) { cur = join(cur, `d${i}`); mkdirSync(cur); }
  writeFileSync(join(cur, "index.html"), fixtureHtml);
  const out = execFileSync("node",
    [autofixBin, deep, "--site-url", "https://example.com", "--json"],
    { encoding: "utf8" });
  const plan = JSON.parse(out);
  assert.ok(!plan.changedFiles.some((p) => p.includes("d15")),
    "files past depth cap are left alone");
});

test("P2 front-end: PK revoke delayed, deep CTA keeps typed URL", () => {
  const app = readFileSync(new URL("../assets/app.js", import.meta.url), "utf8");
  assert.ok(!/a\.click\(\);\s*\n\s*URL\.revokeObjectURL/.test(app),
    "no immediate revoke after click");
  assert.match(app, /value\.trim\(\) === lastReport\.finalUrl/);
});
