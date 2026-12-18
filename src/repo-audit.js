// repo-audit.js — GitHub repository health check via the public API.
// Unauthenticated by default (60 requests/hour per IP); an optional
// user token raises the limit and is never written into reports.
// Secret-risk files are probed by NAME only — contents are never read.
// Basic = repo metadata + README + root listing. Deep = full file
// tree (secret names, oversized files, CI/tests/templates) + README
// link spot-checks with the cap stated.

import { validateUrl } from "./fetch-audit.js";

// README links are attacker-controlled text: every hop goes through the
// same SSRF validation as a user-supplied audit URL (private/reserved
// IPs, localhost and credentials blocked, redirects re-validated).
// A blocked or unreachable link simply reads as not-ok.
export async function checkExternalLink(rawUrl, fetchImpl = fetch) {
  try {
    let url = validateUrl(rawUrl);
    for (let hop = 0; hop <= 5; hop++) {
      const r = await fetchImpl(url.toString(), { method: "HEAD",
        redirect: "manual", signal: AbortSignal.timeout(8000) });
      const loc = r.headers?.get?.("location");
      if (r.status >= 300 && r.status < 400 && loc) {
        if (hop === 5) return { url: rawUrl, ok: false };
        url = validateUrl(new URL(loc, url).toString());
        continue;
      }
      return { url: rawUrl, ok: r.status < 400 };
    }
    return { url: rawUrl, ok: false };
  } catch { return { url: rawUrl, ok: false }; }
}

