import type {
  AgentProvider,
  LumiCard,
  LumiColumn,
  TodoMicroState,
} from "@lumi-board/schema";

export interface BoardStatsDTO {
  counts: Record<LumiColumn, number>;
  verifiedCount: number;
  avgCycleMinutes: number;
  byAgent: Record<string, number>;
}

export interface MulticaStatusDTO {
  enabled: boolean;
  baseUrl: string;
  workspaceId: string;
  hasToken: boolean;
  lastSyncedAt?: string;
}

export interface BoardSnapshotDTO {
  ok: boolean;
  cards: LumiCard[];
  stats: BoardStatsDTO;
  dataDir: string;
  multica: MulticaStatusDTO | null;
}

const API_BASE =
  (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_LUMI_API ?? "";

export function resolveMediaUrl(uri: string): string {
  if (uri.startsWith("http://") || uri.startsWith("https://")) return uri;
  return `${API_BASE}${uri.startsWith("/") ? uri : `/${uri}`}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.message || data.error || `HTTP ${res.status}`) as Error & {
      code?: string;
    };
    err.code = data.code;
    throw err;
  }
  return data as T;
}

export const lumiApi = {
  fetchBoard(params?: { q?: string; agent?: string; includeIcebox?: boolean }) {
    const sp = new URLSearchParams();
    if (params?.q) sp.set("q", params.q);
    if (params?.agent && params.agent !== "all") sp.set("agent", params.agent);
    if (params?.includeIcebox) sp.set("includeIcebox", "1");
    const qs = sp.toString();
    return request<BoardSnapshotDTO>(`/api/v1/board${qs ? `?${qs}` : ""}`);
  },

  createIdea(input: {
    title: string;
    summary?: string;
    sourceNote?: string;
    tags?: string[];
  }) {
    return request<{ ok: true; card: LumiCard }>("/api/v1/cards", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  draftSpec(
    cardId: string,
    input: {
      specMarkdown: string;
      checklist?: string[];
      todoState?: TodoMicroState;
      assignee?: { provider: AgentProvider; displayName: string };
      workspace?: { branch?: string; herdrTerminalId?: string };
    },
  ) {
    return request<{ ok: true; card: LumiCard }>(`/api/v1/cards/${cardId}/spec`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateCard(cardId: string, patch: Partial<LumiCard>) {
    return request<{ ok: true; card: LumiCard }>(`/api/v1/cards/${cardId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  },

  deleteCard(cardId: string) {
    return request<{ ok: true }>(`/api/v1/cards/${cardId}`, {
      method: "DELETE",
    });
  },

  transitionColumn(
    cardId: string,
    targetColumn: LumiColumn,
    actor: "human" | "agent" = "human",
  ) {
    return request<{ ok: true; card: LumiCard }>(
      `/api/v1/cards/${cardId}/transition`,
      {
        method: "POST",
        body: JSON.stringify({ targetColumn, actor }),
      },
    );
  },

  uploadEvidence(
    cardId: string,
    file: File,
    options?: {
      caption?: string;
      reproduceCommand?: string;
      autoSubmitVerify?: boolean;
    },
  ) {
    const form = new FormData();
    form.append("file", file);
    if (options?.caption) form.append("caption", options.caption);
    if (options?.reproduceCommand) {
      form.append("reproduceCommand", options.reproduceCommand);
    }
    if (options?.autoSubmitVerify) {
      form.append("autoSubmitVerify", "true");
    }
    return request<{ ok: true; card: LumiCard }>(
      `/api/v1/cards/${cardId}/evidence`,
      {
        method: "POST",
        body: form,
      },
    );
  },

  rejectCard(
    cardId: string,
    input: { reason: string; videoTimestampSec?: number },
  ) {
    return request<{ ok: true; card: LumiCard }>(
      `/api/v1/cards/${cardId}/reject`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  },

  focusHerdr(terminalId: string) {
    return request<{ ok: boolean; error?: string }>("/api/v1/herdr/focus", {
      method: "POST",
      body: JSON.stringify({ terminalId }),
    });
  },

  dispatchHerdr(cardId: string, agent: "claude" | "codex") {
    return request<{ ok: boolean; terminal?: string; error?: string }>(
      "/api/v1/herdr/dispatch",
      {
        method: "POST",
        body: JSON.stringify({ cardId, agent }),
      },
    );
  },

  saveMulticaConfig(input: {
    enabled: boolean;
    baseUrl: string;
    workspaceId: string;
    apiToken?: string;
  }) {
    return request<{ ok: true; multica: MulticaStatusDTO }>(
      "/api/v1/multica/config",
      {
        method: "PUT",
        body: JSON.stringify(input),
      },
    );
  },

  syncMultica() {
    return request<{
      ok: boolean;
      imported: number;
      updated: number;
      pushed: number;
      message: string;
    }>("/api/v1/multica/sync", {
      method: "POST",
      body: JSON.stringify({}),
    });
  },
};

export function connectBoardWebSocket(onUpdate: () => void): () => void {
  let ws: WebSocket | null = null;
  let closed = false;
  let retryTimer: number | null = null;

  const connect = () => {
    if (closed) return;
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = API_BASE
      ? `${API_BASE.replace(/^http/, "ws")}/ws`
      : `${proto}//${window.location.host}/ws`;
    ws = new WebSocket(wsUrl);
    ws.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as { event?: string };
        if (parsed.event && parsed.event !== "connected") {
          onUpdate();
        }
      } catch {
        onUpdate();
      }
    };
    ws.onclose = () => {
      if (!closed) {
        retryTimer = window.setTimeout(connect, 1800);
      }
    };
  };

  connect();
  return () => {
    closed = true;
    if (retryTimer) window.clearTimeout(retryTimer);
    ws?.close();
  };
}
