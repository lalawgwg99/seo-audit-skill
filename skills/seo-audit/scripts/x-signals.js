// X post signal check + weight simulator.
// Weights are X's own published For You ranking weights, read from the
// official xai-org/x-algorithm repo (home-mixer/params/param.rs).
// The file header says "mirrored from config feature-switch defaults;
// last sync 2026-12-17T16:00:32Z". Server-side overrides can change
// them at any time, so the sync date is shown wherever weights appear.
//
// Official reading (same file): each weight multiplies the *predicted
// probability* of the action, not raw engagement counts. "One report
// cancels 468 likes" is named there as a misinterpretation. This tool
// therefore checks draft signals and simulates contributions from
// user-estimated rates. It is not an X score and predicts no reach.
// Draft text never leaves the browser.

export const X_WEIGHTS_SYNC = "2026-12-17";
export const X_WEIGHTS_SOURCE =
  "https://github.com/xai-org/x-algorithm/blob/main/home-mixer/params/param.rs";

export const X_WEIGHTS = {
  copyLink: 20.0,        // ShareViaCopyLinkWeight
  quote: 7.0,            // QuoteWeight
  reply: 5.0,            // ReplyWeight
  replyMutualBoost: 15.0, // BidirectionalFollowReplyWeightBoost (added)
  dm: 5.0,               // ShareViaDmWeight
  follow: 4.0,           // FollowAuthorWeight
  share: 2.118,          // ShareWeight
  retweet: 1.0,          // RetweetWeight
  favorite: 0.708,       // FavoriteWeight
  click: 0.274,          // ClickWeight
  openLink: 0.2,         // OpenLinkWeight
  photoExpand: 0.05,     // PhotoExpandWeight
  dwell: 0.05,           // DwellWeight
  profileClick: 0.0,     // ProfileClickWeight
  notDwelled: -0.02,     // NotDwelledWeight
  block: -31.2,          // BlockAuthorWeight
  mute: -58.8,           // MuteAuthorWeight
  notInterested: -61.8,  // NotInterestedWeight
  report: -234.0,        // ReportWeight
};

// Actions offered in the simulator, highest weight first.
export const X_SIM_ACTIONS = [
  "copyLink", "quote", "reply", "dm", "follow", "retweet", "favorite", "openLink",
];

// counts: estimated actions per 1000 people who see the post.
// Contribution = weight x (count / 1000), mirroring weight x probability.
export function simulateWeights(counts = {}) {
  const rows = X_SIM_ACTIONS.map((action) => {
    const raw = Number(counts[action]);
    const count = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 1000) : 0;
    return { action, count, weight: X_WEIGHTS[action], contribution: X_WEIGHTS[action] * (count / 1000) };
  });
  const total = rows.reduce((s, r) => s + r.contribution, 0);
  for (const r of rows) r.share = total > 0 ? r.contribution / total : 0;
  return { rows, total };
}

const URL_RE = /https?:\/\/[^\s)]+/i;
const QUESTION_RE = /[?？]|嗎[。！!？?\s]|呢[。！!？?\s]|你呢|還是|哪個|哪一種|怎麼選|which\b|\bor\b[^.?!]{0,30}\?/i;
const LIST_LINE_RE = /^\s*(?:[-*•·]|\d+[.)、])\s+\S/;
const DATA_RE = /\d+(?:\.\d+)?\s*(?:%|％|倍|元|萬|億|人|次|天|小時|分鐘|秒|個|款|招|步|件|頁|kg|km|gb|mb|usd|twd|\$)/i;
const SAVE_RE = /存起來|收藏|整理好|清單|步驟|教學|懶人包|工具|免費|範本|模板|save this|bookmark|checklist|how to|guide|template|step[- ]by[- ]step/i;
const VAGUE_OPEN_RE = /^(今天|分享一下|來聊聊|聊聊|最近|有感)|^(thoughts|just sharing|sharing|today i|recently)\b/i;

// X counts CJK characters double toward the 280 limit; URLs count as 23.
export function xWeightedLength(text) {
  const src = String(text || "").replace(/https?:\/\/[^\s)]+/gi, "x".repeat(23));
  let n = 0;
  for (const ch of src) n += /[\u1100-\u11ff\u2e80-\u9fff\ua000-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/.test(ch) ? 2 : 1;
  return n;
}

