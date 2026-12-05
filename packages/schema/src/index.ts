import { z } from "zod";

/**
 * Lumi Board's core 4 vertical columns + background Icebox archive.
 * 1. idea   (想法): Raw sparks & unrefined inspirations
 * 2. todo   (TODO): Approved technical spec + active agent execution
 * 3. verify (待检验): Completed work awaiting human E2E visual verification
 * 4. done   (已完成): Verified Hall of Fame trophy wall
 */
export const LumiColumnSchema = z.enum([
  "idea",
  "todo",
  "verify",
  "done",
  "icebox",
]);
export type LumiColumn = z.infer<typeof LumiColumnSchema>;

/**
 * Micro-states within Column 2 (TODO) so static specs and live agent runs
 * never get confused, matching Herdr's OSC 7501 status semantics.
 */
export const TodoMicroStateSchema = z.enum([
  "ready", // Spec approved, waiting to be claimed
  "building", // Actively being implemented by an agent or human
  "blocked", // Needs human clarification, permission, or unblock
]);
export type TodoMicroState = z.infer<typeof TodoMicroStateSchema>;

export const AgentProviderSchema = z.enum([
  "codex",
  "claude",
  "agy",
  "openclaw",
  "cursor",
  "multica",
  "other",
  "human",
]);
export type AgentProvider = z.infer<typeof AgentProviderSchema>;

/**
 * Visual / E2E Proof-of-Work artifact required before entering Column 3 (待检验).
 */
export const VerificationEvidenceSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["image", "video", "trace", "live_preview"]),
  /** Path relative to `.lumi/media/` or verifiable URL */
  uri: z.string().min(1),
  thumbnailUri: z.string().optional(),
  caption: z.string().min(1),
  reproduceCommand: z.string().optional(),
  capturedBy: AgentProviderSchema.optional(),
  capturedAt: z.string().datetime(),
});
export type VerificationEvidence = z.infer<typeof VerificationEvidenceSchema>;

export const VerificationGateSchema = z.object({
  checklist: z
    .array(
      z.object({
        label: z.string().min(1),
        passed: z.boolean().default(false),
      }),
    )
    .default([]),
  evidence: z.array(VerificationEvidenceSchema).default([]),
  rejectionFeedback: z
    .object({
      reason: z.string().min(1),
      annotatedFrameUri: z.string().optional(),
      videoTimestampSec: z.number().nonnegative().optional(),
      rejectedAt: z.string().datetime(),
    })
    .optional(),
});

/**
 * Native workspace, Git worktree, and Herdr GPUI session bindings.
 */
export const WorkspaceBindingSchema = z.object({
  repoPath: z.string().optional(),
  branch: z.string().optional(),
  worktreePath: z.string().optional(),
  herdrMachine: z.string().nullable().optional(),
  herdrSpaceId: z.string().optional(),
  herdrTabId: z.string().optional(),
  herdrTerminalId: z.string().optional(),
});

/**
 * Bi-directional synchronization metadata for Multica and GitHub.
 */
export const ExternalSyncSchema = z.object({
  multica: z
    .object({
      workspaceId: z.string(),
      issueId: z.string(),
      remoteStatus: z.string().optional(),
      lastSyncedAt: z.string().datetime(),
    })
    .optional(),
  githubPrUrl: z.string().url().optional(),
});

/**
 * Hall of Fame Trophy metadata minted when a human approves Column 3 -> Column 4.
 */
export const TrophyMetadataSchema = z.object({
  editionNumber: z.string().optional(),
  verifiedAt: z.string().datetime(),
  verifiedBy: z.string().default("human"),
  coverEvidenceId: z.string().optional(),
  lumiQuote: z.string(),
  seasonTag: z.string().optional(),
  crystallizedSkillPath: z.string().optional(),
  metrics: z
    .object({
      cycleTimeMinutes: z.number().nonnegative().optional(),
      filesChanged: z.number().int().nonnegative().optional(),
      collaboratingAgents: z.array(AgentProviderSchema).default([]),
    })
    .optional(),
});

export const LumiCardSchema = z.object({
  id: z.string().min(1),
  code: z.string().optional(),
  title: z.string().min(1).max(160),
  summary: z.string().optional(),
  sourceNote: z.string().optional(),
  blockedReason: z.string().optional(),
  column: LumiColumnSchema,
  todoState: TodoMicroStateSchema.optional(),
  priority: z.enum(["p0", "p1", "p2", "p3"]).default("p2"),
  tags: z.array(z.string()).default([]),
  assignee: z
    .object({
      provider: AgentProviderSchema,
      displayName: z.string(),
      sessionId: z.string().optional(),
    })
    .optional(),
  specMarkdown: z.string().optional(),
  workspace: WorkspaceBindingSchema.optional(),
  verification: VerificationGateSchema.default({ checklist: [], evidence: [] }),
  externalSync: ExternalSyncSchema.optional(),
  trophy: TrophyMetadataSchema.optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type LumiCard = z.infer<typeof LumiCardSchema>;

/**
 * Enforces Lumi Board's core invariants during column transitions:
 * 1. Idea -> TODO requires a non-empty technical spec (`specMarkdown`).
 * 2. TODO -> Verify requires at least one visual E2E proof (`image` or `video`).
 * 3. Verify -> Done must be authorized by a human sign-off (`actor === "human"`).
 */
export function validateColumnTransition(
  card: LumiCard,
  targetColumn: LumiColumn,
  actor: "human" | "agent",
): { ok: true } | { ok: false; code: string; message: string } {
  if (targetColumn === "todo" && card.column === "idea") {
    if (!card.specMarkdown || card.specMarkdown.trim().length < 10) {
      return {
        ok: false,
        code: "SPEC_REQUIRED",
        message:
          "进入 TODO 列前需要先补充技术方案（Spec），可以先让 Lumi 或 Agent 协助起草方案哦 🎀",
      };
    }
  }

  if (targetColumn === "verify") {
    const hasVisualProof = card.verification.evidence.some(
      (ev) => ev.kind === "image" || ev.kind === "video",
    );
    if (!hasVisualProof) {
      return {
        ok: false,
        code: "E2E_VISUAL_PROOF_REQUIRED",
        message:
          "铁面书记 Lumi 拦截：进入「待检验」列必须至少附带一张实机截图（image）或端到端录屏（video）！🔍",
      };
    }
  }

  if (targetColumn === "done" && actor !== "human") {
    return {
      ok: false,
      code: "HUMAN_SIGNOFF_REQUIRED",
      message:
        "「已完成」荣誉墙仅限人类主理人亲自验收盖章，Agent 不能自行通关哦 🎀",
    };
  }

  return { ok: true };
}
