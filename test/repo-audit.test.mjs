import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRepoInput, scoreRepo, auditRepo } from "../src/repo-audit.js";

test("repo input parsing", () => {
  assert.deepEqual(parseRepoInput("lalawgwg99/seo-audit-skill"),
    { owner: "lalawgwg99", repo: "seo-audit-skill" });
  assert.deepEqual(parseRepoInput("https://github.com/facebook/react"),
    { owner: "facebook", repo: "react" });
  assert.deepEqual(parseRepoInput("https://github.com/facebook/react.git"),
    { owner: "facebook", repo: "react" });
  assert.equal(parseRepoInput("https://example.com/x"), null);
  assert.equal(parseRepoInput(""), null);
});

const fixture = {
  repo: { full_name: "a/b", description: "A tool", homepage: "https://b.example",
    topics: ["seo"], archived: false, license: { spdx_id: "MIT" },
    stargazers_count: 10, forks_count: 2, open_issues_count: 3,
    pushed_at: new Date().toISOString(), default_branch: "main",
    has_issues: true },
  readme: "# B\n\n![shot](docs/shot.png)\n\n## Install\n\nnpm i b\n\n## Usage\n\n```js\nb()\n```\n" + "x".repeat(600),
  rootFiles: ["README.md", "LICENSE", "package.json", "package-lock.json",
    ".gitignore", "SECURITY.md", "CONTRIBUTING.md"],
  treePaths: ["README.md", ".github/workflows/ci.yml",
    ".github/dependabot.yml", ".github/ISSUE_TEMPLATE/bug.md",
    "test/a.test.mjs", "src/index.js"],
  treeSizes: {},
  latestRelease: { tag_name: "v1.0.0" },
  readmeLinks: [{ url: "https://b.example/docs", ok: true }],
  deep: true,
};

test("repo scoring: healthy repo scores high, secret filename is P0", () => {
  const r = scoreRepo(fixture);
  assert.ok(r.score >= 85, `score ${r.score}`);
  assert.equal(r.kind, "repo-audit");
  const bad = scoreRepo({ ...fixture,
    treePaths: [...fixture.treePaths, ".env", "keys/prod.pem"] });
  const p0 = bad.actionPlan.tiers.P0.map((i) => i.id);
  assert.ok(p0.includes("repo-secret-files"));
  const item = bad.actionPlan.tiers.P0.find((i) => i.id === "repo-secret-files");
  assert.match(item.consequence.zh, /密鑰|金鑰/);
  assert.ok(item.jobId);
});

test("repo scoring: bare repo scores low with fix plan", () => {
  const r = scoreRepo({ repo: { full_name: "a/b", archived: true,
    pushed_at: "2020-01-01T00:00:00Z", open_issues_count: 99 },
    readme: null, rootFiles: [], treePaths: [], treeSizes: {},
    latestRelease: null, readmeLinks: [], deep: true });
  assert.ok(r.score < 40, `score ${r.score}`);
  assert.ok(r.actionPlan.tiers.P0.length >= 1);
});

test("repo audit fetch: 404 and rate-limit give plain errors", async () => {
  const notFound = async () => ({ ok: false, status: 404,
    headers: { get: () => null }, json: async () => ({}) });
  await assert.rejects(auditRepo("nope/nope", { fetchImpl: notFound }),
    (e) => e.code === "repo-not-found");
  const limited = async () => ({ ok: false, status: 403,
    headers: { get: (h) => h === "x-ratelimit-remaining" ? "0" : null },
    json: async () => ({ message: "API rate limit exceeded" }) });
  await assert.rejects(auditRepo("a/b", { fetchImpl: limited }),
    (e) => e.code === "repo-rate-limit");
});
