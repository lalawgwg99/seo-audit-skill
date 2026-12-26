// work-order.js — fix-list ("施工單") formats per AI tool.
// Same jobs, same evidence; only the envelope changes, because the
// tools work differently: Claude Code edits a repo and runs tests,
// ChatGPT (chat) usually cannot touch your repo and must hand back
// complete files/diffs, Cursor applies edits inside the editor.
// Every format ends with a tick-off checklist + retest instruction.
// Pure functions: unit-tested, no DOM.

export const AI_TOOLS = ["claude", "chatgpt", "cursor"];
export const AI_TOOL_LABEL = { claude: "Claude", chatgpt: "ChatGPT", cursor: "Cursor" };

const jobLine = (c, ev) =>
  `${c.jobId || ""} [${c.tier}] ${c.title.en} — evidence: ${ev(c)}. Fix: ${c.fix.en} Verify: ${c.verify?.en || "Re-run the audit; this check should pass."} (est. ${c.effortHours ?? 1}h)`;

function checklist(items) {
  return [
    "Checklist (tick each job only after its Verify step passes):",
    ...items.map((c) => `- [ ] ${c.jobId || ""} ${c.title.en} — verify: ${c.verify?.en || "re-run the audit"}`),
  ].join("\n");
}

// items: plan items with jobId/tier/title/fix/verify/effortHours.
// ev(c): evidence text in English (caller supplies, keeps this pure).
// opts: { tool, siteUrl, scope, retestTail, growth }
export function buildWorkOrder(items, ev, opts = {}) {
  const tool = AI_TOOLS.includes(opts.tool) ? opts.tool : "claude";
  const site = opts.siteUrl || "";
  const scope = opts.scope || `on ${site}`;
  const jobs = items.map((c) => jobLine(c, ev)).join("\n");
  const tail = [checklist(items), opts.retestTail || ""].filter(Boolean).join("\n\n");
  const growth = opts.growth
    ? `\n\nManual growth tasks (human work, not code fixes — do not auto-implement; flag for the site owner): ${opts.growth.note.en}\n` +
      opts.growth.items.map((it, i) => `G${i + 1}. [manual] ${it.title.en} — ${it.body.en}`).join("\n")
    : "";

  if (tool === "chatgpt") {
    return [
      `You are fixing a website: ${site}. You cannot access my repo, so for each job below return the complete changed file(s) or an exact diff I can apply, labelled by job id. Do not invent file contents you have not seen — if you need a file, ask me to paste it first. Do not change visible copy meaning. Work in P0 -> P1 -> P2 order, one job at a time, and wait for my "next" before continuing.`,
      "",
      jobs,
      "",
      tail,
    ].join("\n") + growth;
  }
  if (tool === "cursor") {
    return [
      `In this Cursor workspace, fix the jobs below ${scope}. First @-mention/read the files each job touches, then apply the edits directly in the editor. Keep changes minimal and scoped to the job, do not change visible copy meaning, and run the project's existing checks after each job. Report back by job id with the files you changed.`,
      "",
      jobs,
      "",
      tail,
    ].join("\n") + growth;
  }
  // Claude (Claude Code / Claude with repo access)
  return [
    `<task>Fix the jobs below ${scope}, in P0 -> P1 -> P2 order.</task>`,
    `<rules>Read the relevant files before editing. Show the diff for each job. Do not change visible copy meaning. Run the existing test suite after each job; if a job cannot be fixed as written, say why instead of guessing. Report back by job id.</rules>`,
    `<jobs>\n${jobs}\n</jobs>`,
    "",
    tail,
  ].join("\n") + growth;
}

// One job, same envelope rules — for the per-job copy button.
export function buildJobOrder(item, ev, opts = {}) {
  return buildWorkOrder([item], ev, opts);
}
