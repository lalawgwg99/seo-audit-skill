import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../assets/style.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../assets/app.js", import.meta.url), "utf8");

test("motion: five animated spots exist", () => {
  // 1. score count-up + pie slices grow in order
  assert.match(app, /function animateCount/);
  assert.match(app, /pie-seg-anim/);
  assert.match(css, /@keyframes pie-grow/);
  assert.match(css, /animation-delay:calc\(var\(--i\)/);
  // 2. checking scan bar + spinning active step, hidden with the steps
  assert.match(css, /@keyframes scan-slide/);
  assert.match(css, /\.progress-steps::after/);
  assert.match(css, /\.progress-steps\[hidden\]\{display:none\}/);
  // 3. fix-plan tier expand/collapse + check pop
  assert.match(app, /tier-toggle/);
  assert.match(css, /\.tier-group\.is-collapsed \.tier-body/);
  assert.match(css, /@keyframes pop-in/);
  // 4. PK bars grow, winner highlighted
  assert.match(app, /pk-fill-win/);
  assert.match(css, /\.pk-fill\{[^}]*animation:bar-grow/);
  // 5. category switch fade
  assert.match(app, /panel-enter/);
  assert.match(css, /@keyframes fade-slide/);
});

test("motion: reduced-motion gets the static version", () => {
  const block = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(block, /animation:none !important/);
  assert.match(block, /transition:none !important/);
  assert.match(block, /\.progress-steps::after\{display:none\}/);
  // JS: final number immediately, no count-up, no smooth scroll
  assert.match(app, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/);
  assert.match(app, /typeof value !== "number" \|\| reducedMotion\(\)/);
  assert.match(app, /reducedMotion\(\) \? "auto" : "smooth"/);
  assert.doesNotMatch(app, /behavior: "smooth"/);
});

test("motion: no animation library, transform/opacity based", () => {
  assert.doesNotMatch(app, /gsap|anime\.js|framer|motion\.dev/i);
  const motionCss = css.slice(css.indexOf("/* Motion (2026-12-17)"));
  // width/height/top/left are never animated (tier grid rows + pie
  // dasharray are the two named exceptions)
  assert.doesNotMatch(motionCss, /transition:[^;}]*\b(width|height|top|left|margin|padding)\b/);
});