export function analyzeDraft(text, { hasMedia = false } = {}) {
  const src = String(text || "").trim();
  const lines = src.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const firstLine = lines[0] || "";
  const hasLink = URL_RE.test(src);
  const listLines = lines.filter((l) => LIST_LINE_RE.test(l)).length;
  const hasData = DATA_RE.test(src);
  const weighted = xWeightedLength(src);

  const checks = [];
  const add = (id, status, weightLabel, title, note) =>
    checks.push({ id, status, weightLabel, title, note });

  add("reply", QUESTION_RE.test(src) ? "pass" : "missing",
    `×${X_WEIGHTS.reply}（互追 +${X_WEIGHTS.replyMutualBoost}）`,
    { zh: "引發回覆", en: "Invites replies" },
    QUESTION_RE.test(src)
      ? { zh: "有問句或二選一，讀者有話可回。互追的人回覆權重再加 15，是最強的正訊號之一。", en: "A question or either/or gives readers something to answer. Replies from mutual follows add +15 more." }
      : { zh: "沒有問句。加一句具體問題或二選一（你用哪個？），回覆權重 5.0，互追回覆再 +15。", en: "No question. Add a concrete one or an either/or; replies weigh 5.0, mutual-follow replies +15 more." });

  const copyWorthy = listLines >= 3 || (hasData && hasLink) || (listLines >= 2 && hasData);
  add("copyLink", copyWorthy ? "pass" : "missing",
    `×${X_WEIGHTS.copyLink}`,
    { zh: "值得複製連結傳出去", en: "Worth copying the link" },
    copyWorthy
      ? { zh: "有清單、數據或資源連結，別人會想存下來或傳給朋友。複製連結權重 20，是全部動作最高。", en: "A list, data or a resource link gives people a reason to save or pass it on. Copy-link weighs 20, the highest of all." }
      : { zh: "還看不出「值得存」的東西。加一份清單、一個具體數字或工具連結；複製連結權重 20，最高。", en: "Nothing obviously save-worthy yet. Add a list, a concrete number or a tool link; copy-link weighs 20, the highest." });

  add("dm", SAVE_RE.test(src) || copyWorthy ? "pass" : "missing",
    `×${X_WEIGHTS.dm}／引用 ×${X_WEIGHTS.quote}`,
    { zh: "能私訊轉給朋友、被引用", en: "Forwardable / quotable" },
    SAVE_RE.test(src) || copyWorthy
      ? { zh: "實用資訊型內容，適合私訊轉傳（5.0）和引用加評論（7.0）。", en: "Practical content suits DM forwards (5.0) and quote posts (7.0)." }
      : { zh: "偏感想型，較難被轉傳。補一個實用點（步驟、整理、範本），私訊 5.0、引用 7.0。", en: "Reads as opinion, hard to forward. Add one practical takeaway; DM weighs 5.0, quotes 7.0." });

  add("media", hasMedia ? "pass" : "missing",
    `圖片展開 ×${X_WEIGHTS.photoExpand}・停留 ×${X_WEIGHTS.dwell}`,
    { zh: "附圖片或影片", en: "Has photo or video" },
    hasMedia
      ? { zh: "有媒體。圖片展開 0.05、停留 0.05，權重小，但媒體讓人停下來讀完。", en: "Media attached. Photo-expand and dwell weigh 0.05 each — small, but media makes people stop and read." }
      : { zh: "純文字。附一張圖或短影片讓人停下來；沒停留是 −0.02，弱開頭直接被滑掉。", en: "Text only. A photo or short video makes people stop; not dwelling is −0.02." });

  if (!hasLink) {
    add("linkContext", "na", `點開連結 ×${X_WEIGHTS.openLink}`,
      { zh: "外連上下文", en: "Link context" },
      { zh: "這篇沒有連結，不適用。官方現行說法：放連結不會被降權，點開連結是 +0.2。", en: "No link in this draft. X currently says links are not penalised; opening one is +0.2." });
  } else {
    const before = src.slice(0, src.search(URL_RE)).replace(/\s/g, "");
    const explained = before.length >= 12;
    add("linkContext", explained ? "pass" : "warn", `點開連結 ×${X_WEIGHTS.openLink}`,
      { zh: "外連上下文", en: "Link context" },
      explained
        ? { zh: "連結前有講清點進去看什麼。官方說放連結不降權，點開 +0.2。", en: "The text before the link says what is inside. X says links are not penalised; opening one is +0.2." }
        : { zh: "連結丟得太突然。前面補一句點進去能看到什麼；放連結本身不降權（官方現行說法）。", en: "The link lands without context. Say what is inside first; the link itself is not penalised (X's current statement)." });
  }

  const hookOk = firstLine.length >= 4 && !VAGUE_OPEN_RE.test(firstLine);
  add("hook", hookOk ? "pass" : "warn", `沒停留 ×${X_WEIGHTS.notDwelled}`,
    { zh: "第一行鉤子", en: "First-line hook" },
    hookOk
      ? { zh: "第一行就講具體事，不會被滑掉。", en: "The first line is concrete; it will not be scrolled past." }
      : { zh: "開頭太空（今天來聊聊…）。第一行直接給結論、數字或問題，沒停留是 −0.02。", en: "Vague opening. Lead with the conclusion, a number or a question; not dwelling is −0.02." });

  add("length", weighted <= 280 ? "pass" : "warn", `${weighted} / 280`,
    { zh: "長度", en: "Length" },
    weighted <= 280
      ? { zh: "在一般貼文 280 字元內（中文算 2、連結算 23）。", en: "Within the standard 280 weighted characters (CJK counts 2, links 23)." }
      : { zh: "超過 280 字元，一般帳號發不出去，要嘛刪字、要嘛拆串文。", en: "Over 280 weighted characters; a standard account cannot post it. Trim or thread it." });

  const applicable = checks.filter((c) => c.status !== "na");
  const passed = applicable.filter((c) => c.status === "pass").length;
  return { checks, passed, applicable: applicable.length, weightedLength: weighted, hasLink };
}
