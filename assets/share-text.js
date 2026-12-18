// Share text for the unlock share. Pure function so it can be unit
// tested without a browser. With a finished report the text carries
// the three scores and links to that report; without one it falls
// back to the plain invitation and the home page.
export function buildShareData(report, lang, fallbackText) {
  const seo = report?.score;
  const design = report?.design?.score;
  const security = report?.security?.score;
  const finalUrl = report?.finalUrl;
  const hasScores = [seo, design, security].every((n) => Number.isFinite(n));
  if (!hasScores || !finalUrl) {
    return { title: "Site Health Check", text: fallbackText, url: "https://seo-audit-skill.pages.dev/" };
  }
  const text = lang === "zh"
    ? `我的網站 SEO ${seo}、設計 ${design}、安全 ${security}，你的幾分？`
    : `My site scored SEO ${seo}, design ${design}, security ${security}. What does yours score?`;
  return {
    title: "Site Health Check",
    text,
    url: `https://seo-audit-skill.pages.dev/?url=${encodeURIComponent(finalUrl)}`,
  };
}
