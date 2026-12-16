// AI-flavoured copy check: marks verifiable writing patterns only.
// It never judges who wrote the text and gives no "AI probability".
// Runs entirely in the browser; text is never sent anywhere.

const BUZZ_ZH = ["賦能", "助力", "打造", "全方位", "一站式", "無縫", "卓越", "領先",
  "深度解析", "全面提升", "智能化", "值得注意的是", "總而言之", "綜上所述",
  "在當今", "隨著科技的發展", "不容忽視", "至關重要", "完美結合", "極致體驗"];
const BUZZ_EN = ["leverage", "seamless", "comprehensive", "cutting-edge", "supercharge",
  "game-changer", "revolutionize", "elevate", "delve", "in today's fast-paced",
  "it's worth noting", "furthermore", "moreover", "ultimately", "robust solution"];
const SLOGAN_ZH = ["讓我們一起", "開啟新篇章", "引領未來", "改變世界", "重新定義"];
const SLOGAN_EN = ["unlock the future", "redefine", "next level", "take it to the next"];

const fix = {
  buzz: { zh: "空話，刪掉或換成具體事實：誰、做什麼、多少。",
          en: "Empty word. Delete it, or say the concrete fact: who, what, how much." },
  slogan: { zh: "口號句。改講使用者實際得到什麼。",
            en: "Slogan. Say what the reader actually gets instead." },
  pattern: { zh: "常見 AI 句式。拆成兩句短句，直接講事實。",
             en: "Stock sentence pattern. Split into short, direct sentences." },
  long: { zh: "句子太長。拆成兩三句，一句講一件事。",
          en: "Sentence too long. Split it; one idea per sentence." },
  repeat: { zh: "連續句子開頭一樣，像排比。換個說法或合併。",
            en: "Consecutive sentences start the same way. Vary or merge them." },
  adj: { zh: "形容詞堆太多。留一個最準的，其他刪掉。",
         en: "Too many adjectives stacked. Keep the most accurate one." },
};

export function analyzeCopy(text) {
  const src = String(text || "");
  const marks = [];
  const add = (type, match, index) => marks.push({ type, match, index, suggestion: fix[type] });

  for (const w of [...BUZZ_ZH, ...BUZZ_EN]) {
    let i = src.toLowerCase().indexOf(w.toLowerCase());
    while (i !== -1) { add("buzz", src.slice(i, i + w.length), i); i = src.toLowerCase().indexOf(w.toLowerCase(), i + w.length); }
  }
  for (const w of [...SLOGAN_ZH, ...SLOGAN_EN]) {
    let i = src.toLowerCase().indexOf(w.toLowerCase());
    while (i !== -1) { add("slogan", src.slice(i, i + w.length), i); i = src.toLowerCase().indexOf(w.toLowerCase(), i + w.length); }
  }
  for (const m of src.matchAll(/不僅[^。！？\n]{0,40}更/g)) add("pattern", m[0], m.index);
  for (const m of src.matchAll(/not only[^.!?\n]{0,60}but also/gi)) add("pattern", m[0], m.index);

  const sentences = src.split(/(?<=[。！？.!?\n])/).map((s) => s.trim()).filter(Boolean);
  let offset = 0;
  const starts = [];
  for (const s of sentences) {
    const at = src.indexOf(s, offset); offset = at + s.length;
    const zhChars = (s.match(/[\u4e00-\u9fff]/g) || []).length;
    const enWords = (s.match(/[A-Za-z]+/g) || []).length;
    if (zhChars > 60 || enWords > 28) add("long", s.slice(0, 40) + "…", at);
    if ((s.match(/的/g) || []).length >= 4) add("adj", s.slice(0, 40) + "…", at);
    starts.push({ head: s.slice(0, 4), s, at });
  }
  for (let i = 2; i < starts.length; i++) {
    if (starts[i].head && starts[i].head === starts[i - 1].head && starts[i].head === starts[i - 2].head) {
      add("repeat", starts[i].s.slice(0, 40) + "…", starts[i].at);
    }
  }

  marks.sort((a, b) => a.index - b.index);
  const chars = Math.max(src.replace(/\s/g, "").length, 1);
  const density = marks.length / (chars / 100); // marks per 100 chars
  const level = marks.length === 0 ? "clean" : density < 1 ? "light" : density < 2.5 ? "medium" : "heavy";
  return { marks, count: marks.length, level, chars };
}
