// Old pages.dev address permanently redirects to the custom domain
// (v1.19.0). _redirects domain rules do not fire on Pages, so the
// host check lives here. API paths redirect too — clients should
// move to audit.taicalc.com.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname === "seo-audit-skill.pages.dev") {
    url.hostname = "audit.taicalc.com";
    return Response.redirect(url.toString(), 301);
  }
  return context.next();
}
