# Launch kit — directories + Product Hunt / Indie Hackers (2026-12-17)

Copy rule for everything below: tell the story, don't pitch. Real numbers only
(example.com 48/75/70, our own site 94/88, 85+ good, 95+ excellent).
Free, no sign-up, deep check unlocks by sharing. No prices anywhere.

## A. Skill directories — status

| Directory | How listing works | Status |
|---|---|---|
| skills.sh | No submission form. A skill appears via install telemetry from `npx skills add owner/repo`. | **Already listed** — verified 2026-12-17: https://skills.sh/lalawgwg99/seo-audit-skill/seo-audit returns 200. |
| Sagargupta16/awesome-skills | Curated list, PR with one README row, author must star the repo. | **PR submitted**: https://github.com/Sagargupta16/awesome-skills/pull/84 (Writing & Content section). Waiting on CI/maintainer. |
| agentskill.sh | Web form at https://agentskill.sh/submit — paste repo URL, "Analyze & Import". | Needs a browser session — paste `https://github.com/lalawgwg99/seo-audit-skill` and click Analyze & Import. |
| Prat011/awesome-llm-skills (1,926 stars) | PR, but the list mostly hosts skill folders inside the repo itself, last push 2026-07. | Skipped for now: stale and format doesn't fit an external repo link well. Revisit if it wakes up. |
| MCP directories (mcp.so, Smithery, etc.) | For MCP servers. We ship an MCP server in-repo but it is not a hosted/registered package. | Skipped until the MCP server is packaged for registry submission; listing a non-installable entry would be dishonest. |

Repo storefront fixed 2026-12-17: homepage set to https://seo-audit-skill.pages.dev,
topics expanded (added security-audit, agent-skills, web-audit). README already had
the new warm-paper hero image, example card 48/75/70, install command.

## B. Product Hunt

Assets in `assets/launch/`: `logo-240.png` (240×240), `ph-1-home.png`,
`ph-2-report-card.png`, `ph-3-result-mobile.png`, `ph-4-result-desktop.png`
(all 1270×760).

- **Name** (≤40 chars): `Site Health Check`
- **Tagline** (≤60 chars): `Paste a URL. See what to fix first.` (36)
- **Description** (≤500 chars):
  > I kept building small sites and re-checking the same SEO, design and
  > security basics by hand before every launch. So I made a checker: paste a
  > URL, get three scores with the evidence behind every check, and a fix list
  > ordered P0/P1/P2 that you can hand straight to your AI. Scoring is strict
  > on purpose — 85+ is good, 95+ is excellent, and my own site only gets
  > 94/88. Free, no sign-up. English and Traditional Chinese.
- **Tags** (pick 3): SEO, Developer Tools, Artificial Intelligence
- **Maker first comment**:
  > Hi, I'm the maker. I run a handful of small sites in Taiwan, and before
  > every launch I was doing the same manual pass: title tags, mobile layout,
  > security headers, structured data. It took an evening each time and I
  > still missed things.
  >
  > So I built the checker I wanted. Paste a URL and it scores SEO, design
  > and security, shows the actual evidence for every check (not just a
  > grade), and orders the fixes P0/P1/P2. There's a copy button that turns
  > the fix list into a prompt you can paste to your coding agent.
  >
  > Two honest notes. First, the scoring is deliberately strict: 85+ is
  > good, 95+ is excellent, example.com gets 48, and my own site gets 94/88 —
  > no participation trophies. Second, the design score on the web version is
  > a static estimate and says so; a local CLI does real 390px/1440px renders.
  >
  > It's free and there's no sign-up. The deep check (20-page crawl +
  > security pass) unlocks if you share the link, that's the whole deal.
  >
  > What I'd love feedback on: run it on your own site and tell me where the
  > score feels wrong. False alarms are the thing I most want to fix.

### Checklist (Product Hunt rules, checked 2026-12-17)
- [ ] 維護者本人註冊個人帳號（不能用公司帳號），新帳號要等 **一週**才能發產品 → 越早註冊越好
- [ ] 帳號註冊後先在站上留言互動幾天，不要註冊完就發
- [ ] 排程發布：可提前 30 天排，**12:01 AM 太平洋時間**上線 = 台北 **16:01**（冬令）/ 15:01（夏令）
- [ ] 建議週二到週四（流量大、競爭也大）；想輕鬆一點選週五
- [ ] 發布當天：上線立刻貼 maker comment；整天回留言；**絕對不要叫人 upvote**（會被下架），只能請人試用和留言
- [ ] 上傳 assets/launch/ 的 logo 與 4 張圖，文案照上面貼

## C. Indie Hackers

- **Title**: `I built a strict website checker because I kept missing the same things before launch`
- **Post**:
  > I run several small sites. Every launch, same ritual: check the title
  > tags, squint at the mobile layout, remember the security headers, forget
  > one of them anyway.
  >
  > A few months of that and I built a tool instead. Paste a URL, it scores
  > SEO, design and security, shows the evidence behind every check, and
  > gives you a fix list ordered by what to do first. The fix list copies as
  > a prompt, so your coding agent can just work through it.
  >
  > The part people argue with me about: the scoring is strict. 85+ is good,
  > 95+ is excellent. example.com scores 48. My own site — the checker
  > itself — scores 94 on SEO and 88 on design, and it will happily tell me
  > why. I'd rather have a score that stings a little than one that flatters
  > everyone.
  >
  > It's free, no sign-up, English and Traditional Chinese. The deep check
  > (crawl 20 pages + security pass) unlocks when you share the link. That's
  > the entire business model right now: I'm running a 30-day test to see if
  > anyone actually uses it before deciding what it becomes.
  >
  > If you try it on your site, I'd genuinely like to know where it got
  > things wrong. https://seo-audit-skill.pages.dev

### Checklist
- [ ] 維護者本人註冊 Indie Hackers 帳號，填產品頁（連結、logo 用 assets/launch/logo-240.png）
- [ ] 先在別人文章下留言幾天再發自己的，不要一註冊就貼連結
- [ ] 發文時間：美國早上 = 台北晚上 21:00–23:00 左右
- [ ] 回每一則留言；被問數字就給實測值，不誇大

## What only 維護者 has to do
1. agentskill.sh/submit 貼 repo 網址按 Analyze & Import（或叫 MuMu 用瀏覽器做）
2. 註冊 Product Hunt 個人帳號（越早越好，要等一週）
3. 註冊 Indie Hackers 帳號
4. 挑發布日，文案圖都備好了，照貼即可
