// share-preview.js — what a link looks like when shared on LINE /
// Facebook / X, parsed from the page's own meta tags. Plain-language
// consequences for missing image, small image, overlong title.

function meta(html, key) {
  for (const m of String(html || "").matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    const prop = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1];
    if (prop?.toLowerCase() === key) {
      return tag.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i)?.slice(1).find(Boolean) || null;
    }
  }
  return null;
}

export function parseSharePreview(html, pageUrl) {
  const h = String(html || "");
  const titleTag = (h.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "")
    .replace(/<[^>]+>/g, "").trim();
  const abs = (u) => { try { return u ? new URL(u, pageUrl).toString() : null; } catch { return null; } };
  const preview = {
    url: pageUrl,
    host: (() => { try { return new URL(pageUrl).hostname; } catch { return ""; } })(),
    title: meta(h, "og:title") || meta(h, "twitter:title") || titleTag || null,
    description: meta(h, "og:description") || meta(h, "description")
      || meta(h, "twitter:description") || null,
    image: abs(meta(h, "og:image") || meta(h, "twitter:image")),
    imageWidth: Number(meta(h, "og:image:width")) || null,
    imageHeight: Number(meta(h, "og:image:height")) || null,
    cardType: meta(h, "twitter:card") || null,
    siteName: meta(h, "og:site_name") || null,
  };
  const issues = [];
  const I = (id, title, consequence, fix) => issues.push({ id, title, consequence, fix });
  if (!preview.image) {
    I("share-no-image",
      { en: "No share image (og:image)", zh: "沒有分享圖（og:image）" },
      { en: "The shared card is text-only; in a busy LINE/Facebook feed it is nearly invisible.",
        zh: "分享卡只有文字，在 LINE／Facebook 動態牆上幾乎看不見。" },
      { en: "Add og:image with a 1200×630 image.", zh: "加 og:image，用 1200×630 的圖。" });
  } else if (preview.imageWidth && preview.imageWidth < 600) {
    I("share-small-image",
      { en: "Share image is small", zh: "分享圖太小" },
      { en: `Declared ${preview.imageWidth}px wide; platforms upscale it and it looks blurry, or shrink the card.`,
        zh: `宣告寬度 ${preview.imageWidth}px；平台會放大變糊，或把卡片縮小。` },
      { en: "Use 1200×630 (1.91:1) for the share image.", zh: "分享圖用 1200×630（1.91:1）。" });
  } else if (!preview.imageWidth) {
    I("share-image-size-unknown",
      { en: "Share image size not declared", zh: "分享圖沒宣告尺寸" },
      { en: "Without og:image:width/height, some platforms crop unpredictably on first share.",
        zh: "沒有 og:image:width/height，有些平台第一次分享會亂裁。" },
      { en: "Declare og:image:width=1200 and og:image:height=630.", zh: "宣告 og:image:width=1200、og:image:height=630。" });
  }
  if (!preview.title) {
    I("share-no-title",
      { en: "No title", zh: "沒有標題" },
      { en: "The card falls back to the raw URL — nobody clicks that.",
        zh: "卡片只剩原始網址，沒人會點。" },
      { en: "Add og:title (and a normal <title>).", zh: "加 og:title（和一般的 <title>）。" });
  } else if (preview.title.length > 60) {
    I("share-long-title",
      { en: "Title may be truncated", zh: "標題可能被截斷" },
      { en: `${preview.title.length} characters; LINE/Facebook cards cut around 40–60, hiding the point.`,
        zh: `${preview.title.length} 字；LINE／Facebook 卡片約 40–60 字就截斷，重點被切掉。` },
      { en: "Put the point in the first 30 characters.", zh: "把重點放在前 30 字。" });
  }
  if (!preview.description) {
    I("share-no-description",
      { en: "No description", zh: "沒有描述" },
      { en: "Platforms invent the snippet from page text — often navigation junk.",
        zh: "平台會自己抓內文湊描述，常常抓到導覽列垃圾文字。" },
      { en: "Add og:description in one plain sentence.", zh: "加一句白話的 og:description。" });
  }
  return {
    kind: "share-preview", preview, issues,
    platforms: [
      { id: "line", label: "LINE", ratio: "1.91:1",
        note: { en: "Large image on top, title + description below.", zh: "大圖在上，標題＋描述在下。" } },
      { id: "facebook", label: "Facebook", ratio: "1.91:1",
        note: { en: "1200×630 recommended; title truncates around 2 lines.", zh: "建議 1200×630；標題約兩行截斷。" } },
      { id: "x", label: "X", ratio: preview.cardType === "summary" ? "1:1" : "1.91:1",
        note: { en: preview.cardType === "summary_large_image"
            ? "summary_large_image: big card." : "Set twitter:card=summary_large_image for the big card.",
          zh: preview.cardType === "summary_large_image"
            ? "summary_large_image：大卡片。" : "設 twitter:card=summary_large_image 才有大卡片。" } },
    ],
  };
}
