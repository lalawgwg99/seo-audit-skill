// badge.js — embeddable SVG health badge. Static by design: the score
// and audit date are baked in and labelled, never pretending to be
// live. The embed code links back to the full report.

const esc = (s) => String(s ?? "").replace(/[<>&"]/g,
  (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));

export function badgeColor(score) {
  return score >= 90 ? "#2ea44f" : score >= 75 ? "#7ab648"
    : score >= 60 ? "#d9a514" : score >= 40 ? "#e07b24" : "#c0392b";
}

export function badgeSvg({ label = "網站健檢", score, date }) {
  const right = `${score} / 100${date ? ` · ${date}` : ""}`;
  const lw = 16 + [...label].length * 13;
  const rw = 16 + right.length * 7.2;
  const w = Math.round(lw + rw);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="24" role="img" aria-label="${esc(label)} ${esc(right)}">
<title>${esc(label)} ${esc(right)}</title>
<rect width="${Math.round(lw)}" height="24" fill="#333"/>
<rect x="${Math.round(lw)}" width="${Math.round(rw)}" height="24" fill="${badgeColor(score)}"/>
<text x="${Math.round(lw / 2)}" y="16" fill="#fff" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${esc(label)}</text>
<text x="${Math.round(lw + rw / 2)}" y="16" fill="#fff" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${esc(right)}</text>
</svg>`;
}

export function badgeEmbed({ score, date, reportUrl, label = "網站健檢" }) {
  const svg = badgeSvg({ label, score, date });
  const dataUri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  return {
    svg,
    html: `<a href="${reportUrl}"><img src="${dataUri}" alt="${label} ${score}/100（${date} 檢測）"></a>`,
    markdown: `[![${label} ${score}/100](${dataUri})](${reportUrl})`,
    note: {
      en: `Static badge: score from the ${date} audit, baked into the image. Re-generate after re-auditing; it does not update itself.`,
      zh: `靜態徽章：分數是 ${date} 檢測的結果，寫死在圖裡。重測後請重新產生，不會自己更新。`,
    },
  };
}
