#!/usr/bin/env bun
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { LumiStore } from "@lumi-board/core";
import { AgentProviderSchema, LumiColumnSchema, TodoMicroStateSchema } from "@lumi-board/schema";

const store = new LumiStore();

const server = new McpServer({
  name: "lumi-board",
  version: "1.0.0",
});

server.tool(
  "lumi_board_overview",
  "List cards across Lumi Board's 4 columns (idea, todo, verify, done) and inspect board statistics.",
  {
    column: LumiColumnSchema.optional().describe("Optional filter by single column"),
    agent: AgentProviderSchema.optional().describe("Optional filter by assigned agent"),
    query: z.string().optional().describe("Full-text search query across title, spec, tags, and branch"),
  },
  async ({ column, agent, query }) => {
    store.rebuildIndexFromMarkdown();
    const cards = store.listCards({ column, agent, q: query });
    const stats = store.getStats();
    const summary = cards.map((c) => ({
      code: c.code ?? c.id,
      id: c.id,
      column: c.column,
      todoState: c.todoState,
      title: c.title,
      agent: c.assignee?.displayName,
      branch: c.workspace?.branch,
      herdrTerminal: c.workspace?.herdrTerminalId,
      evidenceCount: c.verification.evidence.length,
      edition: c.trophy?.editionNumber,
    }));
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ stats, cards: summary }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  "lumi_get_card",
  "Read full details, technical spec, checklist, and rejection feedback of a Lumi Board card by ID or code (e.g. LUMI-104).",
  {
    idOrCode: z.string().min(1),
  },
  async ({ idOrCode }) => {
    store.rebuildIndexFromMarkdown();
    const card = store.getCard(idOrCode);
    if (!card) {
      return {
        isError: true,
        content: [{ type: "text", text: `Card not found: ${idOrCode}` }],
      };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(card, null, 2) }],
    };
  },
);

server.tool(
  "lumi_capture_idea",
  "Capture a raw product idea or spark into Column 1 (想法 / idea).",
  {
    title: z.string().min(1).max(160),
    summary: z.string().optional(),
    sourceNote: z.string().optional().describe("e.g. 'via Codex', 'via AGY', 'via OpenClaw'"),
    tags: z.array(z.string()).optional(),
  },
  async ({ title, summary, sourceNote, tags }) => {
    const card = store.createIdea({
      title,
      summary,
      sourceNote: sourceNote ?? "via MCP Agent",
      tags,
    });
    return {
      content: [
        {
          type: "text",
          text: `Captured idea [${card.code}] "${card.title}" in Column 1 (想法).`,
        },
      ],
    };
  },
);

server.tool(
  "lumi_draft_spec",
  "Attach a technical specification and verification checklist to promote a card into Column 2 (TODO).",
  {
    idOrCode: z.string().min(1),
    specMarkdown: z.string().min(10).describe("Technical approach, scope, and E2E verification plan"),
    checklist: z.array(z.string()).optional(),
    todoState: TodoMicroStateSchema.optional(),
    agentProvider: AgentProviderSchema.optional(),
    agentDisplayName: z.string().optional(),
    branch: z.string().optional(),
    herdrTerminalId: z.string().optional(),
  },
  async ({
    idOrCode,
    specMarkdown,
    checklist,
    todoState,
    agentProvider,
    agentDisplayName,
    branch,
    herdrTerminalId,
  }) => {
    store.rebuildIndexFromMarkdown();
    const res = store.draftSpec(idOrCode, {
      specMarkdown,
      checklist,
      todoState: todoState ?? "ready",
      assignee: agentProvider
        ? {
            provider: agentProvider,
            displayName: agentDisplayName ?? agentProvider,
          }
        : undefined,
      workspace: {
        branch,
        herdrTerminalId,
      },
    });
    if (!res.ok) {
      return {
        isError: true,
        content: [{ type: "text", text: `[${res.code}] ${res.message}` }],
      };
    }
    return {
      content: [
        {
          type: "text",
          text: `Promoted [${res.card.code}] "${res.card.title}" to Column 2 (TODO · ${res.card.todoState}).`,
        },
      ],
    };
  },
);

server.tool(
  "lumi_report_progress",
  "Update live execution state (ready, building, blocked), branch, Herdr terminal ID, or checklist status for a TODO card.",
  {
    idOrCode: z.string().min(1),
    todoState: TodoMicroStateSchema.optional(),
    blockedReason: z.string().optional(),
    agentProvider: AgentProviderSchema.optional(),
    agentDisplayName: z.string().optional(),
    branch: z.string().optional(),
    herdrTerminalId: z.string().optional(),
  },
  async ({
    idOrCode,
    todoState,
    blockedReason,
    agentProvider,
    agentDisplayName,
    branch,
    herdrTerminalId,
  }) => {
    store.rebuildIndexFromMarkdown();
    const existing = store.getCard(idOrCode);
    if (!existing) {
      return {
        isError: true,
        content: [{ type: "text", text: `Card not found: ${idOrCode}` }],
      };
    }

    const updated = store.updateCard(idOrCode, {
      todoState: todoState ?? existing.todoState,
      blockedReason:
        todoState === "blocked"
          ? blockedReason ?? existing.blockedReason
          : undefined,
      assignee: agentProvider
        ? {
            provider: agentProvider,
            displayName: agentDisplayName ?? agentProvider,
          }
        : existing.assignee,
      workspace: {
        branch: branch ?? existing.workspace?.branch,
        herdrTerminalId: herdrTerminalId ?? existing.workspace?.herdrTerminalId,
      },
    });

    return {
      content: [
        {
          type: "text",
          text: `Updated [${updated?.code}] state=${updated?.todoState ?? "n/a"} branch=${updated?.workspace?.branch ?? "-"}`,
        },
      ],
    };
  },
);

server.tool(
  "lumi_submit_for_verification",
  "Submit a completed TODO card to Column 3 (待检验 / verify). REQUIRES at least one real local screenshot (.png/.webp/.jpg) or video (.mp4/.webm) path on disk!",
  {
    idOrCode: z.string().min(1),
    mediaFiles: z
      .array(
        z.object({
          filePath: z.string().min(1).describe("Absolute path to E2E screenshot or video"),
          caption: z.string().min(1).describe("What this visual proof demonstrates"),
          reproduceCommand: z.string().optional(),
        }),
      )
      .min(1),
    capturedBy: AgentProviderSchema.optional(),
  },
  async ({ idOrCode, mediaFiles, capturedBy }) => {
    store.rebuildIndexFromMarkdown();
    try {
      for (const mf of mediaFiles) {
        store.attachEvidenceFromFile(idOrCode, {
          filePath: mf.filePath,
          caption: mf.caption,
          reproduceCommand: mf.reproduceCommand,
          capturedBy: capturedBy ?? "other",
        });
      }
      const res = store.transitionColumn(idOrCode, "verify", "agent");
      if (!res.ok) {
        return {
          isError: true,
          content: [{ type: "text", text: `[${res.code}] ${res.message}` }],
        };
      }
      return {
        content: [
          {
            type: "text",
            text: `Submitted [${res.card.code}] "${res.card.title}" to Column 3 (待检验) with ${mediaFiles.length} visual proof file(s). Awaiting human review.`,
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Failed to attach E2E visual proof: ${err instanceof Error ? err.message : String(err)}`,
          },
        ],
      };
    }
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("[lumi-mcp] fatal:", err);
  process.exit(1);
});
