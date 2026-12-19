// design-signals.js — design/readability signals (browser + Node, zero deps)
//
// Two honest evidence levels, never mixed up:
//   staticDesignSignals(html, cssTexts) — reads the HTML/CSS text only.
//     Every evidence string is labelled 靜態估計 (static estimate): it can
//     miss external CSS that was not passed in, JS-injected styles and the
//     real cascade, so "not found" is reported as unknown, never as fail.
//   analyzeRenderedMetrics(metrics) — interprets measurements taken from a
//     real rendered page (the deep CLI). Evidence is labelled 渲染實測
//     (rendered measurement) and carries the numbers + screenshot name so
//     anyone can reproduce it.
//
// styleOnly checks (box nesting, AI-template look) describe taste, not
// usability facts. They are reported but excluded from designScore().

const REM_BASE_PX = 16; // rem/em are converted at the 16px browser default

// ---------------------------------------------------------------- colors

const NAMED_COLORS = {
  black: [0, 0, 0], white: [255, 255, 255], red: [255, 0, 0],
  green: [0, 128, 0], blue: [0, 0, 255], gray: [128, 128, 128],
  grey: [128, 128, 128], silver: [192, 192, 192], maroon: [128, 0, 0],
  purple: [128, 0, 128], fuchsia: [255, 0, 255], lime: [0, 255, 0],
  olive: [128, 128, 0], yellow: [255, 255, 0], navy: [0, 0, 128],
  teal: [0, 128, 128], aqua: [0, 255, 255], orange: [255, 165, 0],
  pink: [255, 192, 203], brown: [165, 42, 42], gold: [255, 215, 0],
  indigo: [75, 0, 130], violet: [238, 130, 238], coral: [255, 127, 80],
  salmon: [250, 128, 114], khaki: [240, 230, 140], beige: [245, 245, 220],
  ivory: [255, 255, 240], lavender: [230, 230, 250], skyblue: [135, 206, 235],
  steelblue: [70, 130, 180], seagreen: [46, 139, 87], crimson: [220, 20, 60],
  darkgray: [169, 169, 169], darkgrey: [169, 169, 169],
  lightgray: [211, 211, 211], lightgrey: [211, 211, 211],
  dimgray: [105, 105, 105], slategray: [112, 128, 144],
  whitesmoke: [245, 245, 245], snow: [255, 250, 250],
  rebeccapurple: [102, 51, 153],
};

