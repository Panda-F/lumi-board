import * as fs from "node:fs";
import * as path from "node:path";
import { LumiStore } from "@lumi-board/core";
import type { AgentProvider, LumiColumn, TodoMicroState } from "@lumi-board/schema";
import {
  dispatchCardToHerdr,
  focusHerdrTerminal,
  getHerdrRuntimeStatus,
} from "./herdrBridge";
import { syncWithMultica } from "./multicaBridge";

export interface CreateServerOptions {
  port?: number;
  hostname?: string;
  dataDir?: string;
  webDistDir?: string;
  repoRootDir?: string;
}

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

export function startLumiServer(options: CreateServerOptions = {}) {
  const port = options.port ?? Number(process.env.LUMI_PORT ?? 43210);
  const hostname = options.hostname ?? "127.0.0.1";
  const repoRoot =
    options.repoRootDir ?? path.resolve(import.meta.dir, "../../..");
  const webDistDir =
    options.webDistDir ?? path.join(repoRoot, "apps/web/dist");

  const store = new LumiStore(options.dataDir);
  store.ensureSeeded(repoRoot);

  const wsClients = new Set<Bun.ServerWebSocket<unknown>>();

  const broadcast = (event: string, payload?: unknown) => {
    const msg = JSON.stringify({
      event,
      payload,
      stats: store.getStats(),
      ts: new Date().toISOString(),
    });
    for (const ws of wsClients) {
      try {
        ws.send(msg);
      } catch {
        wsClients.delete(ws);
      }
    }
  };

  // Watch `~/.lumi/cards` so external edits from MCP / CLI / VS Code / Obsidian sync live!
  let watchTimer: ReturnType<typeof setTimeout> | null = null;
  const watcher = fs.watch(store.cardsDir, () => {
    if (watchTimer) clearTimeout(watchTimer);
    watchTimer = setTimeout(() => {
      store.rebuildIndexFromMarkdown();
      broadcast("board:updated");
    }, 80);
  });

  const server = Bun.serve({
    hostname,
    port,
    async fetch(req, srv) {
      const url = new URL(req.url);
      const { pathname } = url;

      if (req.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      // WebSocket Upgrade
      if (pathname === "/ws") {
        if (srv.upgrade(req)) return undefined;
        return json({ ok: false, error: "WebSocket upgrade failed" }, 400);
      }

      // ─── API v1 Routes ───
      if (pathname === "/api/v1/health") {
        return json({
          ok: true,
          version: "1.0.0",
          dataDir: store.dataDir,
          cardsDir: store.cardsDir,
        });
      }

      if (pathname === "/api/v1/board" && req.method === "GET") {
        const q = url.searchParams.get("q") ?? undefined;
        const agent = (url.searchParams.get("agent") ?? undefined) as
          | AgentProvider
          | "all"
          | undefined;
        const includeIcebox = url.searchParams.get("includeIcebox") === "1";
        const cfg = store.getConfig();
        return json({
          ok: true,
          cards: store.listCards({ q, agent, includeIcebox }),
          stats: store.getStats(),
          dataDir: store.dataDir,
          multica: cfg.multica
            ? {
                enabled: cfg.multica.enabled,
                baseUrl: cfg.multica.baseUrl,
                workspaceId: cfg.multica.workspaceId,
                hasToken: Boolean(cfg.multica.apiToken),
                lastSyncedAt: cfg.multica.lastSyncedAt,
              }
            : null,
        });
      }

      if (pathname === "/api/v1/cards" && req.method === "GET") {
        const column = (url.searchParams.get("column") ?? undefined) as
          | LumiColumn
          | undefined;
        const agent = (url.searchParams.get("agent") ?? undefined) as
          | AgentProvider
          | "all"
          | undefined;
        const q = url.searchParams.get("q") ?? undefined;
        const includeIcebox = url.searchParams.get("includeIcebox") === "1";
        return json({
          ok: true,
          cards: store.listCards({ column, agent, q, includeIcebox }),
        });
      }

      if (pathname === "/api/v1/cards" && req.method === "POST") {
        const body = (await req.json()) as {
          title?: string;
          summary?: string;
          sourceNote?: string;
          priority?: "p0" | "p1" | "p2" | "p3";
          tags?: string[];
          specMarkdown?: string;
          checklist?: string[];
          assignee?: { provider: AgentProvider; displayName: string };
          workspace?: { branch?: string; herdrTerminalId?: string; repoPath?: string };
        };
        if (!body.title?.trim()) {
          return json({ ok: false, code: "TITLE_REQUIRED", message: "标题不能为空" }, 400);
        }
        let card = store.createIdea({
          title: body.title,
          summary: body.summary,
          sourceNote: body.sourceNote,
          priority: body.priority,
          tags: body.tags,
          assignee: body.assignee,
        });

        if (body.specMarkdown?.trim()) {
          const promoted = store.draftSpec(card.id, {
            specMarkdown: body.specMarkdown,
            checklist: body.checklist,
            assignee: body.assignee,
            workspace: body.workspace,
          });
          if (!promoted.ok) return json(promoted, 422);
          card = promoted.card;
        }

        broadcast("card:created", card);
        return json({ ok: true, card }, 201);
      }

      // Dynamic `/api/v1/cards/:id[/action]`
      const cardMatch = pathname.match(/^\/api\/v1\/cards\/([^/]+)(?:\/([^/]+))?$/);
      if (cardMatch) {
        const cardId = decodeURIComponent(cardMatch[1]!);
        const subAction = cardMatch[2];

        if (!subAction && req.method === "GET") {
          const card = store.getCard(cardId);
          if (!card) return json({ ok: false, message: "Card not found" }, 404);
          return json({ ok: true, card });
        }

        if (!subAction && req.method === "PATCH") {
          const patch = (await req.json()) as Parameters<LumiStore["updateCard"]>[1];
          const updated = store.updateCard(cardId, patch);
          if (!updated) return json({ ok: false, message: "Card not found" }, 404);
          broadcast("card:updated", updated);
          return json({ ok: true, card: updated });
        }

        if (!subAction && req.method === "DELETE") {
          const removed = store.deleteCard(cardId);
          if (!removed) return json({ ok: false, message: "Card not found" }, 404);
          broadcast("card:deleted", { id: cardId });
          return json({ ok: true });
        }

        if (subAction === "spec" && req.method === "POST") {
          const body = (await req.json()) as {
            specMarkdown: string;
            checklist?: string[];
            todoState?: TodoMicroState;
            assignee?: { provider: AgentProvider; displayName: string };
            workspace?: { branch?: string; herdrTerminalId?: string; repoPath?: string };
          };
          const res = store.draftSpec(cardId, body);
          if (!res.ok) return json(res, 422);
          broadcast("card:updated", res.card);
          return json({ ok: true, card: res.card });
        }

        if (subAction === "transition" && req.method === "POST") {
          const body = (await req.json()) as {
            targetColumn: LumiColumn;
            actor?: "human" | "agent";
            lumiQuote?: string;
          };
          const res = store.transitionColumn(
            cardId,
            body.targetColumn,
            body.actor ?? "human",
            { lumiQuote: body.lumiQuote },
          );
          if (!res.ok) return json(res, 422);
          broadcast("card:transitioned", res.card);
          return json({ ok: true, card: res.card });
        }

        if (subAction === "evidence" && req.method === "POST") {
          const contentType = req.headers.get("content-type") ?? "";
          try {
            let updated;
            let autoSubmitVerify = false;
            let actor: "human" | "agent" = "human";

            if (contentType.includes("multipart/form-data")) {
              const form = await req.formData();
              const file = form.get("file");
              if (!(file instanceof File)) {
                return json(
                  { ok: false, code: "FILE_REQUIRED", message: "请上传截图或视频文件" },
                  400,
                );
              }
              const caption = String(form.get("caption") ?? file.name);
              const reproduceCommand = form.get("reproduceCommand")
                ? String(form.get("reproduceCommand"))
                : undefined;
              autoSubmitVerify = form.get("autoSubmitVerify") === "true";
              const bytes = new Uint8Array(await file.arrayBuffer());
              updated = store.attachEvidenceFromBytes(cardId, {
                filename: file.name,
                bytes,
                mimeType: file.type,
                caption,
                reproduceCommand,
                capturedBy: "human",
              });
            } else {
              const body = (await req.json()) as {
                filePath: string;
                caption: string;
                reproduceCommand?: string;
                capturedBy?: AgentProvider;
                autoSubmitVerify?: boolean;
              };
              autoSubmitVerify = Boolean(body.autoSubmitVerify);
              actor = body.capturedBy && body.capturedBy !== "human" ? "agent" : "human";
              updated = store.attachEvidenceFromFile(cardId, {
                filePath: body.filePath,
                caption: body.caption,
                reproduceCommand: body.reproduceCommand,
                capturedBy: body.capturedBy,
              });
            }

            if (autoSubmitVerify && updated.column !== "verify") {
              const tr = store.transitionColumn(updated.id, "verify", actor);
              if (tr.ok) updated = tr.card;
            }

            broadcast("card:updated", updated);
            return json({ ok: true, card: updated });
          } catch (err) {
            return json(
              {
                ok: false,
                code: "EVIDENCE_ERROR",
                message: err instanceof Error ? err.message : String(err),
              },
              400,
            );
          }
        }

        if (subAction === "reject" && req.method === "POST") {
          const body = (await req.json()) as {
            reason: string;
            videoTimestampSec?: number;
          };
          const updated = store.rejectVerification(cardId, {
            reason: body.reason || "视觉细节需微调，请按时间码复现修复",
            videoTimestampSec: body.videoTimestampSec,
          });
          if (!updated) return json({ ok: false, message: "Card not found" }, 404);
          broadcast("card:rejected", updated);
          return json({ ok: true, card: updated });
        }
      }

      // ─── Media Streaming with HTTP 206 Partial Content (for HTML5 <video> Scrubbing!) ───
      if (pathname.startsWith("/api/v1/media/") && req.method === "GET") {
        const rel = decodeURIComponent(pathname.slice("/api/v1/media/".length));
        const abs = store.resolveMediaPath(rel);
        if (!abs) return new Response("Not Found", { status: 404, headers: CORS_HEADERS });

        const bunFile = Bun.file(abs);
        const total = bunFile.size;
        const range = req.headers.get("range");

        if (range) {
          const match = range.match(/bytes=(\d+)-(\d*)/);
          if (match) {
            const start = Number.parseInt(match[1]!, 10);
            const end = match[2]
              ? Math.min(total - 1, Number.parseInt(match[2], 10))
              : total - 1;
            if (start < total && start <= end) {
              return new Response(bunFile.slice(start, end + 1), {
                status: 206,
                headers: {
                  ...CORS_HEADERS,
                  "Content-Type": bunFile.type || "application/octet-stream",
                  "Accept-Ranges": "bytes",
                  "Content-Range": `bytes ${start}-${end}/${total}`,
                  "Content-Length": String(end - start + 1),
                },
              });
            }
          }
        }

        return new Response(bunFile, {
          status: 200,
          headers: {
            ...CORS_HEADERS,
            "Content-Type": bunFile.type || "application/octet-stream",
            "Accept-Ranges": "bytes",
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      }

      // ─── Herdr Runtime Endpoints ───
      if (pathname === "/api/v1/herdr/status" && req.method === "GET") {
        return json({ ok: true, ...(await getHerdrRuntimeStatus()) });
      }

      if (pathname === "/api/v1/herdr/focus" && req.method === "POST") {
        const body = (await req.json()) as { terminalId: string };
        const res = await focusHerdrTerminal(body.terminalId);
        return json(res, res.ok ? 200 : 422);
      }

      if (pathname === "/api/v1/herdr/dispatch" && req.method === "POST") {
        const body = (await req.json()) as {
          cardId: string;
          agent?: "claude" | "codex";
        };
        const card = store.getCard(body.cardId);
        if (!card) return json({ ok: false, error: "Card not found" }, 404);

        const agentBin = body.agent === "codex" ? ["codex"] : ["claude"];
        const prompt = `Implement Lumi Card ${card.code ?? card.id}: ${card.title}\n\nSpec:\n${card.specMarkdown ?? card.summary ?? ""}\n\nWhen finished, attach a real E2E screenshot or screen recording via Lumi MCP (lumi_submit_for_verification) or 'lumi verify'.`;
        const dispatched = await dispatchCardToHerdr({
          title: `${card.code ?? ""} ${card.title}`.trim(),
          agentCmd: agentBin,
          taskPrompt: prompt,
        });

        if (dispatched.ok) {
          const updated = store.updateCard(card.id, {
            todoState: "building",
            assignee: {
              provider: body.agent === "codex" ? "codex" : "claude",
              displayName: body.agent === "codex" ? "Codex" : "Claude Code",
            },
            workspace: {
              herdrTerminalId: dispatched.terminal ?? card.workspace?.herdrTerminalId,
              herdrTabId: dispatched.tab ?? card.workspace?.herdrTabId,
            },
          });
          broadcast("card:updated", updated);
        }
        return json(dispatched, dispatched.ok ? 200 : 422);
      }

      // ─── Multica Sync Endpoints ───
      if (pathname === "/api/v1/multica/config" && req.method === "PUT") {
        const body = (await req.json()) as {
          enabled?: boolean;
          baseUrl: string;
          workspaceId: string;
          apiToken?: string;
        };
        const prev = store.getConfig().multica;
        const saved = store.updateConfig({
          multica: {
            enabled: body.enabled ?? true,
            baseUrl: body.baseUrl.trim(),
            workspaceId: body.workspaceId.trim() || "default",
            apiToken: body.apiToken?.trim() || prev?.apiToken,
            lastSyncedAt: prev?.lastSyncedAt,
          },
        });
        return json({
          ok: true,
          multica: {
            enabled: saved.multica?.enabled,
            baseUrl: saved.multica?.baseUrl,
            workspaceId: saved.multica?.workspaceId,
            hasToken: Boolean(saved.multica?.apiToken),
          },
        });
      }

      if (pathname === "/api/v1/multica/sync" && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const res = await syncWithMultica(store, body);
        if (res.ok) broadcast("board:updated");
        return json(res, res.ok ? 200 : 422);
      }

      // ─── Production Static Studio Hosting (`apps/web/dist`) ───
      if (fs.existsSync(webDistDir)) {
        const candidate = path.resolve(
          webDistDir,
          pathname === "/" ? "index.html" : pathname.slice(1),
        );
        if (
          candidate.startsWith(path.resolve(webDistDir)) &&
          fs.existsSync(candidate) &&
          fs.statSync(candidate).isFile()
        ) {
          return new Response(Bun.file(candidate));
        }
        const indexHtml = path.join(webDistDir, "index.html");
        if (fs.existsSync(indexHtml)) {
          return new Response(Bun.file(indexHtml));
        }
      }

      return json({ ok: false, error: "Route not found" }, 404);
    },
    websocket: {
      open(ws) {
        wsClients.add(ws);
        ws.send(
          JSON.stringify({
            event: "connected",
            stats: store.getStats(),
            ts: new Date().toISOString(),
          }),
        );
      },
      close(ws) {
        wsClients.delete(ws);
      },
      message() {
        // Client pings / no-op
      },
    },
  });

  return {
    server,
    store,
    port: server.port,
    url: `http://${hostname}:${server.port}`,
    stop: () => {
      watcher.close();
      server.stop(true);
    },
  };
}
