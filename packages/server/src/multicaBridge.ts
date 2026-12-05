import type { LumiStore, MulticaSyncConfig } from "@lumi-board/core";

interface MulticaIssuePayload {
  id: string;
  identifier?: string;
  title: string;
  description?: string;
  status: string;
  updatedAt?: string;
}

export interface MulticaSyncResult {
  ok: boolean;
  imported: number;
  updated: number;
  pushed: number;
  message: string;
}

/**
 * Bi-directional synchronization bridge with Multica (`multica-ai/multica`).
 * - Keeps Column 1 (`idea`) strictly private on local disk.
 * - Pulls remote Multica Issues into `todo`, mapping `in_progress` -> `building` and `blocked` -> `blocked`.
 * - Enforces Lumi's visual PoW Gate even for Multica `in_review` issues: never enters `verify` without visual proof!
 */
export async function syncWithMultica(
  store: LumiStore,
  overrideConfig?: Partial<MulticaSyncConfig>,
): Promise<MulticaSyncResult> {
  const currentCfg = store.getConfig().multica;
  const cfg: MulticaSyncConfig = {
    enabled: overrideConfig?.enabled ?? currentCfg?.enabled ?? false,
    baseUrl: (
      overrideConfig?.baseUrl ??
      currentCfg?.baseUrl ??
      ""
    ).replace(/\/+$/, ""),
    workspaceId:
      overrideConfig?.workspaceId ?? currentCfg?.workspaceId ?? "default",
    apiToken: overrideConfig?.apiToken ?? currentCfg?.apiToken,
  };

  if (!cfg.baseUrl) {
    return {
      ok: false,
      imported: 0,
      updated: 0,
      pushed: 0,
      message: "请先配置 Multica 服务地址（如 http://127.0.0.1:8080 或团队实例 URL）",
    };
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (cfg.apiToken) {
    headers.Authorization = `Bearer ${cfg.apiToken}`;
  }

  let remoteIssues: MulticaIssuePayload[] = [];
  try {
    const endpoint = `${cfg.baseUrl}/api/workspaces/${encodeURIComponent(cfg.workspaceId)}/issues`;
    const res = await fetch(endpoint, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return {
        ok: false,
        imported: 0,
        updated: 0,
        pushed: 0,
        message: `Multica 服务响应异常 (HTTP ${res.status})`,
      };
    }
    const data = (await res.json()) as
      | MulticaIssuePayload[]
      | { issues?: MulticaIssuePayload[] };
    remoteIssues = Array.isArray(data) ? data : (data.issues ?? []);
  } catch (err) {
    return {
      ok: false,
      imported: 0,
      updated: 0,
      pushed: 0,
      message: `无法连接 Multica 实例 (${cfg.baseUrl}): ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  let imported = 0;
  let updated = 0;
  let pushed = 0;
  const now = new Date().toISOString();

  const localCards = store.listCards({ includeIcebox: true });
  const byMulticaId = new Map(
    localCards
      .filter((c) => c.externalSync?.multica?.issueId)
      .map((c) => [c.externalSync!.multica!.issueId, c]),
  );

  for (const issue of remoteIssues) {
    const issueKey = issue.identifier ?? issue.id;
    const existing = byMulticaId.get(issueKey);
    const statusNorm = issue.status.toLowerCase();
    const mappedTodoState =
      statusNorm.includes("block")
        ? "blocked"
        : statusNorm.includes("progress") || statusNorm.includes("run")
          ? "building"
          : "ready";

    if (!existing) {
      const created = store.createIdea({
        title: issue.title,
        summary: issue.description ?? `Synced from Multica Issue ${issueKey}`,
        sourceNote: `Multica · ${issueKey}`,
        tags: ["multica"],
      });
      store.draftSpec(created.id, {
        specMarkdown:
          issue.description && issue.description.trim().length >= 10
            ? issue.description
            : `Synced from Multica Issue ${issueKey}: ${issue.title}`,
        todoState: mappedTodoState,
        assignee: { provider: "multica", displayName: "Multica Agent" },
      });
      store.updateCard(created.id, {
        externalSync: {
          multica: {
            workspaceId: cfg.workspaceId,
            issueId: issueKey,
            remoteStatus: issue.status,
            lastSyncedAt: now,
          },
        },
      });
      imported += 1;
    } else {
      store.updateCard(existing.id, {
        todoState:
          existing.column === "todo" ? mappedTodoState : existing.todoState,
        externalSync: {
          multica: {
            workspaceId: cfg.workspaceId,
            issueId: issueKey,
            remoteStatus: issue.status,
            lastSyncedAt: now,
          },
        },
      });
      updated += 1;
    }
  }

  // Push verified local Multica cards that reached Done
  for (const card of localCards) {
    const m = card.externalSync?.multica;
    if (!m || card.column !== "done" || m.remoteStatus === "done") continue;
    try {
      const patchUrl = `${cfg.baseUrl}/api/workspaces/${encodeURIComponent(m.workspaceId)}/issues/${encodeURIComponent(m.issueId)}`;
      const res = await fetch(patchUrl, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ status: "done" }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        store.updateCard(card.id, {
          externalSync: {
            multica: { ...m, remoteStatus: "done", lastSyncedAt: now },
          },
        });
        pushed += 1;
      }
    } catch {
      // Best-effort remote push
    }
  }

  store.updateConfig({
    multica: { ...cfg, enabled: true, lastSyncedAt: now },
  });

  return {
    ok: true,
    imported,
    updated,
    pushed,
    message: `Multica 同步完成：新增 ${imported} 项，更新 ${updated} 项，回写完结 ${pushed} 项`,
  };
}