export function parseRepoInput(input) {
  const s = String(input || "").trim();
  const url = s.match(/github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#]|$)/i);
  if (url) return { owner: url[1], repo: url[2] };
  const short = s.match(/^([\w.-]+)\/([\w.-]+?)(?:\.git)?$/);
  if (short && !s.includes("://")) return { owner: short[1], repo: short[2] };
  return null;
}

const SECRET_NAME = /(^|\/)(\.env(\..*)?|credentials(\..*)?|.*\.pem|.*\.key|id_rsa.*|.*secret.*\.(json|ya?ml|txt))$/i;
const C = (id, group, points, status, title, evidence, consequence, fix, verify, effortHours) =>
  ({ id, group, points, status, title, evidence, consequence, fix, verify, effortHours });

export function scoreRepo({ repo, readme, rootFiles = [], treePaths = [],
  treeSizes = {}, latestRelease = null, readmeLinks = [], deep = false }) {
  const checks = [];
  const root = new Set(rootFiles.map((f) => f.toLowerCase()));
  const hasRoot = (...names) => names.some((n) => root.has(n.toLowerCase()));
  const treeHas = (re) => treePaths.some((p) => re.test(p));
  const readmeText = readme || "";
  const daysSincePush = repo.pushed_at
    ? Math.floor((Date.now() - new Date(repo.pushed_at).getTime()) / 86400000)
    : null;

  // 門面 face
  checks.push(C("repo-readme", "face", 12,
    !readme ? "fail" : readmeText.length < 500 ? "warn" : "pass",
    { en: "README present and substantial", zh: "README 存在且內容足夠" },
    { en: readme ? `README is ${readmeText.length} characters.` : "No README found.",
      zh: readme ? `README 共 ${readmeText.length} 字。` : "找不到 README。" },
    { en: "Without a README, visitors cannot tell what this is and leave in seconds.",
      zh: "沒有 README，訪客看不懂這是什麼，幾秒就離開。" },
    { en: "Write what it does, who it is for, and a 30-second example at the top.",
      zh: "在最上面寫清它做什麼、給誰用、附 30 秒範例。" },
    { en: "Open the repo page logged-out and check the README renders.", zh: "登出狀態打開倉庫頁，確認 README 正常顯示。" }, 2));
  const install = /install|安裝|npm i|pip install|npx |brew install|go install|cargo add/i.test(readmeText);
  checks.push(C("repo-install", "face", 8, install ? "pass" : "warn",
    { en: "Install steps in README", zh: "README 有安裝步驟" },
    { en: install ? "Install command/section found." : "No install steps found.",
      zh: install ? "有找到安裝指令／段落。" : "找不到安裝步驟。" },
    { en: "People who cannot install it in one copy-paste will not try it.",
      zh: "不能複製貼上就裝好的人，多半不會試。" },
    { en: "Add one copy-paste install command near the top.", zh: "在上方加一行可複製貼上的安裝指令。" },
    { en: "Follow your own steps on a clean machine/container.", zh: "在乾淨環境照自己的步驟走一次。" }, 0.5));
  const usage = /usage|example|用法|範例|```/.test(readmeText);
  checks.push(C("repo-usage", "face", 8, usage ? "pass" : "warn",
    { en: "Usage example in README", zh: "README 有用法範例" },
    { en: usage ? "Example/code block found." : "No usage example found.",
      zh: usage ? "有範例／程式碼區塊。" : "找不到用法範例。" },
    { en: "Without an example, users must read source to guess the API.",
      zh: "沒有範例，使用者只能讀原始碼猜怎麼用。" },
    { en: "Show the smallest working example with expected output.", zh: "給最小可跑範例和預期輸出。" },
    { en: "Run the example verbatim.", zh: "把範例原封不動跑一次。" }, 1));
  const demo = /!\[[^\]]*\]\(|demo|live|線上|截圖|screenshot/i.test(readmeText) || !!repo.homepage;
  checks.push(C("repo-demo", "face", 6, demo ? "pass" : "warn",
    { en: "Screenshot or live demo", zh: "截圖或線上 demo" },
    { en: demo ? "Image/demo/homepage found." : "No screenshot, demo or homepage.",
      zh: demo ? "有圖片／demo／首頁連結。" : "沒有截圖、demo 或首頁連結。" },
    { en: "People judge in seconds; no visual proof means no click.",
      zh: "人用幾秒判斷；沒有畫面證明就不會點。" },
    { en: "Add one screenshot or a live demo link at the top of the README.",
      zh: "在 README 上方加一張截圖或線上 demo 連結。" },
    { en: "Check the image/link loads logged-out.", zh: "登出狀態確認圖片／連結打得開。" }, 0.5));
  if (deep) {
    const broken = readmeLinks.filter((l) => !l.ok);
    checks.push(C("repo-readme-links", "face", 6,
      readmeLinks.length === 0 ? "info" : broken.length ? "warn" : "pass",
      { en: "README links spot-check", zh: "README 連結抽查" },
      { en: `Checked ${readmeLinks.length} link(s) (cap 10), ${broken.length} broken.`,
        zh: `抽查 ${readmeLinks.length} 個連結（上限 10），${broken.length} 個壞掉。` },
      { en: "Broken README links tell visitors the project is unmaintained.",
        zh: "README 連結壞掉，會讓人覺得這專案沒人維護。" },
      { en: "Fix or remove broken links.", zh: "修好或拿掉壞掉的連結。" },
      { en: "Re-run the deep check.", zh: "重跑深度檢測。" }, 0.5));
  }

  // 信任 trust
  const license = repo.license?.spdx_id && repo.license.spdx_id !== "NOASSERTION";
  checks.push(C("repo-license", "trust", 10, license ? "pass" : "fail",
    { en: "License declared", zh: "授權條款" },
    { en: license ? `License: ${repo.license.spdx_id}.` : "No recognised license.",
      zh: license ? `授權：${repo.license.spdx_id}。` : "沒有可辨識的授權。" },
    { en: "No license legally means nobody may use, copy or contribute — companies will walk away.",
      zh: "沒有授權，法律上等於別人不能用、不能複製、不能貢獻，公司會直接跳過。" },
    { en: "Add a LICENSE file (MIT/Apache-2.0 for permissive use).", zh: "加 LICENSE 檔（想開放使用選 MIT／Apache-2.0）。" },
    { en: "GitHub shows the license in the repo sidebar.", zh: "GitHub 倉庫側欄會顯示授權。" }, 0.25));
  checks.push(C("repo-security-md", "trust", 4,
    hasRoot("SECURITY.md") || treeHas(/^\.github\/SECURITY\.md$/i) ? "pass" : "warn",
    { en: "SECURITY.md", zh: "SECURITY.md 安全回報方式" },
    { en: "Security policy file presence checked at root/.github.",
      zh: "已檢查根目錄與 .github 是否有安全政策檔。" },
    { en: "Without it, people who find a vulnerability have nowhere private to report.",
      zh: "沒有它，發現漏洞的人沒有私下回報的管道。" },
    { en: "Add SECURITY.md with a private contact and response expectation.",
      zh: "加 SECURITY.md，寫私下聯絡方式與回應時間。" },
    { en: "GitHub Security tab shows the policy.", zh: "GitHub Security 分頁會顯示政策。" }, 0.5));
  checks.push(C("repo-recent", "trust", 8,
    daysSincePush === null ? "info" : daysSincePush <= 180 ? "pass" : daysSincePush <= 365 ? "warn" : "fail",
    { en: "Recently maintained", zh: "最近有維護" },
    { en: daysSincePush === null ? "Push date unknown." : `Last push ${daysSincePush} day(s) ago.`,
      zh: daysSincePush === null ? "不知道最後推送時間。" : `最後推送是 ${daysSincePush} 天前。` },
    { en: "A year of silence reads as abandoned, even if the code is fine.",
      zh: "一年沒動靜，看起來就像被放棄了，就算程式沒問題。" },
    { en: "Ship a small fix/release, or state the maintenance status in the README.",
      zh: "推一個小修正／版本，或在 README 明說維護狀態。" },
    { en: "Repo page shows a recent commit.", zh: "倉庫頁顯示近期 commit。" }, 1));
  checks.push(C("repo-archived", "trust", 6, repo.archived ? "fail" : "pass",
    { en: "Not archived", zh: "未封存" },
    { en: repo.archived ? "Repository is archived (read-only)." : "Repository is active.",
      zh: repo.archived ? "倉庫已封存（唯讀）。" : "倉庫仍在運作。" },
    { en: "Archived means no fixes will ever land; users should migrate.",
      zh: "封存代表永遠不會再修，使用者應該搬走。" },
    { en: "If it is alive, unarchive; if not, point to the successor in the README.",
      zh: "還活著就解除封存；不活了就在 README 指向後繼專案。" },
    { en: "Repo banner gone / successor linked.", zh: "封存橫幅消失，或已連到後繼專案。" }, 0.25));
  const openIssues = repo.open_issues_count ?? 0;
  checks.push(C("repo-issues", "trust", 4,
    openIssues <= 50 ? "pass" : openIssues <= 200 ? "warn" : "info",
    { en: "Open issue load (public signal only)", zh: "未關閉 issue 數量（公開訊號）" },
    { en: `${openIssues} open issue(s)/PR(s). Response speed cannot be judged from public counts alone.`,
      zh: `未關閉 issue／PR 共 ${openIssues} 個。光看公開數字無法判斷回應速度。` },
    { en: "A huge untouched backlog discourages new reports and contributions.",
      zh: "堆積如山沒人理，會讓人不想回報也不想貢獻。" },
    { en: "Triage: label, close stale, and answer the oldest first.", zh: "整理：上標籤、關過期的、先回最舊的。" },
    { en: "Open count trends down.", zh: "未關閉數量往下降。" }, 2));

  // 工程 engineering (deep uses tree; basic uses root only)
  const ci = treeHas(/^\.github\/workflows\/.+\.ya?ml$/i);
  checks.push(C("repo-ci", "engineering", 8, !deep ? "info" : ci ? "pass" : "warn",
    { en: "CI workflow", zh: "CI 自動測試流程" },
    { en: !deep ? "Deep check only." : ci ? "Workflow file found." : "No .github/workflows file.",
      zh: !deep ? "深度檢測才查。" : ci ? "有 workflow 檔。" : "沒有 .github/workflows 檔。" },
    { en: "Without CI, broken code reaches users before anyone notices.",
      zh: "沒有 CI，壞掉的程式會先到使用者手上才被發現。" },
    { en: "Add a workflow that installs and runs tests on push/PR.", zh: "加 workflow：push／PR 時自動安裝並跑測試。" },
    { en: "Actions tab shows a green run.", zh: "Actions 分頁出現綠色執行。" }, 1));
  const tests = treeHas(/(^|\/)(test|tests|__tests__|spec)\//i)
    || treeHas(/\.(test|spec)\.[a-z]+$/i);
  checks.push(C("repo-tests", "engineering", 8, !deep ? "info" : tests ? "pass" : "warn",
    { en: "Test files present", zh: "測試檔" },
    { en: !deep ? "Deep check only." : tests ? "Test files found in tree." : "No test files found in tree.",
      zh: !deep ? "深度檢測才查。" : tests ? "檔案樹裡有測試檔。" : "檔案樹裡找不到測試檔。" },
    { en: "No tests means every change is a gamble contributors cannot verify.",
      zh: "沒有測試，每次改動都是賭博，貢獻者也無法驗證。" },
    { en: "Add tests for the core path and document the test command.", zh: "為核心路徑加測試，並寫明測試指令。" },
    { en: "Test command passes locally and in CI.", zh: "測試指令在本機與 CI 都通過。" }, 4));
  checks.push(C("repo-dependabot", "engineering", 3,
    !deep ? "info" : treeHas(/^\.github\/dependabot\.ya?ml$/i) ? "pass" : "warn",
    { en: "Dependabot config", zh: "Dependabot 自動更新設定" },
    { en: !deep ? "Deep check only." : "Checked .github/dependabot.yml.",
      zh: !deep ? "深度檢測才查。" : "已檢查 .github/dependabot.yml。" },
    { en: "Outdated dependencies quietly accumulate known vulnerabilities.",
      zh: "過期依賴會默默累積已知漏洞。" },
    { en: "Add .github/dependabot.yml for your ecosystems.", zh: "加 .github/dependabot.yml 設定你的生態系。" },
    { en: "Dependabot opens its first PR.", zh: "Dependabot 開出第一個 PR。" }, 0.5));
  checks.push(C("repo-gitignore", "engineering", 3,
    hasRoot(".gitignore") ? "pass" : "warn",
    { en: ".gitignore present", zh: ".gitignore" },
    { en: hasRoot(".gitignore") ? ".gitignore found." : "No .gitignore at root.",
      zh: hasRoot(".gitignore") ? "有 .gitignore。" : "根目錄沒有 .gitignore。" },
    { en: "Without it, build junk and local secrets get committed by accident.",
      zh: "沒有它，建置垃圾和本機密鑰容易被誤 commit。" },
    { en: "Add a .gitignore for your stack including .env.", zh: "加符合你技術棧的 .gitignore，包含 .env。" },
    { en: "git status stays clean after a build.", zh: "建置後 git status 保持乾淨。" }, 0.25));
  const lock = hasRoot("package-lock.json", "yarn.lock", "pnpm-lock.yaml",
    "Cargo.lock", "poetry.lock", "Gemfile.lock", "composer.lock", "go.sum");
  const manifest = hasRoot("package.json", "Cargo.toml", "pyproject.toml",
    "Gemfile", "composer.json", "go.mod");
  checks.push(C("repo-lockfile", "engineering", 3,
    !manifest ? "info" : lock ? "pass" : "warn",
    { en: "Lockfile next to manifest", zh: "lockfile 與套件清單成對" },
    { en: !manifest ? "No package manifest at root; skipped."
        : lock ? "Lockfile found." : "Manifest without a lockfile; installs are not reproducible. Dependency freshness itself is not guessed here.",
      zh: !manifest ? "根目錄沒有套件清單，跳過。"
        : lock ? "有 lockfile。" : "有套件清單但沒有 lockfile，安裝結果不可重現。依賴是否過期不在這裡猜。" },
    { en: "Without a lockfile, the same install can break tomorrow.",
      zh: "沒有 lockfile，今天能裝的明天可能就壞。" },
    { en: "Commit the lockfile your package manager generates.", zh: "把套件管理器產生的 lockfile 一起 commit。" },
    { en: "Clean install reproduces the same tree.", zh: "乾淨安裝能重現相同依賴樹。" }, 0.25));
  if (deep) {
    const big = Object.entries(treeSizes).filter(([, s]) => s > 5_000_000);
    checks.push(C("repo-big-files", "engineering", 3, big.length ? "warn" : "pass",
      { en: "Oversized files (>5 MB)", zh: "過大檔案（>5 MB）" },
      { en: big.length ? `${big.length} file(s) over 5 MB: ${big.slice(0, 3).map(([p]) => p).join(", ")}` : "No file over 5 MB in the tree.",
        zh: big.length ? `${big.length} 個檔案超過 5 MB：${big.slice(0, 3).map(([p]) => p).join("、")}` : "檔案樹裡沒有超過 5 MB 的檔案。" },
      { en: "Big binaries make every clone slow forever.", zh: "大檔案會讓每一次 clone 永遠變慢。" },
      { en: "Move large assets to releases/LFS or compress them.", zh: "大資產移到 Release／LFS 或壓縮。" },
      { en: "Re-run deep check.", zh: "重跑深度檢測。" }, 1));
    const secrets = treePaths.filter((p) => SECRET_NAME.test(p)
      && !/\.example$|\.sample$|\.template$/i.test(p));
    checks.push(C("repo-secret-files", "risk", 0, secrets.length ? "fail" : "pass",
      { en: "Suspected secret files (names only)", zh: "疑似密鑰檔（只看檔名）" },
      { en: secrets.length
          ? `Names match secret patterns: ${secrets.slice(0, 5).join(", ")}. Contents were NOT read.`
          : "No secret-looking filenames in the tree. Contents were not read.",
        zh: secrets.length
          ? `檔名符合密鑰模式：${secrets.slice(0, 5).join("、")}。沒有讀取內容。`
          : "檔案樹裡沒有像密鑰的檔名。沒有讀取任何內容。" },
      { en: "A committed key is public forever — bots scrape it within minutes. Rotate it now, then purge history.",
        zh: "commit 進去的密鑰等於永久公開，機器人幾分鐘內就會掃走。立刻換掉金鑰，再清除歷史。" },
      { en: "1) Rotate/revoke the exposed key now. 2) Remove the file and purge git history. 3) Add it to .gitignore and use environment variables.",
        zh: "1）立刻換掉／作廢外洩的金鑰。2）移除檔案並清除 git 歷史。3）加進 .gitignore，改用環境變數。" },
      { en: "Deep check shows no secret-looking names; old key no longer works.",
        zh: "深度檢測不再出現疑似密鑰檔名；舊金鑰已失效。" }, 1));
  }

  // 推廣 promotion
  checks.push(C("repo-description", "promotion", 5, repo.description ? "pass" : "warn",
    { en: "Repository description", zh: "倉庫簡介（description）" },
    { en: repo.description ? `“${repo.description}”` : "Empty description.",
      zh: repo.description ? `「${repo.description}」` : "簡介是空的。" },
    { en: "Search and listing pages show the description first; empty means invisible.",
      zh: "搜尋和列表先顯示簡介；空白等於隱形。" },
    { en: "One sentence: what it does, for whom.", zh: "一句話：它做什麼、給誰用。" },
    { en: "Repo header shows the sentence.", zh: "倉庫標頭顯示這句話。" }, 0.25));
  checks.push(C("repo-topics", "promotion", 4, (repo.topics || []).length ? "pass" : "warn",
    { en: "Topics", zh: "Topics 主題標籤" },
    { en: `${(repo.topics || []).length} topic(s).`, zh: `${(repo.topics || []).length} 個 topic。` },
    { en: "Topics are how GitHub search and topic pages surface you.",
      zh: "Topics 是 GitHub 搜尋和主題頁找到你的方式。" },
    { en: "Add 3–8 accurate topics.", zh: "加 3–8 個準確的 topic。" },
    { en: "Topics appear under the description.", zh: "簡介下方出現 topic。" }, 0.25));
  checks.push(C("repo-homepage", "promotion", 3, repo.homepage ? "pass" : "warn",
    { en: "Homepage link", zh: "首頁連結（homepage）" },
    { en: repo.homepage || "No homepage set.", zh: repo.homepage || "沒有設定首頁連結。" },
    { en: "Without it, interested visitors have nowhere to try the thing.",
      zh: "沒有它，有興趣的人沒地方試用。" },
    { en: "Set homepage to the demo/docs site.", zh: "把 homepage 設成 demo／文件站。" },
    { en: "Link appears in the About box.", zh: "About 區塊出現連結。" }, 0.25));
  checks.push(C("repo-release", "promotion", 4, latestRelease ? "pass" : "warn",
    { en: "Release published", zh: "有 Release 版本" },
    { en: latestRelease ? `Latest: ${latestRelease.tag_name}.` : "No release found.",
      zh: latestRelease ? `最新：${latestRelease.tag_name}。` : "找不到 Release。" },
    { en: "No release means users must build from a moving branch.",
      zh: "沒有 Release，使用者只能從一直變動的分支自己建。" },
    { en: "Tag a version and publish release notes.", zh: "打一個版本標籤並發布更新說明。" },
    { en: "Releases page shows the version.", zh: "Releases 頁顯示版本。" }, 0.5));
  checks.push(C("repo-contributing", "promotion", 3,
    hasRoot("CONTRIBUTING.md") || treeHas(/^\.github\/CONTRIBUTING\.md$/i) ? "pass" : "warn",
    { en: "CONTRIBUTING guide", zh: "CONTRIBUTING 貢獻指南" },
    { en: "Checked root and .github.", zh: "已檢查根目錄與 .github。" },
    { en: "Willing contributors bounce off when setup/review rules are unstated.",
      zh: "想貢獻的人看到沒寫規則，多半就放棄了。" },
    { en: "Short guide: setup, test command, PR expectations.", zh: "短指南：環境設定、測試指令、PR 期望。" },
    { en: "GitHub links it when opening a PR.", zh: "開 PR 時 GitHub 會連到它。" }, 0.5));
  checks.push(C("repo-issue-template", "promotion", 3,
    !deep ? "info" : treeHas(/^\.github\/ISSUE_TEMPLATE\//i) ? "pass" : "warn",
    { en: "Issue templates", zh: "Issue 範本" },
    { en: !deep ? "Deep check only." : "Checked .github/ISSUE_TEMPLATE/.",
      zh: !deep ? "深度檢測才查。" : "已檢查 .github/ISSUE_TEMPLATE/。" },
    { en: "Without templates, bug reports arrive without version or repro steps.",
      zh: "沒有範本，bug 回報常常缺版本和重現步驟。" },
    { en: "Add bug/feature templates asking version + repro.", zh: "加 bug／功能範本，要求版本與重現步驟。" },
    { en: "New issue offers the templates.", zh: "開新 issue 時出現範本選項。" }, 0.5));

  const scored = checks.filter((c) => c.points > 0 && c.status !== "info");
  const earned = scored.reduce((s, c) =>
    s + (c.status === "pass" ? c.points : c.status === "warn" ? c.points / 2 : 0), 0);
  const total = scored.reduce((s, c) => s + c.points, 0);
  let score = total ? Math.round((earned / total) * 100) : 0;
  const secretFail = checks.some((c) => c.id === "repo-secret-files" && c.status === "fail");
  if (secretFail) score = Math.min(score, 40);

  const tiers = { P0: [], P1: [], P2: [] };
  for (const c of checks) {
    if (c.status === "pass" || c.status === "info") continue;
    const tier = c.id === "repo-secret-files" || c.id === "repo-license"
      || c.id === "repo-readme" || c.id === "repo-archived" ? "P0"
      : c.points >= 6 ? "P1" : "P2";
    tiers[tier].push({ ...c, source: "repo", tier,
      impact: c.points >= 8 ? 5 : c.points >= 5 ? 4 : c.points >= 3 ? 3 : 2 });
  }
  let seq = 0;
  for (const tier of ["P0", "P1", "P2"]) {
    for (const item of tiers[tier]) item.jobId = `J${String(++seq).padStart(2, "0")}`;
  }

  return {
    kind: "repo-audit",
    deep,
    repo: {
      fullName: repo.full_name, description: repo.description || null,
      homepage: repo.homepage || null, topics: repo.topics || [],
      stars: repo.stargazers_count ?? null, forks: repo.forks_count ?? null,
      openIssues, archived: !!repo.archived,
      license: repo.license?.spdx_id || null,
      pushedAt: repo.pushed_at || null, daysSincePush,
      url: `https://github.com/${repo.full_name}`,
    },
    score,
    grade: score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "E",
    checks,
    actionPlan: { tiers, top3: [...tiers.P0, ...tiers.P1, ...tiers.P2].slice(0, 3),
      totalItems: tiers.P0.length + tiers.P1.length + tiers.P2.length },
    boundary: {
      en: deep
        ? "Deep check: full file tree names/sizes + README link spot-check (cap 10). File contents are never read for secret detection — names only. Dependency freshness is not guessed."
        : "Basic check: repo metadata, README and root listing via the public GitHub API. Deep check adds the full file tree and README link spot-checks.",
      zh: deep
        ? "深度檢測：完整檔案樹（檔名／大小）＋ README 連結抽查（上限 10）。密鑰偵測只看檔名、絕不讀內容。依賴是否過期不猜。"
        : "基本檢測：公開 GitHub API 的倉庫資料、README 與根目錄。深度檢測再加完整檔案樹與 README 連結抽查。",
    },
  };
}

