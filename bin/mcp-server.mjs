#!/usr/bin/env node
// mcp-server.mjs — zero-dependency MCP server (stdio, JSON-RPC 2.0)
// so other AI tools can call the health checks. Tools: audit_url,
// crawl_site, audit_repo, email_health. No keys required; an optional
// GITHUB_TOKEN env raises the GitHub API limit for audit_repo.
//
// Client config example (Claude Desktop / Cursor / etc.):
// {
//   "mcpServers": {
//     "seo-audit": {
//       "command": "node",
//       "args": ["/path/to/seo-audit-skill/bin/mcp-server.mjs"]
//     }
//   }
// }

import { createInterface } from "node:readline";
import { auditUrl } from "../src/fetch-audit.js";
import { crawlSite } from "../src/crawl.js";
import { auditRepo } from "../src/repo-audit.js";
import { checkEmailHealth } from "../src/email-health.js";

const TOOLS = [
  { name: "audit_url",
    description: "Audit one public web page: SEO/design/security scores, evidence, P0/P1/P2 fix plan with job ids and plain-language consequences.",
    inputSchema: { type: "object", required: ["url"],
      properties: { url: { type: "string", description: "Public page URL" } } } },
  { name: "crawl_site",
    description: "Sample-crawl a site (sitemap/BFS, robots honoured): average score, template groups, whole-site findings, merged fix plan.",
    inputSchema: { type: "object", required: ["url"],
      properties: { url: { type: "string" },
        maxPages: { type: "number", description: "Page cap, default 20, max 100" } } } },
  { name: "audit_repo",
    description: "GitHub repository health: README, license, CI/tests, promotion signals, suspected secret filenames (names only).",
    inputSchema: { type: "object", required: ["repo"],
      properties: { repo: { type: "string", description: "owner/repo or github.com URL" },
        deep: { type: "boolean", description: "Full file tree + README link spot-check" } } } },
  { name: "email_health",
    description: "Domain email authentication: SPF/DKIM (common selectors)/DMARC/MX with score and example records.",
    inputSchema: { type: "object", required: ["domain"],
      properties: { domain: { type: "string" } } } },
];

async function callTool(name, args = {}) {
  switch (name) {
    case "audit_url": return auditUrl(args.url);
    case "crawl_site":
      return crawlSite(args.url, { maxPages: Math.min(100, args.maxPages || 20) });
    case "audit_repo":
      return auditRepo(args.repo, { deep: !!args.deep,
        token: process.env.GITHUB_TOKEN || null });
    case "email_health": return checkEmailHealth(args.domain);
    default: throw new Error(`Unknown tool: ${name}`);
  }
}

const send = (msg) => process.stdout.write(JSON.stringify(msg) + "\n");
const rl = createInterface({ input: process.stdin });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try { req = JSON.parse(line); } catch { return; }
  const { id, method, params } = req;
  if (id === undefined || id === null) return; // notification
  try {
    if (method === "initialize") {
      send({ jsonrpc: "2.0", id, result: {
        protocolVersion: params?.protocolVersion || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "seo-audit-skill", version: "1.15.1" },
      } });
    } else if (method === "tools/list") {
      send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    } else if (method === "tools/call") {
      const result = await callTool(params.name, params.arguments || {});
      send({ jsonrpc: "2.0", id, result: {
        content: [{ type: "text", text: JSON.stringify(result) }],
      } });
    } else if (method === "ping") {
      send({ jsonrpc: "2.0", id, result: {} });
    } else {
      send({ jsonrpc: "2.0", id,
        error: { code: -32601, message: `Method not found: ${method}` } });
    }
  } catch (err) {
    send({ jsonrpc: "2.0", id, result: {
      isError: true,
      content: [{ type: "text",
        text: `${err?.code ? `[${err.code}] ` : ""}${err?.message || err}` }],
    } });
  }
});
