// render-metrics.js — in-page measurement script for the deep-render CLI.
// METRICS_SCRIPT is evaluated inside a real headless Chrome at 390px and
// 1440px. It only reads layout (getComputedStyle / getBoundingClientRect);
// it never clicks, submits, or stores anything. Keep it dependency-free
// and self-contained: it is stringified into Runtime.evaluate.

export const VIEWPORTS = [
  { width: 390, height: 844, label: "mobile-390" },
  { width: 1440, height: 900, label: "desktop-1440" },
];

export const METRICS_SCRIPT = `(() => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.display !== "none" && s.visibility !== "hidden";
  };
  const selectorOf = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += "#" + el.id;
    else if (el.className && typeof el.className === "string") {
      const c = el.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2).join(".");
      if (c) s += "." + c;
    }
    return s.slice(0, 60);
  };
  const parseRgb = (v) => {
    const m = String(v).match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  };
  const lum = ({ r, g, b }) => {
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const bgOf = (el) => {
    let node = el;
    while (node && node !== document.documentElement) {
      const c = parseRgb(getComputedStyle(node).backgroundColor);
      if (c && c.a > 0.9) return c;
      node = node.parentElement;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };

  // Text-bearing elements (direct text node, visible, capped for speed)
  const textEls = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
  let node;
  while ((node = walker.nextNode()) && textEls.length < 600) {
    if (/^(SCRIPT|STYLE|NOSCRIPT|SVG|PATH)$/.test(node.tagName)) continue;
    const own = [...node.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length >= 2);
    if (own && visible(node)) textEls.push(node);
  }
  let smallText = 0, lineHeightBad = 0, contrastBad = 0, contrastWorst = null;
  const smallExamples = [], contrastExamples = [];
  for (const el of textEls) {
    const s = getComputedStyle(el);
    let fs = parseFloat(s.fontSize);
    // SVG text: computed px are viewBox units, not rendered px — scale
    // by the rendered/viewBox ratio before judging size (strict
    // self-audit 2026-12-17: pie labels read 11px, render ~16px).
    const svg = el.ownerSVGElement;
    if (fs && svg && svg.viewBox?.baseVal?.width) {
      fs = fs * (svg.getBoundingClientRect().width / svg.viewBox.baseVal.width);
    }
    if (fs && fs < 14) { smallText++; if (smallExamples.length < 3) smallExamples.push(selectorOf(el) + " " + Math.round(fs) + "px"); }
    const lh = parseFloat(s.lineHeight);
    // Headings legitimately run tighter than body copy; the check is
    // about long paragraphs, so H1-H3 do not count.
    if (fs && lh && lh / fs < 1.4 && el.textContent.trim().length > 40
      && !/^H[1-3]$/.test(el.tagName)) lineHeightBad++;
    const fg = parseRgb(s.color);
    if (fg && fg.a > 0.9) {
      const l1 = lum(fg), l2 = lum(bgOf(el));
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      const large = fs >= 24 || (fs >= 18.66 && parseInt(s.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) {
        contrastBad++;
        if (contrastWorst === null || ratio < contrastWorst) contrastWorst = Math.round(ratio * 100) / 100;
        if (contrastExamples.length < 3) contrastExamples.push(selectorOf(el) + " " + (Math.round(ratio * 100) / 100) + ":1");
      }
    }
  }

  // Touch targets: interactive elements smaller than 44x44
  const interactive = [...document.querySelectorAll("a[href], button, input, select, textarea, [role=button]")]
    .filter(visible).slice(0, 300);
  const touchSmall = interactive
    .map((el) => { const r = el.getBoundingClientRect(); return { selector: selectorOf(el), w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter((t) => t.w < 44 || t.h < 44)
    .sort((a, b) => (a.w * a.h) - (b.w * b.h))
    .slice(0, 8);

  // Box-in-box nesting: card-like containers nested inside each other
  const cardLike = (el) => typeof el.className === "string" &&
    /(^|[-_ ])(card|box|panel|container|wrapper)([-_ ]|$)/i.test(el.className);
  let boxNestingMax = 0;
  for (const el of document.querySelectorAll("div, section, article, li")) {
    if (!cardLike(el)) continue;
    let depth = 1, p = el.parentElement;
    while (p) { if (cardLike(p)) depth++; p = p.parentElement; }
    if (depth > boxNestingMax) boxNestingMax = depth;
  }

  // First screen: h1 / CTA visible without scrolling, nav height share
  const inFirst = (el) => { const r = el.getBoundingClientRect(); return r.top < vh && r.bottom > 0; };
  const h1 = [...document.querySelectorAll("h1")].find((el) => visible(el) && el.textContent.trim());
  const ctaRe = /開始|計算|試算|查詢|檢測|免費|立即|start|try|calculate|check|audit|run|scan|analy[sz]e|get started|sign up/i;
  const cta = interactive.find((el) => inFirst(el) &&
    (ctaRe.test(el.textContent || "") || /cta|btn-primary|primary/i.test(String(el.className))));
  const nav = document.querySelector("header, nav");
  const navH = nav && visible(nav) ? nav.getBoundingClientRect().height : 0;

  return {
    width: vw, height: vh,
    overflowX: Math.max(0, document.documentElement.scrollWidth - vw),
    bodyFontSize: parseFloat(getComputedStyle(document.body).fontSize) || null,
    textElements: textEls.length,
    smallTextRatio: textEls.length ? Math.round((smallText / textEls.length) * 1000) / 1000 : 0,
    smallTextExamples: smallExamples,
    lineHeightBad,
    contrastBad, contrastWorst, contrastExamples,
    interactiveCount: interactive.length,
    touchSmall,
    boxNestingMax,
    firstScreen: {
      h1Visible: Boolean(h1 && inFirst(h1)),
      h1Text: h1 ? h1.textContent.trim().slice(0, 80) : "",
      ctaVisible: Boolean(cta),
      ctaText: cta ? (cta.textContent || "").trim().slice(0, 40) : "",
      navHeightRatio: Math.round((navH / vh) * 1000) / 1000,
    },
  };
})()`;