export class RepoAuditError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

// Result cache for the web API: unauthenticated GitHub quota is shared
// egress (60/hour), so repeat checks of the same repo within an hour
// are served from cache instead of spending quota. When quota runs
// out (or GitHub is unreachable), the last successful result within
// 24 hours is served instead of an error, clearly marked stale with
// its timestamp — never silently, never with invented numbers. With
// no cached result the original plain-language error is rethrown.
export function createRepoResultCache({ freshMs = 3600_000,
  staleMs = 24 * 3600_000, maxEntries = 200 } = {}) {
  const entries = new Map();
  return {
    freshMs, staleMs,
    get(key) { return entries.get(key) || null; },
    set(key, report, at) {
      entries.delete(key);
      entries.set(key, { report, at });
      while (entries.size > maxEntries) {
        entries.delete(entries.keys().next().value);
      }
    },
  };
}

export async function auditRepoWithCache(input, { deep = false,
  cache, auditFn = auditRepo, now = Date.now } = {}) {
  const parsed = parseRepoInput(input);
  if (!parsed || !cache) return auditFn(input, { deep });
  const key = `${parsed.owner.toLowerCase()}/${parsed.repo.toLowerCase()}`
    + (deep ? ":deep" : ":basic");
  const hit = cache.get(key);
  const at = now();
  if (hit && at - hit.at < cache.freshMs) {
    return { ...hit.report, cache: { hit: true, stale: false,
      cachedAt: new Date(hit.at).toISOString() } };
  }
  try {
    const report = await auditFn(input, { deep });
    cache.set(key, report, at);
    return { ...report, cache: { hit: false, stale: false,
      cachedAt: new Date(at).toISOString() } };
  } catch (err) {
    const fallback = err?.code === "repo-rate-limit"
      || err?.code === "repo-unreachable";
    if (fallback && hit && at - hit.at < cache.staleMs) {
      return { ...hit.report, cache: { hit: true, stale: true,
        reason: err.code, cachedAt: new Date(hit.at).toISOString() } };
    }
    throw err;
  }
}

