/* AuditGo embed widget — paste on any site, visitors check their own URL.
 *
 * Usage:
 *   <div data-auditgo-embed data-lang="zh" data-ref="your-name"></div>
 *   <script async src="https://audit.taicalc.com/assets/embed.js"></script>
 *
 * data-lang: "zh" (Traditional Chinese) or "en". Default: page language.
 * data-ref:  optional partner name, carried as utm_source so referrals
 *            can be told apart. Letters, digits, dot, dash, underscore.
 *
 * The widget only opens the free checker in a new tab with the typed URL.
 * Nothing is sent anywhere until the visitor presses the button, and the
 * checker does not store the URL. No cookies, no tracking script.
 */
(function () {
  "use strict";
  var script = document.currentScript;
  var COPY = {
    zh: {
      title: "網站搜不到？免費查卡在哪",
      body: "貼上網址，看 SEO、設計與安全哪裡先修，每件附證據，免註冊。",
      placeholder: "example.com",
      button: "立即健檢",
      label: "網站網址",
      credit: "由 AuditGo 網站健檢提供",
    },
    en: {
      title: "Not showing on Google? Check why, free",
      body: "Paste a URL. See what to fix first across SEO, design and security, with evidence. No sign-up.",
      placeholder: "example.com",
      button: "Check now",
      label: "Website URL",
      credit: "Powered by AuditGo",
    },
  };

  function sanitizeRef(value) {
    return String(value || "").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 40);
  }

  function checkerUrl(lang, ref, target) {
    var base = lang === "zh"
      ? "https://audit.taicalc.com/zh/"
      : "https://audit.taicalc.com/";
    var params = new URLSearchParams();
    if (target) params.set("url", target);
    params.set("utm_source", ref || "embed");
    params.set("utm_medium", "embed");
    params.set("utm_campaign", "auditgo-embed");
    return base + "?" + params.toString();
  }

  function build(mount) {
    if (mount.getAttribute("data-auditgo-ready")) return;
    mount.setAttribute("data-auditgo-ready", "1");
    var langAttr = mount.getAttribute("data-lang") ||
      (script && script.getAttribute("data-lang")) || "";
    var lang = langAttr === "zh" || langAttr === "en"
      ? langAttr
      : (/^zh/i.test(document.documentElement.lang || "") ? "zh" : "en");
    var ref = sanitizeRef(mount.getAttribute("data-ref") ||
      (script && script.getAttribute("data-ref")) || "");
    var t = COPY[lang];

    var box = document.createElement("div");
    box.setAttribute("style",
      "font-family:system-ui,-apple-system,'PingFang TC','Microsoft JhengHei',sans-serif;" +
      "border:1px solid #d8d5cc;border-radius:8px;padding:16px;max-width:520px;" +
      "background:#f6f5f0;color:#141413;box-sizing:border-box");

    var title = document.createElement("p");
    title.textContent = t.title;
    title.setAttribute("style", "margin:0 0 6px;font-size:18px;font-weight:700;line-height:1.35");

    var body = document.createElement("p");
    body.textContent = t.body;
    body.setAttribute("style", "margin:0 0 12px;font-size:14px;line-height:1.55");

    var form = document.createElement("form");
    form.setAttribute("style", "display:flex;gap:8px;flex-wrap:wrap;margin:0");

    var input = document.createElement("input");
    input.type = "text";
    input.inputMode = "url";
    input.required = true;
    input.placeholder = t.placeholder;
    input.setAttribute("aria-label", t.label);
    input.setAttribute("style",
      "flex:1 1 200px;min-width:0;min-height:44px;padding:0 12px;font-size:16px;" +
      "border:1px solid #b9b5a8;border-radius:6px;background:#fff;color:#141413;box-sizing:border-box");

    var button = document.createElement("button");
    button.type = "submit";
    button.textContent = t.button;
    button.setAttribute("style",
      "min-height:44px;padding:0 18px;font-size:15px;font-weight:700;cursor:pointer;" +
      "border:0;border-radius:6px;background:#146c6e;color:#fff");

    form.appendChild(input);
    form.appendChild(button);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var target = input.value.trim();
      if (!target) return;
      window.open(checkerUrl(lang, ref, target), "_blank", "noopener");
    });

    var credit = document.createElement("p");
    credit.setAttribute("style", "margin:10px 0 0;font-size:12px;color:#5c594f");
    var link = document.createElement("a");
    link.href = checkerUrl(lang, ref, "");
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = t.credit;
    link.setAttribute("style", "color:#146c6e");
    credit.appendChild(link);

    box.appendChild(title);
    box.appendChild(body);
    box.appendChild(form);
    box.appendChild(credit);
    mount.appendChild(box);
  }

  function init() {
    var mounts = document.querySelectorAll("[data-auditgo-embed]");
    for (var i = 0; i < mounts.length; i++) build(mounts[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
