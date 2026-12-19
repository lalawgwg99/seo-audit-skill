// layout-map.js — schematic page map with issue pins.
// The web version cannot truly render/screenshot every audited page
// (free-tier rendering budget), so instead of faking a screenshot we
// draw an honest schematic: the landmark regions actually present in
// the HTML, with pins where issues live. Labelled as a schematic,
// never as a screenshot. The CLI (design-deep) takes real screenshots
// locally and can pin the same issue list onto them.

const REGIONS = [
  ["header", /<header\b/i], ["nav", /<nav\b/i], ["main", /<main\b/i],
  ["form", /<form\b/i], ["footer", /<footer\b/i],
];

// Which region an issue belongs to (for pin placement).
const ISSUE_REGION = {
  "h1": "main", "heading-order": "main", "content-length": "main",
  "img-alt": "main", "img-dimensions": "main", "internal-links": "nav",
  "link-text": "nav", "landmarks": "page", "viewport": "page",
  "lead-form": "form", "lead-contact": "footer", "lead-analytics": "page",
  "og-image": "page", "favicon": "page", "title": "page",
  "meta-description": "page",
};

export function buildLayoutMap(html, checks = []) {
  const regions = REGIONS.map(([id, re]) => ({
    id, present: re.test(html),
    count: (html.match(new RegExp(re.source, "gi")) || []).length,
  }));
  const pins = checks
    .filter((c) => c.status === "fail" || c.status === "warn")
    .map((c) => ({
      id: c.id, status: c.status, title: c.title,
      region: ISSUE_REGION[c.id] || "main",
    }));
  return {
    schematic: true,
    regions,
    pins,
    note: {
      en: "Schematic map of the page structure found in the HTML — not a screenshot. Pins show roughly where each issue lives. For real screenshots, run the local CLI design-deep.",
      zh: "這是依 HTML 結構畫的示意圖，不是截圖。圖釘標出問題大概在哪個區塊。想要真截圖，用本機 CLI 的 design-deep。",
    },
  };
}