// Parse #rgb / #rrggbb / rgb() / rgba() (plus common color names, used by
// the static pairing check). Returns [r,g,b] 0-255, or null when the value
// is unparseable or translucent (alpha < 1): a translucent color's real
// contrast depends on whatever is behind it, so we refuse to guess.
function parseColor(value) {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  const hex = v.match(/^#([0-9a-f]{3,8})$/);
  if (hex) {
    const h = hex[1];
    if (h.length === 3) return [...h].map((c) => parseInt(c + c, 16));
    if (h.length === 4) {
      if (h[3] !== "f") return null; // alpha < 1
      return [...h.slice(0, 3)].map((c) => parseInt(c + c, 16));
    }
    if (h.length === 6) return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    if (h.length === 8) {
      if (h.slice(6) !== "ff") return null; // alpha < 1
      return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    }
    return null;
  }
  const fn = v.match(/^rgba?\(([^)]*)\)$/);
  if (fn) {
    const parts = fn[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const chan = (p) => {
      if (p.endsWith("%")) {
        const n = parseFloat(p);
        return Number.isFinite(n) ? Math.round((n / 100) * 255) : NaN;
      }
      return parseFloat(p);
    };
    const rgb = parts.slice(0, 3).map(chan);
    if (rgb.some((n) => !Number.isFinite(n) || n < 0 || n > 255)) return null;
    if (parts.length >= 4) {
      const a = parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
      if (!Number.isFinite(a) || a < 1) return null; // translucent: unknown backdrop
    }
    return rgb;
  }
  const hsl = v.match(/^hsla?\(([^)]*)\)$/);
  if (hsl) {
    const parts = hsl[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const hDeg = parseFloat(parts[0]);
    const sat = parseFloat(parts[1]) / 100;
    const lig = parseFloat(parts[2]) / 100;
    if (![hDeg, sat, lig].every(Number.isFinite)) return null;
    if (parts.length >= 4) {
      const a = parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
      if (!Number.isFinite(a) || a < 1) return null;
    }
    const h = ((hDeg % 360) + 360) % 360 / 360;
    const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
    const p = 2 * lig - q;
    const chan = (t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [chan(h + 1 / 3), chan(h), chan(h - 1 / 3)].map((x) => Math.round(x * 255));
  }
  return NAMED_COLORS[v] ? [...NAMED_COLORS[v]] : null;
}

function luminance([r, g, b]) {
  const f = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

// WCAG contrast ratio (1-21, two decimals), or null when either color
// cannot be pinned down (unparseable or alpha < 1).
export function contrastRatio(fg, bg) {
  const a = parseColor(fg);
  const b = parseColor(bg);
  if (!a || !b) return null;
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

// ---------------------------------------------------------------- CSS text

function stripCssComments(css) {
  return String(css || "").replace(/\/\*[\s\S]*?\*\//g, " ");
}

// Split on a separator that sits at paren-depth 0 and outside quotes.
function splitTopLevel(text, sep) {
  const out = [];
  let depth = 0, quote = null, cur = "";
  for (const ch of text) {
    if (quote) { cur += ch; if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === sep && depth === 0) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

function parseDeclarations(block) {
  const decls = new Map(); // prop -> value (last one wins, like CSS)
  for (const part of splitTopLevel(block, ";")) {
    const i = part.indexOf(":");
    if (i < 0) continue;
    const prop = part.slice(0, i).trim().toLowerCase();
    const value = part.slice(i + 1).trim().replace(/!important\s*$/i, "").trim();
    if (prop && value) decls.set(prop, value);
  }
  return decls;
}

// Flatten a stylesheet into rules: [{ selector, decls:Map, media|null }].
// @media/@supports/@layer blocks are recursed into (the media prelude is
// kept so desktop-only rules can be excluded from mobile checks);
// @font-face/@keyframes etc. are skipped as rules.
function parseCssRules(css, media = null, rules = []) {
  const text = stripCssComments(css);
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf("{", i);
    if (open < 0) break;
    const prelude = text.slice(i, open).trim();
    // find the matching close brace, ignoring braces inside quotes
    let depth = 1, j = open + 1, quote = null;
    while (j < text.length && depth > 0) {
      const ch = text[j];
      if (quote) { if (ch === quote) quote = null; }
      else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === "{") depth++;
      else if (ch === "}") depth--;
      j++;
    }
    const inner = text.slice(open + 1, depth === 0 ? j - 1 : j);
    i = j;
    if (!prelude) continue;
    if (/^@media\b/i.test(prelude) && /\bprint\b/i.test(prelude) && !/\b(screen|all)\b/i.test(prelude)) {
      continue; // print-only rules say nothing about the screen layout
    } else if (/^@(media|supports|layer|container)\b/i.test(prelude)) {
      parseCssRules(inner, prelude, rules);
    } else if (prelude.startsWith("@")) {
      continue; // @font-face, @keyframes, @page… not element rules
    } else {
      rules.push({ selector: prelude.replace(/\s+/g, " "), decls: parseDeclarations(inner), media });
    }
  }
  return rules;
}

// All @media preludes in a stylesheet (comments already stripped by caller
// paths that need it; we strip here too).
function mediaPreludes(css) {
  const text = stripCssComments(css);
  return [...text.matchAll(/@media\b([^{]*)\{/gi)].map((m) => m[1].trim());
}

// Length -> px. rem/em use the 16px default base (noted in evidence);
// clamp() is judged by its minimum (the smallest it can render);
// vw/%/calc()/auto return null = "cannot tell statically".
function lengthToPx(value) {
  if (typeof value !== "string") return null;
  let v = value.trim().toLowerCase();
  const clamp = v.match(/^clamp\((.*)\)$/s);
  if (clamp) {
    const args = splitTopLevel(clamp[1], ",");
    if (!args.length) return null;
    v = args[0].trim(); // minimum
  }
  const keywords = { "xx-small": 9, "x-small": 10, small: 13, medium: 16, large: 18, "x-large": 24, "xx-large": 32 };
  if (keywords[v] !== undefined) return { px: keywords[v], note: `keyword ${v}` };
  const m = v.match(/^(-?[\d.]+)(px|rem|em|pt|%)?$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (!Number.isFinite(n)) return null;
  const unit = m[2] || "";
  if (unit === "px" || (unit === "" && n === 0)) return { px: n, note: "" };
  if (unit === "rem" || unit === "em") return { px: n * REM_BASE_PX, note: `${unit} x ${REM_BASE_PX}px base` };
  if (unit === "pt") return { px: (n * 96) / 72, note: "pt converted" };
  if (unit === "%") return null; // relative to the parent: unknowable statically
  return null; // unitless non-zero is invalid CSS for lengths
}

const fmtPx = (px) => `${Math.round(px * 10) / 10}px`;

// ------------------------------------------------------------- HTML helpers

function attrOf(tag, name) {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
}

function stripTags(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function bodyInner(html) {
  const m = String(html || "").match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (m) return m[1];
  return String(html || "").replace(/<head[\s\S]*?<\/head>/i, " ");
}

// Inline style="" attributes become pseudo-rules so every CSS check sees
// them, labelled with the element they sit on.
function inlineStyleRules(html) {
  const rules = [];
  for (const m of String(html || "").matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
    const style = attrOf(m[2], "style");
    if (!style) continue;
    const cls = (attrOf(m[2], "class") || "").trim().split(/\s+/).filter(Boolean)[0];
    const id = attrOf(m[2], "id");
    const label = m[1].toLowerCase() + (id ? `#${id}` : cls ? `.${cls}` : "") + " (inline)";
    rules.push({ selector: label, decls: parseDeclarations(style), media: null, inlineTag: m[1].toLowerCase() });
  }
  return rules;
}

// ------------------------------------------------------------ check factory

// Evidence is bilingual: { en, zh }. Plain strings are accepted for
// backwards compatibility and used for both languages. evidenceText
// keeps the old zh string shape for consumers that expect a string.
const ev = (en, zh) => ({ en, zh });

function makeCheck(def, source, status, evidence) {
  const label = source === "static"
    ? { en: "Static estimate", zh: "靜態估計" }
    : { en: "Rendered measurement", zh: "渲染實測" };
  const body = typeof evidence === "string" ? { en: evidence, zh: evidence } : evidence;
  const full = {
    en: `${label.en}: ${body.en}`,
    zh: `${label.zh}：${body.zh}`,
  };
  return {
    id: def.id,
    source,
    styleOnly: Boolean(def.styleOnly),
    severity: def.severity,
    status,
    evidence: full,
    evidenceText: full.zh,
    title: def.title,
    fix: def.fix,
    verify: def.verify,
    effortHours: def.effortHours,
  };
}

const STATIC_DEFS = {
  "d-font-size": {
    severity: "major", effortHours: 0.5,
    title: { en: "Body text size (static estimate)", zh: "正文字大小（靜態估計）" },
    fix: {
      en: "Set body font-size to at least 16px so body text is readable without zooming.",
      zh: "把 body 字級設到至少 16px，客人不用放大就看得清楚正文。",
    },
    verify: {
      en: "Open the page at 390px wide and confirm body text reads comfortably without pinch-zoom.",
      zh: "用 390px 寬打開頁面，確認正文不用雙指放大就看得清楚。",
    },
  },
  "d-line-height": {
    severity: "minor", effortHours: 0.5,
    title: { en: "Body line height (static estimate)", zh: "正文行距（靜態估計）" },
    fix: {
      en: "Line height is the gap between lines of text. Set body line-height to 1.5-1.7 so lines do not crowd each other.",
      zh: "行距就是每一行文字之間的空隙。把 body 的 line-height 設成 1.5–1.7，行與行不要擠在一起。",
    },
    verify: {
      en: "Read a full paragraph on a phone; lines should be easy to tell apart.",
      zh: "在手機上讀一整段文字，每一行應該分得清清楚楚。",
    },
  },
  "d-responsive": {
    severity: "major", effortHours: 4,
    title: { en: "Responsive breakpoints (static estimate)", zh: "手機版排版切換點（靜態估計）" },
    fix: {
      en: "A breakpoint is a screen width where the layout rearranges for phones. Add @media rules (e.g. max-width: 768px) plus a viewport meta tag.",
      zh: "切換點就是螢幕變窄時版面重新排的寬度。加上 @media 規則（例如 max-width: 768px），並確認有 viewport meta 標籤。",
    },
    verify: {
      en: "Resize the browser to 390px wide; the layout should rearrange instead of shrinking or scrolling sideways.",
      zh: "把瀏覽器拉到 390px 寬，版面應該重新排好，而不是整頁縮小或左右捲動。",
    },
  },
  "d-touch-css": {
    severity: "major", effortHours: 2,
    title: { en: "Tap target size in CSS (static estimate)", zh: "手指要點的按鈕大小（靜態估計）" },
    fix: {
      en: "A tap target is the area a finger has to hit. Give buttons, links and inputs a height/min-height of at least 44px.",
      zh: "觸控目標就是手指要點中的那塊面積。讓按鈕、連結、輸入框的 height 或 min-height 至少 44px，才不會點錯。",
    },
    verify: {
      en: "On a real phone, tap each button and nav link once; every tap should land first try.",
      zh: "拿真手機把每個按鈕和選單連結各點一次，每次都應該一次點中。",
    },
  },
  "d-overflow-risk": {
    severity: "major", effortHours: 2,
    title: { en: "Fixed widths wider than a phone (static estimate)", zh: "比手機還寬的固定寬度（靜態估計）" },
    fix: {
      en: "Replace fixed widths over 390px with max-width: 100% (or a percentage) so the block shrinks to fit a phone instead of forcing sideways scrolling.",
      zh: "把超過 390px 的固定寬度改成 max-width: 100%（或百分比），讓區塊自己縮進手機寬度，不要逼客人左右滑。",
    },
    verify: {
      en: "Open at 390px wide and check there is no horizontal scrollbar and nothing is cut off.",
      zh: "用 390px 寬打開，確認沒有左右捲軸、內容沒有被切掉。",
    },
  },
  "d-contrast-static": {
    severity: "major", effortHours: 1,
    title: { en: "Text/background contrast in CSS (static estimate)", zh: "文字與背景的對比（靜態估計）" },
    fix: {
      en: "Contrast is how much the text stands out from its background. Darken the text or lighten the background until the ratio reaches at least 4.5:1.",
      zh: "對比就是文字從背景裡跳出來的程度。把字加深或背景變淺，讓比值至少到 4.5:1，眼睛才不吃力。",
    },
    verify: {
      en: "Re-run the audit; the worst pair listed in the evidence should now be 4.5:1 or higher.",
      zh: "重跑一次檢查，證據裡列的最差配對應該變成 4.5:1 以上。",
    },
  },
  "d-first-screen": {
    severity: "major", effortHours: 2,
    title: { en: "First screen has a headline and a next step (static estimate)", zh: "第一屏有標題和下一步按鈕（靜態估計）" },
    fix: {
      en: "Put one clear H1 headline and one obvious action button/link (e.g. Start, Calculate, Free trial) near the top of the page.",
      zh: "在頁面上方放一個講清楚的 H1 大標題，和一個明顯的行動按鈕（例如「開始計算」「免費試用」），客人一進來就知道下一步按哪裡。",
    },
    verify: {
      en: "Open the page on a phone without scrolling: the headline and the main button should both be visible.",
      zh: "用手機打開頁面不要捲動，大標題和主要按鈕應該同時看得到。",
    },
  },
  "d-heading-scale": {
    severity: "minor", effortHours: 1,
    title: { en: "Headline size (static estimate)", zh: "大標題字級（靜態估計）" },
    fix: {
      en: "Give the H1 a clear size step over body text (26px or more on phones) so the page topic reads at a glance.",
      zh: "H1 字級要明顯大過正文（手機上至少 26px），客人一眼就知道這頁在講什麼。",
    },
    verify: {
      en: "Open at 390px wide: the headline should clearly dominate the first screen.",
      zh: "用 390px 寬打開，大標題應該明顯是第一屏的主角。",
    },
  },
  "d-palette": {
    severity: "minor", effortHours: 2,
    title: { en: "Colour palette discipline (static estimate)", zh: "配色數量（靜態估計）" },
    fix: {
      en: "A disciplined palette reuses a small set of colours. Consolidate one-off hex values into shared variables/tokens.",
      zh: "配色有紀律的網站會重複用同一組顏色。把一次性的色碼收成共用變數，不要每處一個新顏色。",
    },
    verify: {
      en: "Re-run the audit; distinct hex colours in CSS should drop toward a dozen.",
      zh: "重跑一次檢查，CSS 裡不重複的色碼數應該降到十幾個以內。",
    },
  },
  "d-box-nesting": {
    severity: "minor", effortHours: 3, styleOnly: true,
    title: { en: "Boxes inside boxes (style only, static estimate)", zh: "框中框層數（風格項，靜態估計）" },
    fix: {
      en: "Separate sections with spacing, type size and background colour instead of nesting card/box/panel containers inside each other.",
      zh: "分區改用留白、字級大小和底色，不要把 card/box/panel 一層一層包起來，手機上每一層框都在吃寬度。",
    },
    verify: {
      en: "At 390px wide, text should use most of the screen width instead of being squeezed by nested borders and padding.",
      zh: "在 390px 寬下，文字應該用掉大部分螢幕寬度，而不是被一層層邊框和內距擠窄。",
    },
  },
  "d-ai-template": {
    severity: "minor", effortHours: 4, styleOnly: true,
    title: { en: "Generic AI-template look (style only, static estimate)", zh: "AI 套版感特徵（風格項，靜態估計）" },
    fix: {
      en: "Swap the purple-blue gradient, emoji feature cards and buzzwords for your own colours, real photos/screenshots and plain words that say what the product does.",
      zh: "把紫藍漸層、emoji 特色卡和空話拿掉，換成自己的顏色、真實照片或截圖，和一句講清楚產品在做什麼的白話。",
    },
    verify: {
      en: "Show the page to someone for five seconds; they should remember your product, not 'another AI site'.",
      zh: "把頁面給別人看五秒，他應該記得你的產品，而不是「又一個 AI 網站」。",
    },
  },
};

for (const [id, def] of Object.entries(STATIC_DEFS)) def.id = id;

// --------------------------------------------------------- static analysis

// Selector parts that target body/html themselves (body, html, body.home,
// html > body…). Returns "body" | "html" | null.
function bodyOrHtmlPart(part) {
  const last = part.trim().split(/[\s>+~]+/).pop() || "";
  const m = last.match(/^(body|html)(?=$|[.#:\[])/i);
  return m ? m[1].toLowerCase() : null;
}

function selectorParts(selector) {
  return splitTopLevel(selector, ",").map((s) => s.trim()).filter(Boolean);
}

// Last declaration of `props` on body (preferred) or html rules.
// Returns { value, selector, on } or null.
function bodyDecl(rules, props) {
  let found = null;
  for (const rule of rules) {
    if (!appliesOnPhone(rule.media)) continue; // desktop-only override ≠ mobile size
    const value = props.map((p) => rule.decls.get(p)).find((v) => v !== undefined);
    if (value === undefined) continue;
    for (const part of selectorParts(rule.selector)) {
      const on = rule.inlineTag && (rule.inlineTag === "body" || rule.inlineTag === "html")
        ? rule.inlineTag : bodyOrHtmlPart(part);
      if (!on) continue;
      // body beats html regardless of order; within the same element the
      // later rule wins (a rough cascade approximation, stated as such).
      if (!found || on === "body" || found.on !== "body") {
        found = { value, selector: rule.selector, on };
      }
    }
  }
  return found;
}

// font shorthand: "italic bold 16px/1.5 'Noto Sans', sans-serif"
function fontShorthand(decls) {
  const font = decls.get("font");
  if (!font) return {};
  const m = font.match(/([\d.]+(?:px|rem|em|pt|%))(?:\s*\/\s*([\d.]+(?:px|rem|em|pt|%)?))?/);
  return m ? { size: m[1], lineHeight: m[2] } : {};
}

function checkFontSize(rules) {
  const def = STATIC_DEFS["d-font-size"];
  let hit = bodyDecl(rules, ["font-size"]);
  if (!hit) {
    for (const rule of rules) {
      if (!appliesOnPhone(rule.media)) continue;
      const { size } = fontShorthand(rule.decls);
      if (!size) continue;
      const on = selectorParts(rule.selector).map(bodyOrHtmlPart).find(Boolean);
      if (on) hit = { value: size, selector: rule.selector, on };
    }
  }
  if (!hit) {
    return makeCheck(def, "static", "unknown", ev(
      "No body/html font-size declaration found, so the real size cannot be confirmed statically (it may live in external CSS we did not get, or be the browser default 16px). Not scored.",
      "找不到 body/html 的 font-size 宣告，靜態無法確認實際字級（可能在未提供的外部 CSS 或瀏覽器預設 16px），不判定好壞。"));
  }
  const len = lengthToPx(hit.value);
  if (!len) {
    return makeCheck(def, "static", "unknown", ev(
      `${hit.selector} { font-size: ${hit.value} } cannot be converted to px statically. Not scored.`,
      `${hit.selector} { font-size: ${hit.value} } 無法靜態換算成 px，靜態無法確認，不判定好壞。`));
  }
  const note = len.note ? `（${len.note}）` : "";
  const evidence = ev(
    `${hit.selector} { font-size: ${hit.value} } is about ${fmtPx(len.px)}${note}. Thresholds: under 14px too small, 14-15px small, 16px or more passes.`,
    `${hit.selector} { font-size: ${hit.value} } ≈ ${fmtPx(len.px)}${note}；門檻：<14px 太小、14–15px 偏小、≥16px 合格。`);
  const status = len.px < 14 ? "fail" : len.px < 16 ? "warn" : "pass";
  return makeCheck(def, "static", status, evidence);
}

function checkLineHeight(rules, bodyFontPx) {
  const def = STATIC_DEFS["d-line-height"];
  let hit = bodyDecl(rules, ["line-height"]);
  if (!hit) {
    for (const rule of rules) {
      if (!appliesOnPhone(rule.media)) continue;
      const { lineHeight } = fontShorthand(rule.decls);
      if (!lineHeight) continue;
      const on = selectorParts(rule.selector).map(bodyOrHtmlPart).find(Boolean);
      if (on) hit = { value: lineHeight, selector: rule.selector, on };
    }
  }
  if (!hit) {
    return makeCheck(def, "static", "unknown", ev(
      "No body line-height declaration found, so line spacing cannot be confirmed statically (it may live in external CSS we did not get). Not scored.",
      "找不到 body 的 line-height 宣告，靜態無法確認行距（可能在未提供的外部 CSS），不判定好壞。"));
  }
  const raw = hit.value.trim().toLowerCase();
  let ratio = null, how = { en: "", zh: "" };
  if (/^[\d.]+$/.test(raw)) { ratio = parseFloat(raw); how = { en: "unitless ratio", zh: "倍率" }; }
  else if (raw.endsWith("%")) { ratio = parseFloat(raw) / 100; how = { en: "converted from percent", zh: "百分比換算" }; }
  else {
    const len = lengthToPx(raw);
    if (len) {
      const base = bodyFontPx || REM_BASE_PX;
      ratio = len.px / base;
      how = {
        en: `${fmtPx(len.px)} / font size ${fmtPx(base)}${bodyFontPx ? "" : " (font size unknown, estimated at 16px)"}`,
        zh: `${fmtPx(len.px)} ÷ 字級 ${fmtPx(base)}${bodyFontPx ? "" : "（字級未知，以 16px 估）"}`,
      };
    }
  }
  if (ratio === null || !Number.isFinite(ratio)) {
    return makeCheck(def, "static", "unknown", ev(
      `${hit.selector} { line-height: ${hit.value} } cannot be converted to a ratio statically (normal depends on the font). Not scored.`,
      `${hit.selector} { line-height: ${hit.value} } 無法靜態換算成倍率（normal 由字體決定），靜態無法確認，不判定好壞。`));
  }
  const r = Math.round(ratio * 100) / 100;
  const evidence = ev(
    `${hit.selector} { line-height: ${hit.value} } is about ${r}x (${how.en}). Thresholds: under 1.35 cramped, 1.35-1.5 tight, 1.5 or more passes (WCAG text-spacing guidance).`,
    `${hit.selector} { line-height: ${hit.value} } ≈ ${r} 倍（${how.zh}）；門檻：<1.35 太擠、1.35–1.5 偏擠、≥1.5 合格（WCAG 文字間距建議）。`);
  const status = ratio < 1.35 ? "fail" : ratio < 1.5 ? "warn" : "pass";
  return makeCheck(def, "static", status, evidence);
}

function checkResponsive(html, cssTextsAll) {
  const def = STATIC_DEFS["d-responsive"];
  const preludes = cssTextsAll.flatMap(mediaPreludes);
  // Only width-based queries rearrange a layout for phones; @media print
  // alone does not make a site responsive.
  const widthQueries = preludes.filter((p) => /(min|max)-width/i.test(p) || /\bwidth\s*(>=|<=|>|<)/i.test(p));
  const breakpoints = [...new Set(
    widthQueries.flatMap((p) => [
      ...[...p.matchAll(/(?:min|max)-width\s*:\s*([\d.]+(?:px|rem|em))/gi)].map((m) => m[1]),
      ...[...p.matchAll(/\bwidth\s*(?:>=|<=|>|<)\s*([\d.]+(?:px|rem|em))/gi)].map((m) => m[1]),
    ]),
  )];
  const hasViewport = /<meta\b[^>]*name\s*=\s*["']?viewport/i.test(html);
  const bp = breakpoints.length ? ` (${breakpoints.slice(0, 8).join(", ")})` : "";
  const evBase = ev(
    `${preludes.length} @media rules, ${widthQueries.length} of them width breakpoints${bp}; viewport meta ${hasViewport ? "present" : "missing"}.`,
    `@media 共 ${preludes.length} 個，其中寬度斷點 ${widthQueries.length} 個${breakpoints.length ? `（${breakpoints.slice(0, 8).join(", ")}）` : ""}；viewport meta ${hasViewport ? "有" : "沒有"}。`);
  const withNote = (en, zh) => ev(evBase.en + en, evBase.zh + zh);
  if (breakpoints.length >= 2 && hasViewport) {
    return makeCheck(def, "static", "pass", evBase);
  }
  if (widthQueries.length >= 1) {
    return makeCheck(def, "static", "warn", withNote(
      hasViewport
        ? " Only one distinct breakpoint: phones and tablets get the same layout. Two or more (e.g. phone + tablet) passes."
        : " Note: breakpoints exist but the viewport meta is missing, so phones may ignore them.",
      hasViewport
        ? "只有一個寬度斷點，手機和平板共用同一種排版；兩個以上（手機＋平板）才合格。"
        : "注意：有斷點但缺 viewport meta，手機可能不會照斷點排。"));
  }
  if (hasViewport) {
    return makeCheck(def, "static", "warn", withNote(
      "Viewport is present but there are no width breakpoints: the layout may only shrink instead of rearranging for phones (external CSS we did not get could hide them).",
      "有 viewport 但沒有任何寬度斷點，版面可能只是被縮小、沒有為手機重新排（外部 CSS 未提供時也可能漏看）。"));
  }
  return makeCheck(def, "static", "fail", withNote(
    "No width breakpoints and no viewport meta: on a phone this is most likely the desktop layout squeezed down.",
    "沒有寬度斷點也沒有 viewport meta，手機上多半是桌機版面硬縮小。"));
}

const TOUCH_SELECTOR_RE = /(^|[\s>+~])(button|a|input|select|textarea)(?=$|[\s>+~.:\[#])/i;
const ROLE_BUTTON_RE = /\[\s*role\s*=\s*["']?button["']?\s*\]/i;

function checkTouchCss(rules) {
  const def = STATIC_DEFS["d-touch-css"];
  const measured = [];
  for (const rule of rules) {
    if (!appliesOnPhone(rule.media)) continue;
    // Pseudo-elements (::after underlines, range thumbs/tracks) and
    // non-tappable inputs are decoration, not touch targets.
    if (!rule.inlineTag && /::/.test(rule.selector)) continue;
    if (!rule.inlineTag && /\[\s*type\s*=\s*["']?(range|checkbox|radio|hidden|file|color)/i.test(rule.selector)) continue;
    const relevant = rule.inlineTag
      ? ["button", "a", "input", "select", "textarea"].includes(rule.inlineTag)
      : selectorParts(rule.selector).some((p) => TOUCH_SELECTOR_RE.test(p) || ROLE_BUTTON_RE.test(p));
    if (!relevant) continue;
    const heights = ["height", "min-height"]
      .map((p) => [p, rule.decls.get(p)])
      .filter(([, v]) => v !== undefined)
      .map(([p, v]) => ({ prop: p, value: v, len: lengthToPx(v) }))
      // min-height:0 is a reset, not a size; percentage heights are
      // relative to the container (e.g. a full-row checkbox overlay),
      // so they say nothing about absolute tap height — skip them.
      .filter((h) => h.len && h.len.px > 0 && !String(h.value).trim().endsWith("%"));
    if (!heights.length) continue;
    // min-height wins over a smaller height, so the effective floor is the max.
    const eff = heights.reduce((a, b) => (b.len.px > a.len.px ? b : a));
    measured.push({ selector: rule.selector, ...eff });
  }
  if (!measured.length) {
    return makeCheck(def, "static", "unknown", ev(
      "No height/min-height declarations for button/a/input/select/textarea/[role=button], so real tap height cannot be confirmed statically (padding may provide it). Not scored.",
      "找不到 button/a/input/select/textarea/[role=button] 的 height/min-height 宣告，靜態無法確認按鈕實際高度（可能靠 padding 撐高），不判定好壞。"));
  }
  const small = measured.filter((m) => m.len.px < 44).sort((a, b) => a.len.px - b.len.px);
  const list = (arr, sep = "; ") => arr.slice(0, 8)
    .map((m) => `${m.selector} { ${m.prop}: ${m.value} } ≈ ${fmtPx(m.len.px)}`).join(sep);
  if (!small.length) {
    const min = measured.reduce((a, b) => (b.len.px < a.len.px ? b : a));
    return makeCheck(def, "static", "pass", ev(
      `${measured.length} relevant rules; the shortest is ${list([min])}; all are 44px or taller.`,
      `共 ${measured.length} 條相關規則，最矮的是 ${list([min], "；")}，全部 ≥44px。`));
  }
  const status = small.some((m) => m.len.px < 36) ? "fail" : "warn";
  return makeCheck(def, "static", status, ev(
    `${small.length}/${measured.length} rules are under 44px tall: ${list(small)}${small.length > 8 ? `; ...${small.length} in total` : ""}. Thresholds: under 36px hard to tap, 36-43px small, 44px or more passes.`,
    `${small.length}/${measured.length} 條規則高度 <44px：${list(small, "；")}${small.length > 8 ? `；…共 ${small.length} 條` : ""}。門檻：<36px 很難點、36–43px 偏小、≥44px 合格。`));
}

// A rule inside @media (min-width: 768px) never applies on a 390px
// phone; neither does one inside @media (max-width: 320px).
function appliesOnPhone(media) {
  if (!media) return true;
  const toPx = (m) => parseFloat(m[1]) * (m[2].toLowerCase() === "px" ? 1 : REM_BASE_PX);
  const min = media.match(/min-width\s*:\s*([\d.]+)(px|rem|em)/i)
    || media.match(/\bwidth\s*>=\s*([\d.]+)(px|rem|em)/i)
    || media.match(/([\d.]+)(px|rem|em)\s*<=\s*width/i);
  if (min && toPx(min) > 390) return false;
  const max = media.match(/max-width\s*:\s*([\d.]+)(px|rem|em)/i)
    || media.match(/\bwidth\s*<=\s*([\d.]+)(px|rem|em)/i)
    || media.match(/([\d.]+)(px|rem|em)\s*>=\s*width/i);
  if (max && toPx(max) < 390) return false;
  const strict = media.match(/\bwidth\s*<\s*([\d.]+)(px|rem|em)/i);
  if (strict && toPx(strict) <= 390) return false;
  return true;
}

// Horizontal-scroll containers are the standard way to fit a wide table
// on a phone: the table keeps its min-width, the wrapper scrolls. A
// fixed width inside such a wrapper is not a page-overflow bug, and
// static CSS cannot prove which element wraps which — so when scroll
// signals exist, table-ish / min-width-utility offenders are downgraded
// to an info hint that asks for a rendered 390px check instead of
// entering the fix plan as a defect.
function scrollContainerSignals(rules, html) {
  const signals = [];
  for (const rule of rules) {
    const ox = (rule.decls.get("overflow-x") || "").trim().toLowerCase();
    const o = (rule.decls.get("overflow") || "").trim().toLowerCase();
    if (ox === "auto" || ox === "scroll" || o === "auto" || o === "scroll") {
      signals.push(`${rule.selector} { overflow${ox ? "-x" : ""}: ${ox || o} }`);
    }
  }
  // Utility classes in markup (Tailwind-style) never appear as CSS rules
  // in the fetched sheets, so scan class attributes too.
  if (/class\s*=\s*["'][^"']*\boverflow-x-(auto|scroll)\b/i.test(html || "")) {
    signals.push("HTML class overflow-x-auto/scroll");
  } else if (/class\s*=\s*["'][^"']*\boverflow-(auto|scroll)\b/i.test(html || "")) {
    signals.push("HTML class overflow-auto/scroll");
  }
  return [...new Set(signals)].slice(0, 4);
}

const TABLE_SELECTOR_RE = /(^|[\s>+~.,#:\[])table\b|table[-_]|[-_]table\b|\.min-w-/i;

function checkOverflowRisk(rules, html = "") {
  const def = STATIC_DEFS["d-overflow-risk"];
  const offenders = [];
  for (const rule of rules) {
    if (!appliesOnPhone(rule.media)) continue;
    const maxW = (rule.decls.get("max-width") || "").trim().toLowerCase();
    const capped = /^([\d.]+)%$/.test(maxW) && parseFloat(maxW) <= 100;
    if (capped) continue; // max-width:100% lets it shrink to the phone
    for (const prop of ["width", "min-width"]) {
      const value = rule.decls.get(prop);
      if (value === undefined) continue;
      const len = lengthToPx(value);
      if (len && len.px > 390) offenders.push({ selector: rule.selector, prop, value, px: len.px });
    }
  }
  if (!offenders.length) {
    return makeCheck(def, "static", "pass", ev(
      "No fixed widths over 390px without a max-width:100% cap were found (external CSS we did not get could hide some).",
      "沒有發現 >390px 且無 max-width:100% 上限的固定寬度（外部 CSS 未提供時可能漏看）。"));
  }
  const examples = (arr, sep = "; ") => arr.slice(0, 5)
    .map((o) => `${o.selector} { ${o.prop}: ${o.value} } ≈ ${fmtPx(o.px)}`).join(sep);
  const signals = scrollContainerSignals(rules, html);
  // Downgrade only offenders that plausibly live in a scroll wrapper:
  // table-related selectors, or min-width utilities when a scroll
  // container exists on the page. A plain .wrap{width:1200px} with an
  // unrelated scroll box elsewhere stays a real finding.
  const downgraded = offenders.filter((o) =>
    TABLE_SELECTOR_RE.test(o.selector) && (signals.length > 0 || /table/i.test(o.selector)));
  const real = offenders.filter((o) => !downgraded.includes(o));
  const signalNote = signals.length
    ? ev(`This page has horizontal-scroll container signals: ${signals.join("; ")}.`,
         `同頁有橫滑容器訊號：${signals.join("；")}。`)
    : ev("No overflow-x:auto/scroll container signals on this page.",
         "同頁未發現 overflow-x:auto/scroll 橫滑容器訊號。");
  if (!real.length) {
    return makeCheck(def, "static", "info", ev(
      `${offenders.length} fixed widths over 390px: ${examples(offenders)}. ${signalNote.en} ` +
      "These may sit inside a table scroll wrapper (table keeps its width, wrapper scrolls sideways — a common pattern). Static checks cannot prove whether the whole page scrolls sideways; " +
      "confirm with a rendered 390px check before changing anything. Hint only, not in the fix plan.",
      `${offenders.length} 處固定寬度 >390px：${examples(offenders, "；")}。${signalNote.zh}` +
      "可能是表格橫滑容器（表格保持寬度、外層左右滑是常見做法），靜態檢查無法確認整頁是否橫捲，" +
      "需 390px 渲染確認整頁是否橫捲後再決定改不改；先列提示、不進施工單。"));
  }
  const status = real.length > 3 ? "fail" : "warn";
  const downgradeNote = downgraded.length
    ? ev(` Another ${downgraded.length} widths look like they sit in table scroll wrappers (${examples(downgraded)}) and were downgraded to hints.`,
         `另有 ${downgraded.length} 處疑似表格橫滑容器內的寬度（${examples(downgraded, "；")}），已降為提示不計入。`)
    : ev("", "");
  return makeCheck(def, "static", status, ev(
    `${real.length} fixed widths over 390px with no max-width:100% in the same rule: ${examples(real)}${real.length > 5 ? `; ...${real.length} in total` : ""}. ` +
    `${signalNote.en} On a 390px phone these may force sideways scrolling or get cut off.${downgradeNote.en}`,
    `${real.length} 處固定寬度 >390px 且同規則無 max-width:100%：${examples(real, "；")}${real.length > 5 ? `；…共 ${real.length} 處` : ""}。` +
    `${signalNote.zh}390px 手機上可能左右捲動或被切掉。${downgradeNote.zh}`));
}

// First solid color token inside a background shorthand; gradients/images
// return null because the backdrop is not one color.
function backgroundColorOf(decls) {
  const bgc = decls.get("background-color");
  if (bgc) return bgc.trim();
  const bg = decls.get("background");
  if (!bg || /gradient|url\(/i.test(bg)) return null;
  const token = bg.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/i);
  if (token) return token[0];
  const named = bg.toLowerCase().split(/[^a-z]+/).find((w) => NAMED_COLORS[w]);
  return named || null;
}

// Well-known brand button colors with white text. Their contrast ratio
// is low by brand design; telling owners to recolor a LINE/Facebook/
// WhatsApp/YouTube button trades recognizability for a ratio, so these
// pairs are reported as a hint only — excluded from the status and the
// design score. Sources: LINE brand color #06C755 (LINE brand
// guidelines), WhatsApp #25D366, Facebook #1877F2, YouTube #FF0000
// (each platform's published brand palette).
const BRAND_BUTTON_COLORS = new Map([
  ["#06c755", "LINE"],
  ["#25d366", "WhatsApp"],
  ["#1877f2", "Facebook"],
  ["#ff0000", "YouTube"],
]);

function normalizeHex(value) {
  const rgb = parseColor(value);
  if (!rgb) return null;
  return "#" + rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
}

function brandButtonOf(fg, bg) {
  const fgHex = normalizeHex(fg);
  const bgHex = normalizeHex(bg);
  if (fgHex !== "#ffffff" || !bgHex) return null; // white text only
  return BRAND_BUTTON_COLORS.get(bgHex) || null;
}

function checkContrastStatic(rules) {
  const def = STATIC_DEFS["d-contrast-static"];
  const pairs = [];
  let skipped = 0;
  for (const rule of rules) {
    const fg = rule.decls.get("color");
    const bg = backgroundColorOf(rule.decls);
    if (!fg || !bg) continue;
    const ratio = contrastRatio(fg, bg);
    if (ratio === null) { skipped++; continue; } // translucent / var() etc.
    pairs.push({ selector: rule.selector, fg: fg.trim(), bg: bg.trim(), ratio, brand: brandButtonOf(fg, bg) });
  }
  if (!pairs.length) {
    return makeCheck(def, "static", "unknown", ev(
      `No rule sets both color and background(-color)${skipped ? ` (${skipped} pairs skipped: translucent or var() values cannot be computed)` : ""}, so contrast cannot be confirmed statically. Not scored.`,
      `找不到同規則同時寫 color 與 background(-color) 的配對${skipped ? `（${skipped} 組因半透明或 var() 無法計算）` : ""}，靜態無法確認對比，不判定好壞。`));
  }
  pairs.sort((a, b) => a.ratio - b.ratio);
  const brandLow = pairs.filter((pair) => pair.brand && pair.ratio < 4.5);
  const scored = pairs.filter((pair) => !pair.brand);
  const brandNote = brandLow.length
    ? ev(` Brand-colour hint (not scored): ${brandLow.map((pair) => `${pair.selector} white text on ${pair.brand} brand colour ${pair.bg} = ${pair.ratio}:1`).join("; ")}. ` +
      "Recolouring a brand button hurts recognisability, so this is a hint only, not a fix item.",
      `品牌色提示（不計分）：${brandLow.map((pair) => `${pair.selector} 白字配 ${pair.brand} 品牌色 ${pair.bg} = ${pair.ratio}:1`).join("；")}。` +
      "品牌色改色傷辨識度，僅提示、不列施工項。")
    : ev("", "");
  if (!scored.length) {
    return makeCheck(def, "static", brandLow.length ? "info" : "pass", ev(
      `${pairs.length} same-rule colour pairs; the only low-contrast ones are brand buttons.${brandNote.en}`,
      `共 ${pairs.length} 組同規則配對，低對比的只有品牌色按鈕。${brandNote.zh}`));
  }
  const worst = scored[0];
  const evidence = ev(
    `${pairs.length} same-rule colour pairs (${scored.length} scored, brand buttons excluded). Worst: ${worst.selector} { color: ${worst.fg}; background: ${worst.bg} } = ${worst.ratio}:1` +
    (scored.length > 1 ? `; second worst ${scored[1].ratio}:1 (${scored[1].selector})` : "") +
    `. Thresholds: under 3:1 nearly unreadable, 3-4.5:1 weak, 4.5:1 or more passes (large text has a lower bar; static checks cannot tell font size, so 4.5 is used for all).${brandNote.en}`,
    `共 ${pairs.length} 組同規則配對（品牌色按鈕除外 ${scored.length} 組計分），最差：${worst.selector} { color: ${worst.fg}; background: ${worst.bg} } = ${worst.ratio}:1` +
    (scored.length > 1 ? `；次差 ${scored[1].ratio}:1（${scored[1].selector}）` : "") +
    `。門檻：<3:1 幾乎看不清、3–4.5:1 偏弱、≥4.5:1 合格（大字門檻較低，靜態無法分辨字級，一律用 4.5 估）。${brandNote.zh}`);
  const status = worst.ratio < 3 ? "fail" : worst.ratio < 4.5 ? "warn" : brandLow.length ? "info" : "pass";
  return makeCheck(def, "static", status, evidence);
}

const CTA_TEXT_RE = /開始|計算|試算|查詢|檢測|免費|立即|下載|註冊|訂閱|購買|start|try|calculate|check|get started|sign up|download|subscribe|buy now|free/i;

function checkFirstScreen(html) {
  const def = STATIC_DEFS["d-first-screen"];
  const body = bodyInner(html).replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  // "Front of the body" approximation: the first ~10k chars of markup.
  const front = body.slice(0, 10000);
  const h1m = front.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const h1Text = h1m ? stripTags(h1m[1]) : "";
  let cta = null;
  for (const m of front.matchAll(/<(a|button)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
    const text = stripTags(m[3]);
    const cls = attrOf(m[2], "class") || "";
    if (CTA_TEXT_RE.test(text) || /(^|[\s_-])cta([\s_-]|$)|btn-primary/i.test(cls)) {
      cta = { text: text.slice(0, 40), cls };
      break;
    }
  }
  const approx = ev(
    " (static approximation: looks at the front of the body markup; whether it is truly in the first screen needs a rendered check)",
    "（靜態近似：看 body 前段標記，實際是否在第一屏要渲染實測才算數）");
  if (!h1Text) {
    return makeCheck(def, "static", "fail", ev(
      `No H1 with text in the front of the body${h1m ? " (an H1 exists but its text is empty)" : ""}${approx.en}. Visitors cannot tell what this page is about.`,
      `body 前段找不到有文字的 H1${h1m ? "（有 H1 但文字是空的）" : ""}${approx.zh}。客人一進來不知道這頁在講什麼。`));
  }
  if (!cta) {
    return makeCheck(def, "static", "warn", ev(
      `H1 "${h1Text.slice(0, 60)}" is there, but no action button/link in the front of the body (text containing start/calculate/check/free or similar, or a cta/btn-primary class)${approx.en}.`,
      `H1「${h1Text.slice(0, 60)}」有，但 body 前段找不到行動型按鈕/連結（文字含開始/計算/查詢/免費/start/try/calculate 等，或 class 含 cta/btn-primary）${approx.zh}。`));
  }
  return makeCheck(def, "static", "pass", ev(
    `H1 "${h1Text.slice(0, 60)}" plus action button "${cta.text || cta.cls}" are both in the front of the body${approx.en}.`,
    `H1「${h1Text.slice(0, 60)}」＋行動按鈕「${cta.text || cta.cls}」都在 body 前段${approx.zh}。`));
}

const CARD_CLASS_RE = /(^|[-_ ])(card|box|panel|container|wrapper)([-_ ]|$)/i;
const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

function checkBoxNesting(html) {
  const def = STATIC_DEFS["d-box-nesting"];
  const body = bodyInner(html).replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  const stack = []; // { tag, cardClass|null }
  let max = 0, maxChain = [];
  for (const m of body.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
    const [, closing, rawTag, attrs] = m;
    const tag = rawTag.toLowerCase();
    if (closing) {
      const idx = stack.map((s) => s.tag).lastIndexOf(tag);
      if (idx >= 0) stack.length = idx; // pop it and anything left open inside
      continue;
    }
    if (VOID_TAGS.has(tag) || /\/\s*$/.test(attrs)) continue;
    const cls = attrOf(attrs, "class") || "";
    const cardClass = CARD_CLASS_RE.test(cls) ? cls.trim().split(/\s+/).find((c) => CARD_CLASS_RE.test(c)) : null;
    stack.push({ tag, cardClass });
    if (cardClass) {
      const chain = stack.filter((s) => s.cardClass).map((s) => `.${s.cardClass}`);
      if (chain.length > max) { max = chain.length; maxChain = chain; }
    }
  }
  const evidence = max === 0
    ? ev("No card/box/panel/container/wrapper classes; box nesting is 0 levels.",
         "沒有 card/box/panel/container/wrapper 型 class，框中框 0 層。")
    : ev(`Card-like classes (card/box/panel/container/wrapper) nest ${max} levels deep: ${maxChain.join(" > ")}. Thresholds: 2 or fewer passes, 3 is a lot, 4 or more is too much.`,
         `卡片型 class（card/box/panel/container/wrapper）巢狀最深 ${max} 層：${maxChain.join(" > ")}。門檻：≤2 層合格、3 層偏多、≥4 層太多。`);
  const status = max <= 2 ? "pass" : max === 3 ? "warn" : "fail";
  return makeCheck(def, "static", status, evidence);
}

const BUZZWORDS = [
  "革命性", "賦能", "一站式", "無縫", "顛覆傳統", "全方位解決方案",
  "revolutionary", "seamless", "supercharge", "empower", "game-changer",
  "game changer", "cutting-edge", "cutting edge", "unlock the power",
  "elevate your", "transform your", "next-generation", "world-class",
];

// Purple/blue hue (240°-295°) with real saturation, inside a gradient.
function isPurpleBlueHex(hex) {
  const rgb = parseColor(hex);
  if (!rgb) return false;
  const [r, g, b] = rgb.map((c) => c / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === min) return false;
  const l = (max + min) / 2;
  const s = l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
  let h;
  if (max === r) h = ((g - b) / (max - min)) % 6;
  else if (max === g) h = (b - r) / (max - min) + 2;
  else h = (r - g) / (max - min) + 4;
  h = (h * 60 + 360) % 360;
  return h >= 235 && h <= 300 && s >= 0.35;
}

function checkAiTemplate(html, rules, cssTextsAll) {
  const def = STATIC_DEFS["d-ai-template"];
  const hits = [];
  const allCss = cssTextsAll.join("\n");

  // 1. purple-blue gradient
  for (const m of stripCssComments(allCss).matchAll(/linear-gradient\(([^)]*)\)/gi)) {
    const inner = m[1];
    const namedHit = /\b(purple|violet|indigo)\b/i.test(inner);
    const hexHit = (inner.match(/#[0-9a-f]{3,8}\b/gi) || []).find(isPurpleBlueHex);
    if (namedHit || hexHit) {
      hits.push(ev(`purple-blue gradient linear-gradient(${inner.trim().slice(0, 60)})`,
                   `紫藍漸層 linear-gradient(${inner.trim().slice(0, 60)})`));
      break;
    }
  }

  // 2. emoji feature cards: >=3 emoji across h2/h3/li
  const body = bodyInner(html);
  let emojiCount = 0;
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/gu;
  for (const m of body.matchAll(/<(h2|h3|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    emojiCount += (stripTags(m[2]).match(emojiRe) || []).length;
  }
  if (emojiCount >= 3) hits.push(ev(`emoji feature cards (${emojiCount} emoji across h2/h3/li)`,
                                     `emoji 特色卡（h2/h3/li 裡共 ${emojiCount} 個 emoji）`));

  // 3. buzzwords in visible text
  const text = stripTags(html).toLowerCase();
  const words = BUZZWORDS.filter((w) => text.includes(w.toLowerCase()));
  if (words.length) hits.push(ev(`buzzwords: ${words.slice(0, 6).join(", ")}`,
                                  `套版空話：${words.slice(0, 6).join("、")}`));

  // 4. centered hero
  const heroCentered = rules.some((rule) =>
    /hero/i.test(rule.selector) &&
    (rule.decls.get("text-align") || "").trim().toLowerCase() === "center");
  if (heroCentered) hits.push(ev("centred hero (hero selector with text-align: center)",
                                  "置中 hero（hero 選擇器 text-align: center）"));

  // 5. Inter font
  const interInCss = /font-family\s*:[^;}]*\bInter\b/i.test(stripCssComments(allCss)) ||
    rules.some((r) => /\bInter\b/.test(r.decls.get("font-family") || ""));
  const interInLink = /family=Inter\b/i.test(html);
  if (interInCss || interInLink) hits.push(ev("Inter font declaration", "Inter 字體宣告"));

  const status = hits.length >= 3 ? "warn" : hits.length >= 1 ? "info" : "pass";
  const evidence = hits.length
    ? ev(`${hits.length}/5 template traits matched: ${hits.map((h) => h.en).join("; ")}. 3 or more is a warning, 1-2 is FYI only (style item, not scored).`,
         `命中 ${hits.length}/5 項特徵：${hits.map((h) => h.zh).join("；")}。命中 ≥3 項提醒、1–2 項僅供參考（風格項不計分）。`)
    : ev("None of the 5 traits matched (purple-blue gradient, emoji feature cards, buzzwords, centred hero, Inter font).",
         "5 項特徵（紫藍漸層、emoji 特色卡、套版空話、置中 hero、Inter 字體）都沒命中。");
  return makeCheck(def, "static", status, evidence);
}

function checkHeadingScale(rules) {
  const def = STATIC_DEFS["d-heading-scale"];
  let best = null;
  for (const rule of rules) {
    if (!appliesOnPhone(rule.media)) continue;
    const value = rule.decls.get("font-size");
    if (!value) continue;
    const isH1 = selectorParts(rule.selector).some((part) =>
      /(^|[\s>+~])h1(?=$|[\s>+~.:\[#])/i.test(part.trim()));
    if (!isH1) continue;
    const len = lengthToPx(value);
    if (len && (!best || len.px > best.px)) best = { px: len.px, value, selector: rule.selector };
  }
  if (!best) return makeCheck(def, "static", "unknown", ev(
    "No H1 font-size declaration found in the CSS we got, so headline size cannot be confirmed statically. Not scored.",
    "拿到的 CSS 裡找不到 H1 字級宣告，靜態無法確認大標題大小，不判定好壞。"));
  const status = best.px >= 26 ? "pass" : best.px >= 20 ? "warn" : "fail";
  return makeCheck(def, "static", status, ev(
    `${best.selector} { font-size: ${best.value} } ≈ ${fmtPx(best.px)}. Thresholds: under 20px headline barely stands out, 20-25px small, 26px or more passes.`,
    `${best.selector} { font-size: ${best.value} } ≈ ${fmtPx(best.px)}；門檻：<20px 標題不突出、20–25px 偏小、≥26px 合格。`));
}

// Similar shades (hover states, one-step greys, near-identical surface
// tints) are one palette colour to a human, so counting raw hex values
// punished disciplined sites: a grey ramp alone could add 8 "colours".
// Colours within this RGB distance of a more frequent colour merge into
// it. 32 merges shade steps (#111111/#222222 are 29 apart,
// #F6F5F0/#ECEAE2 are 17) but keeps distinct hues and status colours
// apart (brick #C84319 vs amber #B4690E are 44 apart, teal #146C6E vs
// green #3E8E6E are 54). Calibrated 2026-12-18 on six live sites; see
// docs/palette-calibration-2026-12-18.md. Thresholds are unchanged.
export const PALETTE_CLUSTER_DISTANCE = 32;

export function clusterPaletteColours(hexCounts, distance = PALETTE_CLUSTER_DISTANCE) {
  // hexCounts: Map of 6-digit hex (no #) -> occurrence count. Most
  // frequent colours become cluster representatives first, so a rare
  // one-off shade merges into the main colour, not the other way round.
  const reps = [];
  const sorted = [...hexCounts.entries()].sort((a, b) => b[1] - a[1]);
  for (const [hex] of sorted) {
    const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const near = reps.some((r) =>
      Math.hypot(rgb[0] - r[0], rgb[1] - r[1], rgb[2] - r[2]) <= distance);
    if (!near) reps.push(rgb);
  }
  return reps.length;
}

function checkPalette(cssTextsAll, { dualTheme = false } = {}) {
  const def = STATIC_DEFS["d-palette"];
  // Count every colour notation, not just hex: rgb()/hsl() and named
  // colours in declaration values (scanning values only, so a class
  // named .red or content text never counts as a colour).
  const rgbCounts = new Map();
  const bump = (rgb) => {
    if (!rgb) return;
    const key = rgb.join(",");
    rgbCounts.set(key, (rgbCounts.get(key) || 0) + 1);
  };
  const namedRe = new RegExp(`\\b(${Object.keys(NAMED_COLORS).join("|")})\\b`, "gi");
  for (const css of cssTextsAll) {
    const clean = stripCssComments(css);
    for (const m of clean.matchAll(/#[0-9a-f]{3,8}\b/gi)) bump(parseColor(m[0]));
    for (const m of clean.matchAll(/\b(?:rgba?|hsla?)\([^)]*\)/gi)) bump(parseColor(m[0]));
    for (const decl of clean.matchAll(/:\s*([^;{}]+)/g)) {
      for (const m of decl[1].matchAll(namedRe)) bump(parseColor(m[1]));
    }
  }
  if (rgbCounts.size === 0) return makeCheck(def, "static", "unknown", ev(
    "No colours found in the CSS we got, so palette discipline cannot be judged statically. Not scored.",
    "拿到的 CSS 裡找不到顏色，靜態無法判斷配色紀律，不判定好壞。"));
  const raw = rgbCounts.size;
  const reps = [];
  for (const [key] of [...rgbCounts.entries()].sort((a, b) => b[1] - a[1])) {
    const rgb = key.split(",").map(Number);
    if (!reps.some((r) => Math.hypot(rgb[0] - r[0], rgb[1] - r[1], rgb[2] - r[2])
      <= PALETTE_CLUSTER_DISTANCE)) reps.push(rgb);
  }
  const n = reps.length;
  // Dual-theme sites carry two palettes on purpose (light + dark):
  // the limit doubles and the evidence says so. Not a free pass —
  // a genuinely scattered dual palette still fails.
  const passMax = dualTheme ? 28 : 14;
  const warnMax = dualTheme ? 48 : 24;
  const status = n <= passMax ? "pass" : n <= warnMax ? "warn" : "fail";
  const dualNote = dualTheme
    ? [" Dual theme detected, so the limit is doubled (two deliberate palettes, not drift).",
       "偵測到雙主題，門檻加倍（兩套故意設計的色票，不是失控）。"]
    : ["", ""];
  return makeCheck(def, "static", status, ev(
    `${n} colours in CSS after merging similar shades (${raw} raw colour values, hex/rgb/hsl/named). Thresholds: ${passMax} or fewer is a disciplined palette, ${passMax + 1}-${warnMax} is drifting, over ${warnMax} usually means one-off colours everywhere.${dualNote[0]}`,
    `合併相近色後 CSS 有 ${n} 種顏色（原始顏色值 ${raw} 種，含 hex／rgb／hsl／命名色）；門檻：≤${passMax} 種是配色有紀律、${passMax + 1}–${warnMax} 種開始失控、>${warnMax} 種多半到處是一次性顏色。${dualNote[1]}`));
}

export function staticDesignSignals(html, cssTexts = [], opts = {}) {
  const safeHtml = String(html || "");
  const external = (Array.isArray(cssTexts) ? cssTexts : [cssTexts])
    .filter((c) => typeof c === "string" && c.trim());
  const styleBlocks = [...safeHtml.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  const cssTextsAll = [...styleBlocks, ...external];
  const rules = [
    ...cssTextsAll.flatMap((css) => parseCssRules(css)),
    ...inlineStyleRules(safeHtml),
  ];

  const fontCheck = checkFontSize(rules);
  const fontHit = bodyDecl(rules, ["font-size"]);
  const bodyFontPx = fontHit ? (lengthToPx(fontHit.value)?.px ?? null) : null;

  return [
    fontCheck,
    checkLineHeight(rules, bodyFontPx),
    checkResponsive(safeHtml, cssTextsAll),
    checkTouchCss(rules),
    checkOverflowRisk(rules, safeHtml),
    checkContrastStatic(rules),
    checkFirstScreen(safeHtml),
    checkHeadingScale(rules),
    checkPalette(cssTextsAll, { dualTheme: Boolean(opts.dualTheme) }),
    checkBoxNesting(safeHtml),
    checkAiTemplate(safeHtml, rules, cssTextsAll),
  ];
}

// ------------------------------------------------------- rendered analysis

const RENDERED_DEFS = {
  "r-overflow": {
    severity: "critical", effortHours: 2,
    title: { en: "Horizontal overflow (rendered)", zh: "左右溢出捲動（渲染實測）" },
    fix: {
      en: "Find the element wider than the screen (fixed width, long unbroken text, negative margin) and cap it with max-width: 100%.",
      zh: "找出比螢幕還寬的元素（固定寬度、沒斷行的長字、負 margin），用 max-width: 100% 把它收進畫面。",
    },
    verify: {
      en: "Re-run the deep check; overflowX should be 0 at every viewport.",
      zh: "重跑深度檢查，每個視窗寬度的 overflowX 都應該是 0。",
    },
  },
  "r-small-text": {
    severity: "major", effortHours: 1,
    title: { en: "Share of tiny text on mobile (rendered)", zh: "手機上小字的比例（渲染實測）" },
    fix: {
      en: "Raise body and list text under 14px to at least 14px, ideally 16px; keep only footnotes small.",
      zh: "把小於 14px 的正文和清單字放大到至少 14px、最好 16px，只有註腳可以留小字。",
    },
    verify: {
      en: "Re-run the deep check at 390px; the under-14px share should drop to 5% or less.",
      zh: "在 390px 重跑深度檢查，小於 14px 的比例應該降到 5% 以下。",
    },
  },
  "r-line-height": {
    severity: "minor", effortHours: 0.5,
    title: { en: "Cramped line height (rendered)", zh: "行距太擠的段落（渲染實測）" },
    fix: {
      en: "Line height is the gap between lines. Set paragraph line-height to 1.5-1.7.",
      zh: "行距就是每一行之間的空隙。把段落的 line-height 設成 1.5–1.7。",
    },
    verify: {
      en: "Re-run the deep check; long paragraphs with line-height under 1.4 should be gone.",
      zh: "重跑深度檢查，行距小於 1.4 倍的長段落應該消失。",
    },
  },
  "r-contrast": {
    severity: "major", effortHours: 1,
    title: { en: "Text contrast (rendered)", zh: "文字對比（渲染實測）" },
    fix: {
      en: "Contrast is how much text stands out from its background. Darken text or lighten backgrounds until normal text reaches 4.5:1 (large text 3:1).",
      zh: "對比就是文字從背景跳出來的程度。加深文字或變淺背景，讓一般文字到 4.5:1（大字 3:1）。",
    },
    verify: {
      en: "Re-run the deep check; contrastBad should be 0 and the worst ratio at least 4.5:1 for body text.",
      zh: "重跑深度檢查，contrastBad 應該是 0，最差比值至少 4.5:1。",
    },
  },
  "r-touch": {
    severity: "major", effortHours: 2,
    title: { en: "Tap target size (rendered)", zh: "手指要點的按鈕大小（渲染實測）" },
    fix: {
      en: "A tap target is the area a finger has to hit. Grow the listed links/buttons to at least 44×44px (padding counts).",
      zh: "觸控目標就是手指要點中的面積。把列出的連結/按鈕撐到至少 44×44px（padding 也算）。",
    },
    verify: {
      en: "Re-run the deep check; the under-44px list should be empty, then tap through on a real phone.",
      zh: "重跑深度檢查，小於 44px 的清單應該清空，再拿真手機逐一點一次。",
    },
  },
  "r-first-screen": {
    severity: "major", effortHours: 2,
    title: { en: "First screen on mobile (rendered)", zh: "手機第一屏（渲染實測）" },
    fix: {
      en: "Shrink the top navigation and move one clear headline plus one action button into the first screen, no scrolling needed.",
      zh: "把上方導覽列縮矮，讓一個清楚的大標題和一個行動按鈕不用捲動就看得到。",
    },
    verify: {
      en: "Re-run the deep check and look at the 390px screenshot: headline and button visible, nav under a quarter of the screen.",
      zh: "重跑深度檢查並看 390px 截圖：標題和按鈕看得到，導覽列不到畫面四分之一高。",
    },
  },
  "r-box-nesting": {
    severity: "minor", effortHours: 3, styleOnly: true,
    title: { en: "Boxes inside boxes (style only, rendered)", zh: "框中框層數（風格項，渲染實測）" },
    fix: {
      en: "Separate sections with spacing, type size and background colour instead of nesting card/box/panel containers.",
      zh: "分區改用留白、字級和底色，不要把 card/box/panel 一層層包起來吃掉手機寬度。",
    },
    verify: {
      en: "Look at the 390px screenshot: text should use most of the width, not sit inside three borders.",
      zh: "看 390px 截圖：文字應該用掉大部分寬度，而不是被三層邊框包在中間。",
    },
  },
};

for (const [id, def] of Object.entries(RENDERED_DEFS)) def.id = id;

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

export function analyzeRenderedMetrics(metrics) {
  const viewports = Array.isArray(metrics?.viewports) ? metrics.viewports.filter((v) => v && typeof v === "object") : [];
  const mobile = viewports.find((v) => v.width === 390) ||
    [...viewports].sort((a, b) => (a.width || 0) - (b.width || 0))[0] || null;
  const shot = mobile?.screenshot
    ? ev(`screenshot ${mobile.screenshot}`, `截圖 ${mobile.screenshot}`)
    : ev("no screenshot filename", "無截圖檔名");
  const unknown = (id, what) => makeCheck(RENDERED_DEFS[id], "rendered", "unknown", ev(
    `Measurement data is missing ${what}, so this cannot be judged (not counted as a failure).`,
    `量測資料缺 ${what}，無法判定（不當作失敗）。`));
  const checks = [];

  // r-overflow: any viewport
  {
    const def = RENDERED_DEFS["r-overflow"];
    const measured = viewports.filter((v) => isNum(v.overflowX));
    if (!measured.length) checks.push(unknown("r-overflow", "overflowX"));
    else {
      const worst = Math.max(...measured.map((v) => v.overflowX));
      const evidence = ev(
        measured.map((v) => `${v.width}px wide overflows by ${v.overflowX}px`).join("; ") +
        ` (${shot.en}). Thresholds: 0 passes, 1-4px is a warning, over 4px forces sideways scrolling.`,
        measured.map((v) => `${v.width}px 寬溢出 ${v.overflowX}px`).join("；") +
        `（${shot.zh}）。門檻：0 合格、1–4px 提醒、>4px 客人要左右滑。`);
      checks.push(makeCheck(def, "rendered", worst > 4 ? "fail" : worst > 0 ? "warn" : "pass", evidence));
    }
  }

  // r-small-text: 390px viewport
  {
    const def = RENDERED_DEFS["r-small-text"];
    if (!mobile || !isNum(mobile.smallTextRatio)) checks.push(unknown("r-small-text", "smallTextRatio at 390px"));
    else {
      const pct = Math.round(mobile.smallTextRatio * 1000) / 10;
      const evidence = ev(
        `At ${mobile.width}px wide, ${pct}% of text elements are under 14px` +
        (isNum(mobile.bodyFontSize) ? `; body font size ${mobile.bodyFontSize}px` : "") +
        ` (${shot.en}). Thresholds: 5% or less passes, 5-15% is a lot, over 15% is too much tiny text.`,
        `${mobile.width}px 寬下，${pct}% 的文字元素小於 14px` +
        (isNum(mobile.bodyFontSize) ? `，body 字級 ${mobile.bodyFontSize}px` : "") +
        `（${shot.zh}）。門檻：≤5% 合格、5–15% 偏多、>15% 太多小字。`);
      const status = mobile.smallTextRatio > 0.15 ? "fail" : mobile.smallTextRatio > 0.05 ? "warn" : "pass";
      checks.push(makeCheck(def, "rendered", status, evidence));
    }
  }

  // r-line-height: long paragraphs with line-height < 1.4
  {
    const def = RENDERED_DEFS["r-line-height"];
    const measured = viewports.filter((v) => isNum(v.lineHeightBad));
    if (!measured.length) checks.push(unknown("r-line-height", "lineHeightBad"));
    else {
      const worst = Math.max(...measured.map((v) => v.lineHeightBad));
      const evidence = ev(
        measured.map((v) => `${v.width}px wide has ${v.lineHeightBad} long paragraphs with line-height under 1.4x`).join("; ") +
        ` (${shot.en}). Thresholds: 0 passes, 1-5 is tight, over 5 is cramped.`,
        measured.map((v) => `${v.width}px 寬有 ${v.lineHeightBad} 段長文行距 <1.4 倍`).join("；") +
        `（${shot.zh}）。門檻：0 段合格、1–5 段偏擠、>5 段太擠。`);
      checks.push(makeCheck(def, "rendered", worst > 5 ? "fail" : worst > 0 ? "warn" : "pass", evidence));
    }
  }

  // r-contrast: contrastBad already accounts for large-text 3:1 allowance
  {
    const def = RENDERED_DEFS["r-contrast"];
    const measured = viewports.filter((v) => isNum(v.contrastBad) || isNum(v.contrastWorst));
    if (!measured.length) checks.push(unknown("r-contrast", "contrastBad/contrastWorst"));
    else {
      const badMax = Math.max(0, ...measured.map((v) => (isNum(v.contrastBad) ? v.contrastBad : 0)));
      const worsts = measured.map((v) => v.contrastWorst).filter(isNum);
      const worst = worsts.length ? Math.min(...worsts) : null;
      const examples = measured.flatMap((v) => (Array.isArray(v.contrastExamples) ? v.contrastExamples : [])).slice(0, 3);
      const evidence = ev(
        `At most ${badMax} text elements with insufficient contrast` +
        (worst !== null ? `; worst ratio ${worst}:1` : "") +
        (examples.length ? ` (e.g. ${examples.join("; ")})` : "") +
        ` (${shot.en}). Thresholds: normal text 4.5:1, large text 3:1; a worst ratio under 3:1 is nearly unreadable.`,
        `對比不足的文字元素最多 ${badMax} 個` +
        (worst !== null ? `，最差比值 ${worst}:1` : "") +
        (examples.length ? `（例：${examples.join("；")}）` : "") +
        `（${shot.zh}）。門檻：一般文字 4.5:1、大字 3:1；最差 <3:1 幾乎看不清。`);
      let status;
      if (badMax === 0 && (worst === null || worst >= 3)) status = "pass";
      else if ((worst !== null && worst < 3) || badMax > 5) status = "fail";
      else status = "warn";
      checks.push(makeCheck(def, "rendered", status, evidence));
    }
  }

  // r-touch: interactive elements under 44x44 (list is capped upstream)
  {
    const def = RENDERED_DEFS["r-touch"];
    const measured = viewports.filter((v) => Array.isArray(v.touchSmall));
    if (!measured.length) checks.push(unknown("r-touch", "touchSmall"));
    else {
      const all = measured.flatMap((v) => v.touchSmall.map((t) => ({ ...t, vw: v.width })));
      if (!all.length) {
        checks.push(makeCheck(def, "rendered", "pass", ev(
          `No tappable elements under 44x44px in the measured viewports (${shot.en}).`,
          `量測的視窗裡沒有小於 44×44px 的可點元素（${shot.zh}）。`)));
      } else {
        const sized = all.filter((t) => isNum(t.w) && isNum(t.h));
        const smallest = sized.length
          ? sized.reduce((a, b) => (Math.min(b.w, b.h) < Math.min(a.w, a.h) ? b : a)) : null;
        const examples = all.slice(0, 5)
          .map((t) => `${t.selector || "(no selector)"} ${t.w}x${t.h}px`);
        const evidence = ev(
          `${all.length} tappable elements under 44x44px: ${examples.join("; ")}` +
          (all.length > 5 ? `; ...${all.length} in total (list may be capped)` : "") +
          (smallest ? `. Smallest side ${Math.min(smallest.w, smallest.h)}px` : "") +
          ` (${shot.en}). Thresholds: under 36px hard to tap, 36-43px small, 44px or more passes.`,
          `${all.length} 個可點元素小於 44×44px：${examples.join("；")}` +
          (all.length > 5 ? `；…共 ${all.length} 個（清單可能有上限）` : "") +
          (smallest ? `。最小邊 ${Math.min(smallest.w, smallest.h)}px` : "") +
          `（${shot.zh}）。門檻：<36px 很難點、36–43px 偏小、≥44px 合格。`);
        const status = smallest && Math.min(smallest.w, smallest.h) < 36 ? "fail" : "warn";
        checks.push(makeCheck(def, "rendered", status, evidence));
      }
    }
  }

  // r-first-screen: 390px viewport
  {
    const def = RENDERED_DEFS["r-first-screen"];
    const fs = mobile?.firstScreen;
    if (!mobile || !fs || typeof fs !== "object") checks.push(unknown("r-first-screen", "firstScreen at 390px"));
    else {
      const navPct = isNum(fs.navHeightRatio) ? Math.round(fs.navHeightRatio * 1000) / 10 : null;
      const seen = (v) => v === true ? "visible" : v === false ? "not visible" : "not measured";
      const seenZh = (v) => v === true ? "看得到" : v === false ? "看不到" : "未量測";
      const evidence = ev(
        `${mobile.width}px first screen: H1 ${seen(fs.h1Visible)}, action button ${seen(fs.ctaVisible)}` +
        (navPct !== null ? `, navigation takes ${navPct}% of screen height` : "") +
        ` (${shot.en}). Thresholds: headline and button both in the first screen, navigation under 25% of the screen.`,
        `${mobile.width}px 第一屏：H1 ${seenZh(fs.h1Visible)}、` +
        `行動按鈕 ${seenZh(fs.ctaVisible)}` +
        (navPct !== null ? `、導覽列佔畫面高 ${navPct}%` : "") +
        `（${shot.zh}）。門檻：標題和按鈕都要在第一屏，導覽列 >25% 太高。`);
      let status;
      if (fs.h1Visible === false) status = "fail";
      else if (fs.ctaVisible === false || (isNum(fs.navHeightRatio) && fs.navHeightRatio > 0.25)) status = "warn";
      else if (fs.h1Visible === true && fs.ctaVisible === true) status = "pass";
      else status = "unknown";
      checks.push(makeCheck(def, "rendered", status, evidence));
    }
  }

  // r-box-nesting: style only
  {
    const def = RENDERED_DEFS["r-box-nesting"];
    const measured = viewports.filter((v) => isNum(v.boxNestingMax));
    if (!measured.length) checks.push(unknown("r-box-nesting", "boxNestingMax"));
    else {
      const max = Math.max(...measured.map((v) => v.boxNestingMax));
      const evidence = ev(
        `Card-like containers (card/box/panel/container/wrapper) nest ${max} levels deep ` +
        `(${measured.map((v) => `${v.width}px: ${v.boxNestingMax} levels`).join(", ")}; ${shot.en}). Thresholds: 2 or fewer passes, 3 is a lot, 4 or more is too much (style item, not scored).`,
        `卡片型容器（card/box/panel/container/wrapper）巢狀最深 ${max} 層` +
        `（${measured.map((v) => `${v.width}px:${v.boxNestingMax}層`).join("、")}，${shot.zh}）。門檻：≤2 層合格、3 層偏多、≥4 層太多（風格項不計分）。`);
      checks.push(makeCheck(def, "rendered", max <= 2 ? "pass" : max === 3 ? "warn" : "fail", evidence));
    }
  }

  return checks;
}

// ------------------------------------------------------------------- score

// 0-100 over scored checks only: style-only taste items and
// unknown/info results never move the number. null = nothing to score.
export function designScore(checks) {
  if (!Array.isArray(checks)) return null;
  const factor = { pass: 1, warn: 0.5, fail: 0 };
  const scored = checks.filter((c) => c && !c.styleOnly && c.status in factor);
  if (!scored.length) return null;
  const avg = scored.reduce((s, c) => s + factor[c.status], 0) / scored.length;
  return Math.round(avg * 100);
}
