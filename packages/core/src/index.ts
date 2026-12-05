import { Database } from "bun:sqlite";
import { createHash, randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import matter from "gray-matter";
import {
  type AgentProvider,
  type LumiCard,
  LumiCardSchema,
  type LumiColumn,
  type TodoMicroState,
  type VerificationEvidence,
  validateColumnTransition,
} from "@lumi-board/schema";

export interface MulticaSyncConfig {
  enabled: boolean;
  baseUrl: string;
  workspaceId: string;
  apiToken?: string;
  lastSyncedAt?: string;
}

export interface LumiConfig {
  activeWorkspace: string;
  nextCardSeq: number;
  nextEditionSeq: number;
  multica?: MulticaSyncConfig;
}

export interface ListCardsFilter {
  column?: LumiColumn;
  agent?: AgentProvider | "all";
  q?: string;
  includeIcebox?: boolean;
}

export interface BoardStats {
  counts: Record<LumiColumn, number>;
  verifiedCount: number;
  avgCycleMinutes: number;
  byAgent: Record<string, number>;
}

const CHIKA_DONE_QUOTES = [
  "验收通过！这波交付干净利落，今晚必须加一碗叉烧豚骨拉面！",
  "书记盖章归档！端到端画面严丝合缝，不愧是会长水准。",
  "千花侦探宣布结案！已镌刻编号收入荣誉展柜。",
  "漂亮收工！代码与视觉双重过关，继续冲下一张灵感卡吧。",
];

function inferMediaKind(filename: string, mime?: string): "image" | "video" | "trace" {
  const ext = path.extname(filename).toLowerCase();
  if (
    mime?.startsWith("video/") ||
    [".mp4", ".webm", ".mov", ".m4v"].includes(ext)
  ) {
    return "video";
  }
  if ([".zip", ".json", ".har"].includes(ext)) {
    return "trace";
  }
  return "image";
}

function sanitizeSlug(input: string): string {
  const ascii = input
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  return ascii || "card";
}

/**
 * LumiStore: Local-first Dual-Truth Engine
 * - Canonical Source of Truth: `<dataDir>/cards/<id>.md` (YAML frontmatter + Markdown sections)
 * - Visual Proof Vault: `<dataDir>/media/<cardId>/<sha8>-<filename>`
 * - Fast Derived Index: `<dataDir>/index.sqlite` (SQLite WAL + FTS5 full-text search)
 */
export class LumiStore {
  public readonly dataDir: string;
  public readonly cardsDir: string;
  public readonly mediaDir: string;
  public readonly configPath: string;
  public readonly dbPath: string;
  private db: Database;

  constructor(dataDir?: string) {
    this.dataDir =
      dataDir ??
      process.env.LUMI_HOME ??
      path.join(os.homedir(), ".lumi");
    this.cardsDir = path.join(this.dataDir, "cards");
    this.mediaDir = path.join(this.dataDir, "media");
    this.configPath = path.join(this.dataDir, "config.json");
    this.dbPath = path.join(this.dataDir, "index.sqlite");

    fs.mkdirSync(this.cardsDir, { recursive: true });
    fs.mkdirSync(this.mediaDir, { recursive: true });

    this.db = new Database(this.dbPath, { create: true });
    this.initSqlite();
    this.rebuildIndexFromMarkdown();
  }

  private initSqlite(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;

      CREATE TABLE IF NOT EXISTS cards (
        id TEXT PRIMARY KEY,
        code TEXT,
        column_name TEXT NOT NULL,
        todo_state TEXT,
        priority TEXT NOT NULL,
        agent_provider TEXT,
        updated_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        file_path TEXT NOT NULL,
        json_payload TEXT NOT NULL
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS cards_fts USING fts5(
        id UNINDEXED,
        code,
        title,
        summary,
        spec_markdown,
        tags,
        branch
      );
    `);
  }

  public getConfig(): LumiConfig {
    if (!fs.existsSync(this.configPath)) {
      const initial: LumiConfig = {
        activeWorkspace: "personal",
        nextCardSeq: 101,
        nextEditionSeq: 1,
      };
      fs.writeFileSync(this.configPath, JSON.stringify(initial, null, 2), "utf8");
      return initial;
    }
    try {
      return JSON.parse(fs.readFileSync(this.configPath, "utf8")) as LumiConfig;
    } catch {
      return {
        activeWorkspace: "personal",
        nextCardSeq: 101,
        nextEditionSeq: 1,
      };
    }
  }

  public updateConfig(patch: Partial<LumiConfig>): LumiConfig {
    const next = { ...this.getConfig(), ...patch };
    fs.writeFileSync(this.configPath, JSON.stringify(next, null, 2), "utf8");
    return next;
  }

  private allocateCode(): string {
    const cfg = this.getConfig();
    const code = `LUMI-${cfg.nextCardSeq}`;
    this.updateConfig({ nextCardSeq: cfg.nextCardSeq + 1 });
    return code;
  }

  private allocateEdition(): string {
    const cfg = this.getConfig();
    const num = `#${String(cfg.nextEditionSeq).padStart(3, "0")}`;
    this.updateConfig({ nextEditionSeq: cfg.nextEditionSeq + 1 });
    return num;
  }

  /**
   * Serializes a validated LumiCard into a clean, human-readable Markdown file
   * with YAML frontmatter and structured sections, then updates SQLite + FTS5.
   */
  public saveCard(card: LumiCard): LumiCard {
    const validated = LumiCardSchema.parse(card);
    const existingRow = this.db
      .query("SELECT file_path FROM cards WHERE id = ?")
      .get(validated.id) as { file_path: string } | null;

    const filePath =
      existingRow?.file_path && fs.existsSync(existingRow.file_path)
        ? existingRow.file_path
        : path.join(
            this.cardsDir,
            `${validated.code ?? validated.id}-${sanitizeSlug(validated.title)}.md`,
          );

    const { specMarkdown, summary, ...frontmatterData } = validated;
    const cleanFrontmatter = JSON.parse(JSON.stringify(frontmatterData));

    const bodyLines: string[] = [];
    if (summary?.trim()) {
      bodyLines.push("## 想法与背景", "", summary.trim(), "");
    }
    if (specMarkdown?.trim()) {
      bodyLines.push("## 技术方案 (Spec)", "", specMarkdown.trim(), "");
    }

    const mdContent = matter.stringify(bodyLines.join("\n"), cleanFrontmatter);
    fs.writeFileSync(filePath, mdContent, "utf8");
    this.indexCardInSqlite(validated, filePath);
    return validated;
  }

  private parseMarkdownFile(filePath: string): LumiCard | null {
    try {
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = matter(raw);
      const body = parsed.content ?? "";

      let summary: string | undefined = parsed.data.summary;
      let specMarkdown: string | undefined = parsed.data.specMarkdown;

      const specHeaderIdx = body.indexOf("## 技术方案 (Spec)");
      const ideaHeaderIdx = body.indexOf("## 想法与背景");

      if (ideaHeaderIdx !== -1) {
        const start = ideaHeaderIdx + "## 想法与背景".length;
        const end = specHeaderIdx !== -1 ? specHeaderIdx : body.length;
        summary = body.slice(start, end).trim() || summary;
      }
      if (specHeaderIdx !== -1) {
        const start = specHeaderIdx + "## 技术方案 (Spec)".length;
        specMarkdown = body.slice(start).trim() || specMarkdown;
      } else if (!summary && body.trim()) {
        summary = body.trim();
      }

      const candidate = {
        ...parsed.data,
        summary,
        specMarkdown,
      };
      return LumiCardSchema.parse(candidate);
    } catch {
      return null;
    }
  }

  private indexCardInSqlite(card: LumiCard, filePath: string): void {
    this.db
      .query(
        `INSERT OR REPLACE INTO cards
          (id, code, column_name, todo_state, priority, agent_provider, updated_at, created_at, file_path, json_payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        card.id,
        card.code ?? null,
        card.column,
        card.todoState ?? null,
        card.priority,
        card.assignee?.provider ?? null,
        card.updatedAt,
        card.createdAt,
        filePath,
        JSON.stringify(card),
      );

    this.db.query("DELETE FROM cards_fts WHERE id = ?").run(card.id);
    this.db
      .query(
        `INSERT INTO cards_fts (id, code, title, summary, spec_markdown, tags, branch)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        card.id,
        card.code ?? "",
        card.title,
        card.summary ?? "",
        card.specMarkdown ?? "",
        card.tags.join(" "),
        card.workspace?.branch ?? "",
      );
  }

  /**
   * Synchronizes SQLite index from `<dataDir>/cards/*.md` so external edits
   * made via Vim, VS Code, Obsidian, or Git pull are immediately reflected.
   */
  public rebuildIndexFromMarkdown(): void {
    if (!fs.existsSync(this.cardsDir)) return;
    const files = fs
      .readdirSync(this.cardsDir)
      .filter((f) => f.endsWith(".md"))
      .map((f) => path.join(this.cardsDir, f));

    this.db.exec("DELETE FROM cards; DELETE FROM cards_fts;");
    let maxCodeNum = 100;
    let maxEditionNum = 0;

    for (const filePath of files) {
      const card = this.parseMarkdownFile(filePath);
      if (!card) continue;
      this.indexCardInSqlite(card, filePath);

      const codeMatch = card.code?.match(/^LUMI-(\d+)$/);
      if (codeMatch?.[1]) {
        maxCodeNum = Math.max(maxCodeNum, Number.parseInt(codeMatch[1], 10));
      }
      const edMatch = card.trophy?.editionNumber?.match(/^#0*(\d+)$/);
      if (edMatch?.[1]) {
        maxEditionNum = Math.max(maxEditionNum, Number.parseInt(edMatch[1], 10));
      }
    }

    const cfg = this.getConfig();
    if (maxCodeNum >= cfg.nextCardSeq || maxEditionNum >= cfg.nextEditionSeq) {
      this.updateConfig({
        nextCardSeq: Math.max(cfg.nextCardSeq, maxCodeNum + 1),
        nextEditionSeq: Math.max(cfg.nextEditionSeq, maxEditionNum + 1),
      });
    }
  }

  public listCards(filter: ListCardsFilter = {}): LumiCard[] {
    let idsFromSearch: Set<string> | null = null;
    if (filter.q?.trim()) {
      const sanitized = filter.q
        .trim()
        .replace(/["'*^()]/g, " ")
        .split(/\s+/)
        .filter(Boolean)
        .map((tok) => `"${tok}"*`)
        .join(" AND ");
      if (sanitized) {
        const rows = this.db
          .query("SELECT id FROM cards_fts WHERE cards_fts MATCH ?")
          .all(sanitized) as Array<{ id: string }>;
        idsFromSearch = new Set(rows.map((r) => r.id));
      }
    }

    const rows = this.db
      .query("SELECT json_payload FROM cards ORDER BY updated_at DESC")
      .all() as Array<{ json_payload: string }>;

    return rows
      .map((r) => JSON.parse(r.json_payload) as LumiCard)
      .filter((c) => {
        if (!filter.includeIcebox && !filter.column && c.column === "icebox") {
          return false;
        }
        if (filter.column && c.column !== filter.column) return false;
        if (
          filter.agent &&
          filter.agent !== "all" &&
          c.assignee?.provider !== filter.agent
        ) {
          return false;
        }
        if (idsFromSearch && !idsFromSearch.has(c.id)) return false;
        return true;
      });
  }

  public getCard(idOrCode: string): LumiCard | null {
    const row = this.db
      .query(
        "SELECT json_payload FROM cards WHERE id = ? OR UPPER(code) = UPPER(?) LIMIT 1",
      )
      .get(idOrCode, idOrCode) as { json_payload: string } | null;
    return row ? (JSON.parse(row.json_payload) as LumiCard) : null;
  }

  public deleteCard(idOrCode: string): boolean {
    const row = this.db
      .query(
        "SELECT id, file_path FROM cards WHERE id = ? OR UPPER(code) = UPPER(?) LIMIT 1",
      )
      .get(idOrCode, idOrCode) as { id: string; file_path: string } | null;
    if (!row) return false;
    if (fs.existsSync(row.file_path)) {
      fs.unlinkSync(row.file_path);
    }
    this.db.query("DELETE FROM cards WHERE id = ?").run(row.id);
    this.db.query("DELETE FROM cards_fts WHERE id = ?").run(row.id);
    return true;
  }

  public createIdea(input: {
    title: string;
    summary?: string;
    sourceNote?: string;
    priority?: "p0" | "p1" | "p2" | "p3";
    tags?: string[];
    assignee?: LumiCard["assignee"];
  }): LumiCard {
    const now = new Date().toISOString();
    const card: LumiCard = {
      id: randomUUID(),
      code: this.allocateCode(),
      title: input.title.trim(),
      summary: input.summary?.trim() || undefined,
      sourceNote: input.sourceNote ?? "Studio",
      column: "idea",
      priority: input.priority ?? "p2",
      tags: input.tags ?? [],
      assignee: input.assignee,
      verification: { checklist: [], evidence: [] },
      createdAt: now,
      updatedAt: now,
    };
    return this.saveCard(card);
  }

  public draftSpec(
    idOrCode: string,
    input: {
      specMarkdown: string;
      checklist?: string[];
      todoState?: TodoMicroState;
      assignee?: LumiCard["assignee"];
      workspace?: LumiCard["workspace"];
    },
  ): { ok: true; card: LumiCard } | { ok: false; code: string; message: string } {
    const existing = this.getCard(idOrCode);
    if (!existing) {
      return { ok: false, code: "NOT_FOUND", message: `未找到卡片 ${idOrCode}` };
    }

    const candidate: LumiCard = {
      ...existing,
      specMarkdown: input.specMarkdown.trim(),
      todoState: input.todoState ?? existing.todoState ?? "ready",
      assignee: input.assignee ?? existing.assignee,
      workspace: { ...existing.workspace, ...input.workspace },
      verification: {
        ...existing.verification,
        checklist: input.checklist
          ? input.checklist.map((label) => ({ label, passed: false }))
          : existing.verification.checklist,
      },
      updatedAt: new Date().toISOString(),
    };

    const guard = validateColumnTransition(candidate, "todo", "agent");
    if (!guard.ok) return guard;

    candidate.column = "todo";
    return { ok: true, card: this.saveCard(candidate) };
  }

  public updateCard(
    idOrCode: string,
    patch: Partial<
      Pick<
        LumiCard,
        | "title"
        | "summary"
        | "specMarkdown"
        | "todoState"
        | "blockedReason"
        | "priority"
        | "tags"
        | "assignee"
        | "workspace"
        | "verification"
        | "externalSync"
      >
    >,
  ): LumiCard | null {
    const existing = this.getCard(idOrCode);
    if (!existing) return null;

    const updated: LumiCard = {
      ...existing,
      ...patch,
      workspace: patch.workspace
        ? { ...existing.workspace, ...patch.workspace }
        : existing.workspace,
      verification: patch.verification
        ? { ...existing.verification, ...patch.verification }
        : existing.verification,
      externalSync: patch.externalSync
        ? { ...existing.externalSync, ...patch.externalSync }
        : existing.externalSync,
      updatedAt: new Date().toISOString(),
    };
    return this.saveCard(updated);
  }

  public attachEvidenceFromBytes(
    idOrCode: string,
    input: {
      filename: string;
      bytes: Uint8Array;
      mimeType?: string;
      caption: string;
      reproduceCommand?: string;
      capturedBy?: AgentProvider;
    },
  ): LumiCard {
    const card = this.getCard(idOrCode);
    if (!card) {
      throw new Error(`Card not found: ${idOrCode}`);
    }
    if (input.bytes.byteLength === 0) {
      throw new Error("Evidence media file cannot be empty");
    }

    const hash8 = createHash("sha256")
      .update(input.bytes)
      .digest("hex")
      .slice(0, 8);
    const safeBase = path
      .basename(input.filename)
      .replace(/[^a-zA-Z0-9._-]/g, "_");
    const relPath = `${card.id}/${hash8}-${safeBase}`;
    const destPath = path.join(this.mediaDir, relPath);

    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, input.bytes);

    const evidence: VerificationEvidence = {
      id: `ev_${hash8}_${Date.now().toString(36)}`,
      kind: inferMediaKind(safeBase, input.mimeType),
      uri: `/api/v1/media/${relPath}`,
      thumbnailUri: undefined,
      caption: input.caption.trim() || safeBase,
      reproduceCommand: input.reproduceCommand,
      capturedBy: input.capturedBy,
      capturedAt: new Date().toISOString(),
    };

    if (evidence.kind === "image") {
      evidence.thumbnailUri = relPath;
    } else if (
      evidence.kind === "video" &&
      process.platform === "darwin" &&
      input.bytes.byteLength > 64 &&
      String.fromCharCode(
        input.bytes[4] ?? 0,
        input.bytes[5] ?? 0,
        input.bytes[6] ?? 0,
        input.bytes[7] ?? 0,
      ) === "ftyp"
    ) {
      try {
        const thumbDir = path.dirname(destPath);
        Bun.spawnSync(
          ["/usr/bin/qlmanage", "-t", "-s", "960", "-o", thumbDir, destPath],
          { timeout: 1800, stdout: "ignore", stderr: "ignore" },
        );
        const generatedThumb = `${destPath}.png`;
        if (fs.existsSync(generatedThumb)) {
          evidence.thumbnailUri = `${relPath}.png`;
        }
      } catch {
        // Optional QuickLook frame extraction
      }
    }

    // Mirror thumbnail into Herdr's sandboxed `~/.config/herdr-app/mods/lumi-board/media/` when installed
    if (
      evidence.thumbnailUri &&
      this.dataDir === path.join(os.homedir(), ".lumi")
    ) {
      try {
        const herdrModDir = path.join(
          process.env.HERDR_APP_HOME ??
            path.join(os.homedir(), ".config/herdr-app"),
          "mods/lumi-board",
        );
        if (fs.existsSync(herdrModDir)) {
          const srcThumb = path.join(this.mediaDir, evidence.thumbnailUri);
          const dstThumb = path.join(
            herdrModDir,
            "media",
            evidence.thumbnailUri,
          );
          if (fs.existsSync(srcThumb)) {
            fs.mkdirSync(path.dirname(dstThumb), { recursive: true });
            fs.copyFileSync(srcThumb, dstThumb);
          }
        }
      } catch {
        // Non-fatal if Herdr is not installed
      }
    }

    const updated: LumiCard = {
      ...card,
      verification: {
        ...card.verification,
        evidence: [evidence, ...card.verification.evidence],
      },
      updatedAt: new Date().toISOString(),
    };
    return this.saveCard(updated);
  }

  public attachEvidenceFromFile(
    idOrCode: string,
    input: {
      filePath: string;
      caption: string;
      reproduceCommand?: string;
      capturedBy?: AgentProvider;
    },
  ): LumiCard {
    const resolved = path.resolve(input.filePath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Evidence file does not exist: ${resolved}`);
    }
    const stat = fs.statSync(resolved);
    if (!stat.isFile() || stat.size === 0) {
      throw new Error(`Evidence path is not a non-empty file: ${resolved}`);
    }
    const bytes = new Uint8Array(fs.readFileSync(resolved));
    return this.attachEvidenceFromBytes(idOrCode, {
      filename: path.basename(resolved),
      bytes,
      caption: input.caption,
      reproduceCommand: input.reproduceCommand,
      capturedBy: input.capturedBy,
    });
  }

  public transitionColumn(
    idOrCode: string,
    targetColumn: LumiColumn,
    actor: "human" | "agent",
    options?: { lumiQuote?: string; seasonTag?: string },
  ): { ok: true; card: LumiCard } | { ok: false; code: string; message: string } {
    const card = this.getCard(idOrCode);
    if (!card) {
      return { ok: false, code: "NOT_FOUND", message: `未找到卡片 ${idOrCode}` };
    }

    const guard = validateColumnTransition(card, targetColumn, actor);
    if (!guard.ok) return guard;

    const now = new Date().toISOString();
    const updated: LumiCard = {
      ...card,
      column: targetColumn,
      updatedAt: now,
    };

    if (targetColumn === "verify") {
      updated.verification = {
        ...updated.verification,
        checklist: updated.verification.checklist.map((item) => ({
          ...item,
          passed: true,
        })),
        rejectionFeedback: undefined,
      };
    }

    if (targetColumn === "done") {
      const createdMs = Date.parse(card.createdAt);
      const elapsedMin = Number.isFinite(createdMs)
        ? Math.max(1, Math.round((Date.now() - createdMs) / 60000))
        : 30;
      const quote =
        options?.lumiQuote ??
        CHIKA_DONE_QUOTES[
          Math.abs(card.title.length + elapsedMin) % CHIKA_DONE_QUOTES.length
        ]!;

      updated.trophy = {
        editionNumber: card.trophy?.editionNumber ?? this.allocateEdition(),
        verifiedAt: now,
        verifiedBy: actor,
        coverEvidenceId: card.verification.evidence[0]?.id,
        lumiQuote: quote,
        seasonTag: options?.seasonTag ?? `${new Date().getFullYear()}-Q4`,
        metrics: {
          cycleTimeMinutes: card.trophy?.metrics?.cycleTimeMinutes ?? elapsedMin,
          collaboratingAgents: card.assignee
            ? [card.assignee.provider]
            : ["human"],
        },
      };
    }

    return { ok: true, card: this.saveCard(updated) };
  }

  public rejectVerification(
    idOrCode: string,
    input: {
      reason: string;
      videoTimestampSec?: number;
    },
  ): LumiCard | null {
    const card = this.getCard(idOrCode);
    if (!card) return null;

    const now = new Date().toISOString();
    const tsLabel =
      input.videoTimestampSec !== undefined
        ? `${Math.floor(input.videoTimestampSec / 60)
            .toString()
            .padStart(2, "0")}:${(input.videoTimestampSec % 60)
            .toFixed(1)
            .padStart(4, "0")}`
        : null;

    const updated: LumiCard = {
      ...card,
      column: "todo",
      todoState: "building",
      blockedReason: undefined,
      summary: tsLabel
        ? `[打回重修 @ ${tsLabel}] ${input.reason.trim()}`
        : `[打回重修] ${input.reason.trim()}`,
      verification: {
        ...card.verification,
        rejectionFeedback: {
          reason: input.reason.trim(),
          videoTimestampSec: input.videoTimestampSec,
          rejectedAt: now,
        },
      },
      updatedAt: now,
    };
    return this.saveCard(updated);
  }

  public getStats(): BoardStats {
    const all = this.listCards({ includeIcebox: true });
    const counts: Record<LumiColumn, number> = {
      idea: 0,
      todo: 0,
      verify: 0,
      done: 0,
      icebox: 0,
    };
    const byAgent: Record<string, number> = {};
    let cycleSum = 0;
    let cycleCount = 0;

    for (const c of all) {
      counts[c.column] = (counts[c.column] ?? 0) + 1;
      if (c.assignee?.provider) {
        byAgent[c.assignee.provider] = (byAgent[c.assignee.provider] ?? 0) + 1;
      }
      if (c.column === "done" && c.trophy?.metrics?.cycleTimeMinutes) {
        cycleSum += c.trophy.metrics.cycleTimeMinutes;
        cycleCount += 1;
      }
    }

    return {
      counts,
      verifiedCount: counts.done,
      avgCycleMinutes: cycleCount > 0 ? Math.round(cycleSum / cycleCount) : 0,
      byAgent,
    };
  }

  /**
   * Resolves a `/api/v1/media/<relPath>` safely within `this.mediaDir`,
   * preventing directory traversal.
   */
  public resolveMediaPath(relPath: string): string | null {
    const normalized = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, "");
    const abs = path.resolve(this.mediaDir, normalized);
    if (!abs.startsWith(path.resolve(this.mediaDir))) return null;
    return fs.existsSync(abs) ? abs : null;
  }

  /**
   * Seeds realistic initial cards + real visual screenshots on a brand-new store
   * so out-of-the-box launch showcases all 4 columns backed by real `.md` & `.png` files.
   */
  public ensureSeeded(repoRootDir?: string): void {
    if (this.listCards({ includeIcebox: true }).length > 0) return;

    const heroShot = repoRootDir
      ? path.join(repoRootDir, "assets/mascot/lumi-board-hero.png")
      : null;
    const darkShot = repoRootDir
      ? path.join(repoRootDir, "assets/mascot/lumi-board-dark.png")
      : null;

    // 1. Seed Ideas
    this.createIdea({
      title: "支持语音随口提想法并由 OpenClaw 自动归档进第一列",
      summary:
        "散步或打游戏时在 IM 跟 Lumi 说一句脑洞，自动去重、提取标签写入 ~/.lumi/cards/。",
      sourceNote: "via OpenClaw",
      tags: ["openclaw", "voice"],
    });
    this.createIdea({
      title: "每周日晚 21:00 自动聚合荣誉墙导出 Bento 交付周报长图",
      summary:
        "汇总本周通关 Edition 铭牌、平均交付耗时与协同 Agent 占比，生成高精分享卡片。",
      sourceNote: "Shortcut N",
      tags: ["bento", "share"],
    });

    // 2. Seed TODOs (ready, building, blocked)
    const todoBuilding = this.createIdea({
      title: "实现 Multica Issue 状态流与本地 SQLite 增量双向镜像",
      summary:
        "连接 Multica REST/WS 接口，将指派给自己的 Issue 自动映射进 TODO，打回时同步附带截图评论。",
      sourceNote: "Multica Bridge",
      tags: ["multica", "sync"],
    });
    this.draftSpec(todoBuilding.id, {
      specMarkdown:
        "1. 通过 `/api/v1/multica/sync` 拉取远端 Issues 并建立 `externalSync.multica` 锚点。\n2. 第一列想法保持本地私密，仅同步 TODO / 待检验 / 已完成。\n3. 实机验证双向状态对齐零冲突。",
      checklist: [
        "Multica API 鉴权与增量拉取",
        "第一列隐私隔离策略",
        "端到端双向状态回归截图",
      ],
      todoState: "building",
      assignee: { provider: "codex", displayName: "Codex 6.2" },
      workspace: { branch: "feat/multica-bridge", herdrTerminalId: "t4" },
    });

    const todoBlocked = this.createIdea({
      title: "Playwright 失败用例自动截取最后一帧挂入卡片阻塞说明",
      summary: "免去手动翻找 test-results 目录，直接在卡片内定位视觉回归位置。",
      sourceNote: "Agent Hook",
      tags: ["playwright", "e2e"],
    });
    this.draftSpec(todoBlocked.id, {
      specMarkdown:
        "1. 解析 Playwright JSON reporter 失败附件路径。\n2. 调用 `lumi progress --state blocked` 自动更新卡片。",
      checklist: ["解析失败附件路径", "挂载截图至卡片详情"],
      todoState: "blocked",
      assignee: { provider: "claude", displayName: "Claude Code" },
      workspace: { branch: "feat/pw-hook", herdrTerminalId: "t7" },
    });
    this.updateCard(todoBlocked.id, {
      blockedReason: "需确认是否同时归档 .zip trace 文件还是仅保留失败帧 PNG",
    });

    // 3. Seed Verify card with REAL Retina screenshot evidence on disk!
    const verifyCard = this.createIdea({
      title: "Herdr 原生 GPUI 分屏看板与 OSC 7501 终端一键聚焦",
      summary:
        "完成 gpui-kit 四列渲染与守护进程实时同步，点击卡片即可聚焦对应 Agent 终端窗格。",
      sourceNote: "Herdr GPUI",
      tags: ["herdr", "gpui"],
    });
    this.draftSpec(verifyCard.id, {
      specMarkdown:
        "1. 使用 `gpui-kit` 实现 `mods/lumi-board/main.js`。\n2. 通过 `herdr-app check` 零报错验证。\n3. 绑定 `pane.focus` 与 `tab.new` 原地派单能力。",
      checklist: [
        "herdr-app check 零警告通过",
        "OSC 7501 阻塞与施工状态实时染色",
        "点击卡片瞬间切换终端窗格焦点",
      ],
      todoState: "building",
      assignee: { provider: "agy", displayName: "Antigravity" },
      workspace: { branch: "feat/herdr-gpui-mod", herdrTerminalId: "t2" },
    });
    if (darkShot && fs.existsSync(darkShot)) {
      this.attachEvidenceFromFile(verifyCard.id, {
        filePath: darkShot,
        caption: "Obsidian 深色主题下四列看板与终端联动实机 2x Retina 截图",
        reproduceCommand: "herdr-app check integrations/herdr/mods/lumi-board",
        capturedBy: "agy",
      });
      this.transitionColumn(verifyCard.id, "verify", "agent");
    }

    // 4. Seed Verified Hall of Fame card with REAL Retina screenshot evidence!
    const doneCard = this.createIdea({
      title: "双模本地存储引擎：Markdown Frontmatter + SQLite FTS5 索引",
      summary: "兼顾纯文本 Git 可版本化主权与毫秒级全文检索、多端实时推送。",
      sourceNote: "Core Engine",
      tags: ["sqlite", "markdown", "local-first"],
    });
    this.draftSpec(doneCard.id, {
      specMarkdown:
        "1. `~/.lumi/cards/*.md` 作为唯一事实源。\n2. SQLite WAL + FTS5 派生索引自动同步。\n3. 严格执行 `validateColumnTransition` 四列状态守卫。",
      checklist: [
        "Markdown 与 Frontmatter 双向无损读写",
        "SQLite FTS5 毫秒级检索",
        "无视觉证据禁止进入待检验列",
      ],
      todoState: "building",
      assignee: { provider: "claude", displayName: "Claude Code" },
      workspace: { branch: "feat/core-dual-storage" },
    });
    if (heroShot && fs.existsSync(heroShot)) {
      this.attachEvidenceFromFile(doneCard.id, {
        filePath: heroShot,
        caption: "Studio Alabaster 浅色模式实机渲染与四列状态验证通过",
        reproduceCommand: "bun test",
        capturedBy: "claude",
      });
      this.transitionColumn(doneCard.id, "verify", "agent");
      this.transitionColumn(doneCard.id, "done", "human");
    }
  }
}