async function gh(path, { token, fetchImpl }) {
  const headers = { Accept: "application/vnd.github+json",
    "User-Agent": "seo-audit-skill" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const resp = await fetchImpl(`https://api.github.com${path}`, { headers });
  if (resp.status === 404) {
    throw new RepoAuditError("repo-not-found",
      "Repository not found — it may not exist or may be private. 找不到這個倉庫——可能不存在，或是私人倉庫。");
  }
  if ((resp.status === 403 || resp.status === 429)
    && resp.headers?.get?.("x-ratelimit-remaining") === "0") {
    throw new RepoAuditError("repo-rate-limit",
      "GitHub API rate limit reached (unauthenticated: 60/hour). Wait a while, or use the CLI with your own GITHUB_TOKEN. GitHub API 次數用完了（未登入每小時 60 次）。等一下再試，或用 CLI 帶你自己的 GITHUB_TOKEN。");
  }
  if (!resp.ok) {
    throw new RepoAuditError("repo-unreachable",
      `GitHub API returned HTTP ${resp.status}. GitHub API 回傳 HTTP ${resp.status}。`);
  }
  return resp;
}

export async function auditRepo(input, { deep = false, token = null,
  fetchImpl = fetch } = {}) {
  const parsed = parseRepoInput(input);
  if (!parsed) {
    throw new RepoAuditError("repo-invalid",
      "Enter owner/repo or a github.com URL. 請輸入 owner/repo 或 github.com 網址。");
  }
  const { owner, repo: name } = parsed;
  const repo = await (await gh(`/repos/${owner}/${name}`, { token, fetchImpl })).json();

  let readme = null;
  try {
    const resp = await gh(`/repos/${owner}/${name}/readme`, { token, fetchImpl });
    const data = await resp.json();
    if (data.content) {
      const bin = atob(data.content.replace(/\n/g, ""));
      readme = new TextDecoder().decode(
        Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
    }
  } catch (e) { if (e.code !== "repo-not-found") throw e; }

  const root = await (await gh(
    `/repos/${owner}/${name}/contents?ref=${repo.default_branch || "main"}`,
    { token, fetchImpl })).json().catch(() => []);
  const rootFiles = Array.isArray(root) ? root.map((f) => f.name) : [];

  let latestRelease = null;
  try {
    latestRelease = await (await gh(`/repos/${owner}/${name}/releases/latest`,
      { token, fetchImpl })).json();
  } catch (e) { if (e.code !== "repo-not-found") throw e; }

  let treePaths = [];
  let treeSizes = {};
  let readmeLinks = [];
  if (deep) {
    const tree = await (await gh(
      `/repos/${owner}/${name}/git/trees/${repo.default_branch || "main"}?recursive=1`,
      { token, fetchImpl })).json().catch(() => ({ tree: [] }));
    for (const entry of tree.tree || []) {
      if (entry.type !== "blob") continue;
      treePaths.push(entry.path);
      if (typeof entry.size === "number") treeSizes[entry.path] = entry.size;
    }
    const urls = [...new Set([...(readme || "").matchAll(/https?:\/\/[^\s)"'\]]+/g)]
      .map((m) => m[0].replace(/[.,;]+$/, "")))]
      .filter((u) => !/img\.shields\.io|badge/i.test(u)).slice(0, 10);
    readmeLinks = await Promise.all(urls.map((url) => checkExternalLink(url, fetchImpl)));
  }

  return scoreRepo({ repo, readme, rootFiles, treePaths, treeSizes,
    latestRelease, readmeLinks, deep });
}
