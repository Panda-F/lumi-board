import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  Archive,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Command,
  CornerDownLeft,
  FolderGit2,
  Layers,
  Moon,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Trophy,
  Upload,
  X,
} from "lucide-react";
import type {
  AgentProvider,
  LumiCard,
  LumiColumn,
  TodoMicroState,
} from "@lumi-board/schema";
import {
  type BoardStatsDTO,
  connectBoardWebSocket,
  lumiApi,
  type MulticaStatusDTO,
} from "./lib/api";
import { formatTimecode, ViewportPreview } from "./components/ViewportPreview";

/**
 * 120Hz Physics Spring Matrix (docs/DESIGN_SYSTEM.md §5.1)
 */
const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 600,
  damping: 44,
  mass: 0.8,
};
const SPRING_SPATIAL = {
  type: "spring" as const,
  stiffness: 420,
  damping: 34,
  mass: 0.9,
};
const SPRING_MUSE = {
  type: "spring" as const,
  stiffness: 280,
  damping: 22,
  mass: 1.0,
};

type LumiMood = "idea" | "todo" | "verify" | "done" | "gate_reject";

const MOOD_META: Record<LumiMood, { img: string; tag: string; line: string }> =
  {
    idea: {
      img: "/mascot/lumi-state-idea.png",
      tag: "书记待命",
      line: "按 N 随时记录原始脑洞，点击「孵化方案」推进至施工队列。",
    },
    todo: {
      img: "/mascot/lumi-state-todo.png",
      tag: "千花侦探巡检",
      line: "实时同步本地 Markdown 与智能体进度，点击终端徽章直达 Herdr。",
    },
    verify: {
      img: "/mascot/lumi-state-verify.png",
      tag: "端到端验货官",
      line: "悬停视窗即可逐帧刮擦实机截图或录屏，核验无误再盖章归档。",
    },
    done: {
      img: "/mascot/lumi-state-done.png",
      tag: "交付达成",
      line: "已铸造典藏铭牌收入荣誉墙！今晚奖励一碗特浓叉烧拉面。",
    },
    gate_reject: {
      img: "/mascot/lumi-state-verify.png",
      tag: "门禁拦截 · ハリセン",
      line: "驳回提测：缺少实机截图或录屏证据！拖入图片/视频后即可进入待检验。",
    },
  };

const AGENT_OPTIONS: Array<{
  provider: AgentProvider;
  label: string;
  dot: string;
}> = [
  { provider: "codex", label: "Codex", dot: "bg-emerald-500" },
  { provider: "claude", label: "Claude Code", dot: "bg-amber-600" },
  { provider: "agy", label: "Antigravity", dot: "bg-blue-500" },
  { provider: "openclaw", label: "OpenClaw", dot: "bg-pink-500" },
  { provider: "multica", label: "Multica", dot: "bg-indigo-500" },
  { provider: "human", label: "Human", dot: "bg-zinc-500" },
];

function agentDot(provider?: string): string {
  return (
    AGENT_OPTIONS.find((a) => a.provider === provider)?.dot ?? "bg-zinc-400"
  );
}

function shortDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getMonth() + 1).padStart(2, "0")}.${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

const EditionPlaque: React.FC<{
  card: LumiCard;
  onSelect: (card: LumiCard) => void;
}> = ({ card, onSelect }) => {
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);

  return (
    <motion.div
      layout
      layoutId={`card-${card.id}`}
      transition={SPRING_SPATIAL}
      onClick={() => onSelect(card)}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setSpot({ x: e.clientX - r.left, y: e.clientY - r.top });
      }}
      onMouseLeave={() => setSpot(null)}
      className="lumi-card group relative cursor-pointer overflow-hidden rounded-[10px] p-3"
    >
      {spot && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: `radial-gradient(220px circle at ${spot.x}px ${spot.y}px, rgba(255,255,255,0.09), transparent 70%)`,
          }}
        />
      )}

      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono-code text-[10.5px] font-medium tracking-tight text-[var(--ink-tertiary)]">
          EDITION {card.trophy?.editionNumber ?? "#001"}
        </span>
        <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-600 dark:text-emerald-400">
          <Check className="h-3 w-3 stroke-[2.4]" />
          Verified {shortDate(card.trophy?.verifiedAt ?? card.updatedAt)}
        </span>
      </div>

      {card.verification.evidence.length > 0 && (
        <div className="mb-2.5">
          <ViewportPreview evidence={card.verification.evidence} compact />
        </div>
      )}

      <h3 className="line-clamp-2 text-[13px] leading-[1.42] font-medium tracking-[-0.008em] text-[var(--ink-primary)]">
        {card.title}
      </h3>

      {card.trophy?.lumiQuote && (
        <p className="mt-1 line-clamp-1 text-[11.5px] text-[var(--ink-secondary)]">
          “{card.trophy.lumiQuote}”
        </p>
      )}

      <div className="mt-2.5 flex items-center justify-between border-t border-[var(--hairline)] pt-2 text-[11px] text-[var(--ink-tertiary)]">
        <div className="flex items-center gap-1.5">
          <span
            className={`h-1.5 w-1.5 rounded-full ${agentDot(
              card.assignee?.provider,
            )}`}
          />
          <span>{card.assignee?.displayName ?? "Human + AI"}</span>
        </div>
        <span className="font-mono-code">
          {card.trophy?.metrics?.cycleTimeMinutes ?? 30}m cycle
        </span>
      </div>
    </motion.div>
  );
};

export const App: React.FC = () => {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("theme") === "dark";
  });
  const [viewMode, setViewMode] = useState<"board" | "bento" | "icebox">(
    "board",
  );
  const [cards, setCards] = useState<LumiCard[]>([]);
  const [stats, setStats] = useState<BoardStatsDTO | null>(null);
  const [dataDir, setDataDir] = useState<string>("~/.lumi");
  const [online, setOnline] = useState<boolean>(true);
  const [toast, setToast] = useState<string | null>(null);

  const [mood, setMood] = useState<LumiMood>("todo");
  const [podOpen, setPodOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("pod") === "open";
  });
  const [rejectedCardId, setRejectedCardId] = useState<string | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);

  // Modals & Drawers
  const [newIdeaOpen, setNewIdeaOpen] = useState(false);
  const [newIdeaTitle, setNewIdeaTitle] = useState("");
  const [newIdeaSummary, setNewIdeaSummary] = useState("");

  const [specDraftCard, setSpecDraftCard] = useState<LumiCard | null>(null);
  const [specText, setSpecText] = useState("");
  const [specChecklistRaw, setSpecChecklistRaw] = useState("");
  const [specAgent, setSpecAgent] = useState<AgentProvider>("codex");
  const [specBranch, setSpecBranch] = useState("");
  const [specPane, setSpecPane] = useState("");

  const [inspectingCard, setInspectingCard] = useState<LumiCard | null>(null);
  const [inspectIdx, setInspectIdx] = useState(0);
  const [pinnedVideoSec, setPinnedVideoSec] = useState<number>(0);
  const [reworkNote, setReworkNote] = useState("");

  const [multicaOpen, setMulticaOpen] = useState(false);
  const [multicaStatus, setMulticaStatus] = useState<MulticaStatusDTO | null>(
    null,
  );
  const [multicaUrl, setMulticaUrl] = useState("");
  const [multicaWs, setMulticaWs] = useState("default");
  const [multicaToken, setMulticaToken] = useState("");
  const [syncingMultica, setSyncingMultica] = useState(false);

  const [cmdOpen, setCmdOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [agentFilter, setAgentFilter] = useState<string>("all");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetRef = useRef<{
    cardId: string;
    autoSubmitVerify: boolean;
  } | null>(null);

  const showNotice = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const loadBoard = useCallback(async () => {
    try {
      const snap = await lumiApi.fetchBoard({
        q: searchQuery || undefined,
        agent: agentFilter,
        includeIcebox: true,
      });
      setCards(snap.cards);
      setStats(snap.stats);
      setDataDir(snap.dataDir);
      setMulticaStatus(snap.multica);
      if (snap.multica) {
        setMulticaUrl((u) => u || snap.multica!.baseUrl);
        setMulticaWs((w) =>
          w === "default" && snap.multica!.workspaceId
            ? snap.multica!.workspaceId
            : w,
        );
      }
      setOnline(true);
      setInspectingCard((curr) =>
        curr ? (snap.cards.find((c) => c.id === curr.id) ?? null) : null,
      );
    } catch {
      setOnline(false);
    }
  }, [searchQuery, agentFilter]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  useEffect(() => {
    return connectBoardWebSocket(() => {
      loadBoard();
    });
  }, [loadBoard]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (
        e.key.toLowerCase() === "n" &&
        !cmdOpen &&
        !inspectingCard &&
        !specDraftCard &&
        !multicaOpen &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setViewMode("board");
        setNewIdeaOpen(true);
        setMood("idea");
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setInspectingCard(null);
        setSpecDraftCard(null);
        setMulticaOpen(false);
        setPodOpen(false);
        setNewIdeaOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cmdOpen, inspectingCard, specDraftCard, multicaOpen]);

  const byCol = (col: LumiColumn) => cards.filter((c) => c.column === col);

  // 1. Create Idea
  const handleAddIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIdeaTitle.trim()) return;
    try {
      const { card } = await lumiApi.createIdea({
        title: newIdeaTitle.trim(),
        summary: newIdeaSummary.trim() || undefined,
        sourceNote: "Studio · N",
      });
      setNewIdeaTitle("");
      setNewIdeaSummary("");
      setNewIdeaOpen(false);
      setMood("idea");
      await loadBoard();
      showNotice(`已记录灵感 ${card.code}`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "创建失败");
    }
  };

  // 2. Open Spec Incubator Modal
  const openSpecModal = (card: LumiCard) => {
    setSpecDraftCard(card);
    setSpecText(
      card.specMarkdown ??
        `1. 明确 ${card.title} 的输入输出与边界条件\n2. 完成核心代码实现并通过类型检查\n3. 采集实机截图或端到端录屏提交待检验`,
    );
    setSpecChecklistRaw(
      card.verification.checklist.length > 0
        ? card.verification.checklist.map((i) => i.label).join("\n")
        : "核心交互与边界条件自测通过\n附带真实截图或 E2E 录屏验证",
    );
    setSpecAgent(card.assignee?.provider ?? "codex");
    setSpecBranch(
      card.workspace?.branch ??
        `feat/${(card.code ?? "task").toLowerCase()}`,
    );
    setSpecPane(card.workspace?.herdrTerminalId ?? "");
  };

  const handleConfirmSpec = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!specDraftCard) return;
    const agentMeta = AGENT_OPTIONS.find((a) => a.provider === specAgent);
    const checklist = specChecklistRaw
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await lumiApi.draftSpec(specDraftCard.id, {
        specMarkdown: specText,
        checklist,
        todoState: "ready",
        assignee: {
          provider: specAgent,
          displayName: agentMeta?.label ?? specAgent,
        },
        workspace: {
          branch: specBranch.trim() || undefined,
          herdrTerminalId: specPane.trim() || undefined,
        },
      });
      setSpecDraftCard(null);
      setMood("todo");
      await loadBoard();
      showNotice("方案已就绪并推入 TODO 列");
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "保存方案失败");
    }
  };

  // 3. Cycle TODO Micro-State (Ready -> Building -> Blocked)
  const handleCycleTodoState = async (card: LumiCard) => {
    const order: TodoMicroState[] = ["ready", "building", "blocked"];
    const next =
      order[(order.indexOf(card.todoState ?? "ready") + 1) % order.length]!;
    await lumiApi.updateCard(card.id, { todoState: next });
    await loadBoard();
  };

  // 4. Upload E2E Screenshot / Video & Optional Auto-Verify
  const handleUploadMedia = async (
    cardId: string,
    file: File,
    autoSubmitVerify: boolean,
  ) => {
    try {
      await lumiApi.uploadEvidence(cardId, file, {
        caption: `${file.name} · 实机验证产物`,
        autoSubmitVerify,
      });
      setMood("verify");
      setPodOpen(false);
      await loadBoard();
      showNotice(
        autoSubmitVerify
          ? "已归档视觉证据并推入「待检验」列"
          : "已追加新的端到端验证媒体",
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "上传证据失败");
    }
  };

  const triggerFilePicker = (cardId: string, autoSubmitVerify: boolean) => {
    uploadTargetRef.current = { cardId, autoSubmitVerify };
    fileInputRef.current?.click();
  };

  // 5. Attempt TODO -> Verify (Server + Schema Enforced PoW Gate!)
  const handleTrySubmitVerify = async (card: LumiCard) => {
    try {
      await lumiApi.transitionColumn(card.id, "verify", "agent");
      setMood("verify");
      await loadBoard();
      showNotice(`${card.code ?? ""} 已进入待检验队列`);
    } catch (err) {
      setRejectedCardId(card.id);
      setMood("gate_reject");
      setPodOpen(true);
      window.setTimeout(() => setRejectedCardId(null), 540);
      showNotice(
        err instanceof Error ? err.message : "缺少截图或录屏证据，提测被拦截",
      );
    }
  };

  // 6. Approve Verify -> Done (Human Sign-off)
  const handleApproveDone = async (card: LumiCard) => {
    try {
      const { card: minted } = await lumiApi.transitionColumn(
        card.id,
        "done",
        "human",
      );
      setInspectingCard(null);
      setMood("done");
      await loadBoard();
      showNotice(
        `已盖章铸造 ${minted.trophy?.editionNumber ?? ""} 入驻荣誉墙`,
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "验收操作失败");
    }
  };

  // 7. Frame-Pinned Reject Verify -> TODO
  const handleRejectToAgent = async (card: LumiCard) => {
    const hasVideo = card.verification.evidence.some((e) => e.kind === "video");
    try {
      await lumiApi.rejectCard(card.id, {
        reason:
          reworkNote.trim() || "视觉交互细节需微调，请根据标记位置复现修复",
        videoTimestampSec: hasVideo ? pinnedVideoSec : undefined,
      });
      setReworkNote("");
      setInspectingCard(null);
      setMood("todo");
      await loadBoard();
      showNotice(`已带帧批注打回 ${card.code ?? ""} 至施工队列`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "打回操作失败");
    }
  };

  // 8. Toggle Checklist Item
  const handleToggleChecklist = async (card: LumiCard, idx: number) => {
    const nextList = card.verification.checklist.map((item, i) =>
      i === idx ? { ...item, passed: !item.passed } : item,
    );
    await lumiApi.updateCard(card.id, {
      verification: { ...card.verification, checklist: nextList },
    });
    await loadBoard();
  };

  // 9. Focus or Dispatch Herdr Terminal
  const handleFocusHerdr = async (terminalId: string) => {
    try {
      await lumiApi.focusHerdr(terminalId);
      showNotice(`已聚焦 Herdr 终端 ${terminalId}`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "聚焦 Herdr 失败");
    }
  };

  const handleDispatchHerdr = async (card: LumiCard) => {
    try {
      const agent = card.assignee?.provider === "codex" ? "codex" : "claude";
      const res = await lumiApi.dispatchHerdr(card.id, agent);
      await loadBoard();
      showNotice(
        `已在 Herdr 新建智能体终端 ${res.terminal ?? ""} 开始执行 ${card.code ?? ""}`,
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "Herdr 派单失败");
    }
  };

  // 10. Save & Trigger Multica Sync
  const handleMulticaSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncingMultica(true);
    try {
      await lumiApi.saveMulticaConfig({
        enabled: true,
        baseUrl: multicaUrl,
        workspaceId: multicaWs || "default",
        apiToken: multicaToken || undefined,
      });
      const res = await lumiApi.syncMultica();
      showNotice(res.message);
      setMulticaOpen(false);
      await loadBoard();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "Multica 同步失败");
    } finally {
      setSyncingMultica(false);
    }
  };

  const activeMood = MOOD_META[mood];

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      {/* Hidden File Input for Screenshot / Video E2E Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const target = uploadTargetRef.current;
          if (file && target) {
            handleUploadMedia(target.cardId, file, target.autoSubmitVerify);
          }
          e.currentTarget.value = "";
        }}
      />

      {/* ─── Top Studio Chrome Bar (48px) ─── */}
      <header className="lumi-glass z-30 flex h-12 shrink-0 items-center justify-between border-b border-[var(--hairline)] px-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-[7px] bg-zinc-900 text-[11px] font-semibold text-white shadow-xs dark:bg-white dark:text-zinc-950">
              L
            </div>
            <span className="text-[13.5px] font-semibold tracking-[-0.015em]">
              Lumi Board
            </span>
            <span className="font-mono-code rounded bg-black/[0.045] px-1.5 py-0.5 text-[10.5px] text-[var(--ink-tertiary)] dark:bg-white/[0.07]">
              v1.0
            </span>
          </div>

          <div className="hidden h-3.5 w-[1px] bg-[var(--hairline)] md:block" />

          <div className="hidden items-center gap-1.5 text-[11.5px] text-[var(--ink-secondary)] lg:flex">
            <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  online ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {online ? "MCP · Live Vault" : "Offline"}
            </span>
            <span className="text-[var(--ink-tertiary)]">·</span>
            <span className="font-mono-code inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px]">
              <Terminal className="h-3 w-3 text-[var(--ink-tertiary)]" />
              Herdr GPUI
            </span>
            <span className="text-[var(--ink-tertiary)]">·</span>
            <button
              onClick={() => setMulticaOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-[11px] transition hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
            >
              <Layers className="h-3 w-3 text-[var(--ink-tertiary)]" />
              {multicaStatus?.enabled ? "Multica Connected" : "Multica Sync"}
            </button>
          </div>
        </div>

        {/* Center: View Switcher & Search */}
        <div className="flex items-center gap-2">
          <LayoutGroup id="top-view-tabs">
            <div className="flex items-center rounded-[8px] bg-black/[0.045] p-0.5 dark:bg-white/[0.06]">
              {(
                [
                  { key: "board", label: "四列看板" },
                  { key: "bento", label: "荣誉展柜" },
                  { key: "icebox", label: `冰封舱 (${byCol("icebox").length})` },
                ] as const
              ).map((tab) => {
                const active = viewMode === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => {
                      setViewMode(tab.key);
                      if (tab.key === "bento") setMood("done");
                    }}
                    className={`relative cursor-pointer rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      active
                        ? "text-[var(--ink-primary)]"
                        : "text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)]"
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="active-view-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-[6px] bg-white shadow-xs dark:bg-[#222630]"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>

          <button
            onClick={() => setCmdOpen(true)}
            className="hidden cursor-pointer items-center gap-2 rounded-[8px] border border-[var(--hairline)] bg-white/60 px-2.5 py-1 text-[12px] text-[var(--ink-tertiary)] transition hover:text-[var(--ink-primary)] sm:flex dark:bg-white/[0.03]"
          >
            <Search className="h-3.5 w-3.5" />
            <span>{searchQuery ? `检索: ${searchQuery}` : "检索或指令..."}</span>
            <kbd className="font-mono-code rounded bg-black/[0.05] px-1 text-[10px] dark:bg-white/[0.08]">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right: Theme + Lumi Pod */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setDark((d) => !d)}
            aria-label="Toggle theme"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] border border-[var(--hairline)] text-[var(--ink-secondary)] transition hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            {dark ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>

          <div className="relative">
            <motion.button
              layout
              transition={SPRING_SNAPPY}
              onClick={() => setPodOpen((v) => !v)}
              className={`flex h-8 cursor-pointer items-center gap-2 rounded-full border pr-3 pl-1 transition ${
                mood === "gate_reject"
                  ? "border-pink-500/45 bg-pink-500/[0.09]"
                  : "border-[var(--hairline)] bg-white/90 hover:border-pink-400/40 dark:bg-[#191C23]"
              }`}
            >
              <div className="relative h-6 w-6 shrink-0 overflow-hidden rounded-full bg-[#F5F5F7] ring-1 ring-black/5 dark:bg-zinc-800 dark:ring-white/10">
                <motion.img
                  key={activeMood.img}
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={SPRING_MUSE}
                  src={activeMood.img}
                  onError={(e) => {
                    e.currentTarget.src = "/mascot/lumi-avatar.png";
                  }}
                  alt="Lumi Secretary"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <span className="max-w-[200px] truncate text-[11.5px] font-medium text-[var(--ink-secondary)]">
                <strong className="mr-1.5 font-semibold text-[var(--ink-primary)]">
                  Lumi
                </strong>
                {activeMood.tag}
              </span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mood === "gate_reject" ? "bg-pink-500" : "bg-emerald-500"
                }`}
              />
            </motion.button>

            <AnimatePresence>
              {podOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute top-10 right-0 z-50 w-[352px] overflow-hidden rounded-[14px] bg-white p-3.5 shadow-[0_20px_48px_-12px_rgba(15,18,24,0.24),0_0_0_1px_rgba(15,18,24,0.08)] dark:bg-[#171A21] dark:shadow-[0_24px_52px_-12px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.08),0_0_0_1px_rgba(0,0,0,0.85)]"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="h-[76px] w-[76px] shrink-0 overflow-hidden rounded-[12px] bg-[#F5F5F7] ring-1 ring-black/6 dark:bg-zinc-800/90 dark:ring-white/10">
                      <img
                        src={activeMood.img}
                        onError={(e) => {
                          e.currentTarget.src = "/mascot/lumi-avatar.png";
                        }}
                        alt="Lumi Chika State"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13px] font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
                          露米 Lumi · 伴侣舱
                        </span>
                        <span className="shrink-0 whitespace-nowrap rounded-full bg-pink-500/10 px-2 py-0.5 text-[10.5px] font-medium text-pink-600 dark:text-pink-300">
                          {activeMood.tag}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[12px] leading-[1.5] text-[var(--ink-secondary)]">
                        {activeMood.line}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-4 gap-1 border-t border-[var(--hairline)] pt-2.5">
                    {(
                      [
                        { k: "idea", l: "想法" },
                        { k: "todo", l: "侦探" },
                        { k: "verify", l: "验货" },
                        { k: "done", l: "拉面" },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.k}
                        onClick={() => setMood(s.k)}
                        className={`cursor-pointer rounded-[6px] py-1 text-[11px] font-medium transition ${
                          mood === s.k
                            ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                            : "text-[var(--ink-tertiary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                        }`}
                      >
                        {s.l}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* ─── Secondary Filter Subbar ─── */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--hairline)] px-4 text-[11.5px]">
        <div className="flex items-center gap-1">
          <span className="mr-1 text-[var(--ink-tertiary)]">Agent 视图:</span>
          {[
            { id: "all", label: "全部" },
            { id: "codex", label: "Codex" },
            { id: "claude", label: "Claude Code" },
            { id: "agy", label: "Antigravity" },
            { id: "openclaw", label: "OpenClaw" },
          ].map((ag) => (
            <button
              key={ag.id}
              onClick={() => setAgentFilter(ag.id)}
              className={`cursor-pointer rounded-md px-2 py-0.5 font-medium transition ${
                agentFilter === ag.id
                  ? "bg-black/[0.06] text-[var(--ink-primary)] dark:bg-white/[0.1]"
                  : "text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)]"
              }`}
            >
              {ag.label}
            </button>
          ))}
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="ml-2 inline-flex cursor-pointer items-center gap-1 rounded bg-pink-500/10 px-2 py-0.5 text-[11px] text-pink-600 dark:text-pink-300"
            >
              清除检索 “{searchQuery}” <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="font-mono-code hidden items-center gap-3 text-[11px] text-[var(--ink-tertiary)] sm:flex">
          <span className="max-w-[260px] truncate">{dataDir}/cards/*.md</span>
          <span>·</span>
          <span>PoW Gate: Active</span>
        </div>
      </div>

      {/* ─── Main Stage ─── */}
      {viewMode === "board" && (
        <LayoutGroup id="lumi-four-columns">
          <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-x-auto p-3.5 md:grid-cols-2 xl:grid-cols-4">
            {/* ═══ COLUMN 1: 想法 (IDEA) ═══ */}
            <section
              onMouseEnter={() => mood !== "gate_reject" && setMood("idea")}
              className="lumi-well flex min-h-0 flex-col rounded-[14px] p-2"
            >
              <div className="flex items-center justify-between px-2 py-1.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-zinc-400 dark:bg-zinc-500" />
                  <h2 className="text-[12.5px] font-semibold tracking-[-0.01em]">
                    想法
                  </h2>
                  <span className="font-mono-code text-[11px] text-[var(--ink-tertiary)]">
                    {byCol("idea").length}
                  </span>
                </div>
                <button
                  onClick={() => setNewIdeaOpen((v) => !v)}
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-[6px] text-[var(--ink-tertiary)] transition hover:bg-black/[0.05] hover:text-[var(--ink-primary)] dark:hover:bg-white/[0.08]"
                  title="新建想法 (N)"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto px-0.5 py-1">
                <AnimatePresence initial={false}>
                  {newIdeaOpen && (
                    <motion.form
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={SPRING_SNAPPY}
                      onSubmit={handleAddIdea}
                      className="lumi-card space-y-2 rounded-[10px] p-2.5"
                    >
                      <input
                        autoFocus
                        value={newIdeaTitle}
                        onChange={(e) => setNewIdeaTitle(e.target.value)}
                        placeholder="输入最原始的想法标题..."
                        className="w-full bg-transparent text-[13px] font-medium outline-none placeholder:text-[var(--ink-tertiary)]"
                      />
                      <textarea
                        rows={2}
                        value={newIdeaSummary}
                        onChange={(e) => setNewIdeaSummary(e.target.value)}
                        placeholder="补充背景或灵感细节（可选）..."
                        className="w-full resize-none bg-transparent text-[12px] text-[var(--ink-secondary)] outline-none placeholder:text-[var(--ink-tertiary)]"
                      />
                      <div className="flex items-center justify-end gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setNewIdeaOpen(false)}
                          className="cursor-pointer rounded px-2 py-0.5 text-[11px] text-[var(--ink-tertiary)]"
                        >
                          取消
                        </button>
                        <button
                          type="submit"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-white dark:bg-white dark:text-zinc-950"
                        >
                          落盘记录 <CornerDownLeft className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    </motion.form>
                  )}
                </AnimatePresence>

                {byCol("idea").map((card) => (
                  <motion.article
                    key={card.id}
                    layout
                    layoutId={`card-${card.id}`}
                    transition={SPRING_SPATIAL}
                    className="lumi-card group rounded-[10px] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[13.5px] leading-[1.42] font-medium tracking-[-0.008em] text-[var(--ink-primary)]">
                        {card.title}
                      </h3>
                      <button
                        onClick={async () => {
                          await lumiApi.transitionColumn(
                            card.id,
                            "icebox",
                            "human",
                          );
                          await loadBoard();
                          showNotice(`已收纳 ${card.code ?? ""} 至冰封舱`);
                        }}
                        title="搁置收纳至冰封舱"
                        className="cursor-pointer rounded p-0.5 text-[var(--ink-tertiary)] opacity-0 transition group-hover:opacity-100 hover:text-[var(--ink-primary)]"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {card.summary && (
                      <p className="mt-1.5 line-clamp-2 text-[12px] leading-[1.5] text-[var(--ink-secondary)]">
                        {card.summary}
                      </p>
                    )}
                    <div className="mt-2.5 flex items-center justify-between pt-0.5">
                      <span className="font-mono-code text-[10.5px] text-[var(--ink-tertiary)]">
                        {card.code} · {card.sourceNote ?? "Idea"}
                      </span>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => openSpecModal(card)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] bg-black/[0.045] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] transition group-hover:bg-zinc-900 group-hover:text-white dark:bg-white/[0.07] dark:group-hover:bg-white dark:group-hover:text-zinc-950"
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        孵化方案
                        <ArrowUpRight className="h-2.5 w-2.5" />
                      </motion.button>
                    </div>
                  </motion.article>
                ))}
              </div>
            </section>

            {/* ═══ COLUMN 2: TODO (SPEC & ACTIVE AGENTS) ═══ */}
            <section
              onMouseEnter={() => mood !== "gate_reject" && setMood("todo")}
              className="lumi-well flex min-h-0 flex-col rounded-[14px] p-2"
            >
              <div className="flex items-center justify-between px-2 py-1.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-blue-500" />
                  <h2 className="text-[12.5px] font-semibold tracking-[-0.01em]">
                    TODO
                  </h2>
                  <span className="font-mono-code text-[11px] text-[var(--ink-tertiary)]">
                    {byCol("todo").length}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--ink-tertiary)]">
                  可拖入截图/视频提测
                </span>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto px-0.5 py-1">
                {byCol("todo").map((card) => {
                  const isBuilding = card.todoState === "building";
                  const isBlocked = card.todoState === "blocked";
                  const isShaking = rejectedCardId === card.id;
                  const isDragOver = dragOverCardId === card.id;
                  const checklist = card.verification.checklist;
                  const totalSteps = Math.max(checklist.length, 1);
                  const doneSteps = checklist.filter((c) => c.passed).length;

                  return (
                    <motion.article
                      key={card.id}
                      layout
                      layoutId={`card-${card.id}`}
                      animate={
                        isShaking ? { x: [0, -7, 6, -4, 2, 0] } : { x: 0 }
                      }
                      transition={
                        isShaking ? { duration: 0.34 } : SPRING_SPATIAL
                      }
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverCardId(card.id);
                      }}
                      onDragLeave={() => setDragOverCardId(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverCardId(null);
                        const file = e.dataTransfer.files?.[0];
                        if (file) {
                          handleUploadMedia(card.id, file, true);
                        }
                      }}
                      className={`lumi-card rounded-[10px] p-3 ${
                        isDragOver
                          ? "ring-2 ring-blue-500"
                          : isBlocked
                            ? "ring-1 ring-amber-500/35"
                            : isShaking
                              ? "ring-1 ring-pink-500/60"
                              : ""
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-code text-[var(--ink-tertiary)]">
                            {card.code}
                          </span>
                          <span className="text-[var(--ink-tertiary)]">·</span>
                          <button
                            onClick={() => handleCycleTodoState(card)}
                            title="点击切换 Ready / Building / Blocked"
                            className="cursor-pointer"
                          >
                            {isBuilding ? (
                              <span className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400">
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-500" />
                                Building
                              </span>
                            ) : isBlocked ? (
                              <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                Blocked
                              </span>
                            ) : (
                              <span className="text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)]">
                                Ready
                              </span>
                            )}
                          </button>
                        </div>

                        {card.assignee && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-black/[0.04] px-2 py-0.5 text-[10.5px] font-medium text-[var(--ink-secondary)] dark:bg-white/[0.06]">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${agentDot(
                                card.assignee.provider,
                              )}`}
                            />
                            {card.assignee.displayName}
                          </span>
                        )}
                      </div>

                      <h3
                        onClick={() => {
                          setInspectIdx(0);
                          setInspectingCard(card);
                        }}
                        className="mt-1.5 cursor-pointer text-[13.5px] leading-[1.42] font-medium tracking-[-0.008em] text-[var(--ink-primary)] hover:underline"
                      >
                        {card.title}
                      </h3>

                      {isBlocked && card.blockedReason ? (
                        <div className="mt-2 rounded-[6px] bg-amber-500/[0.08] px-2 py-1.5 text-[11.5px] leading-[1.4] text-amber-800 dark:text-amber-300">
                          {card.blockedReason}
                        </div>
                      ) : (
                        <p className="mt-1 line-clamp-2 text-[12px] leading-[1.48] text-[var(--ink-secondary)]">
                          {card.summary ?? card.specMarkdown}
                        </p>
                      )}

                      {checklist.length > 0 && (
                        <div className="mt-2.5 flex items-center gap-1">
                          {checklist.map((item, i) => (
                            <div
                              key={`${card.id}-chk-${i}`}
                              className={`h-[2px] flex-1 rounded-full ${
                                item.passed
                                  ? isBlocked
                                    ? "bg-amber-500"
                                    : "bg-blue-500"
                                  : "bg-black/[0.08] dark:bg-white/[0.1]"
                              }`}
                            />
                          ))}
                          <span className="font-mono-code ml-1.5 text-[10px] text-[var(--ink-tertiary)]">
                            {doneSteps}/{totalSteps}
                          </span>
                        </div>
                      )}

                      <div className="mt-2.5 flex items-center justify-between border-t border-[var(--hairline)] pt-2 text-[10.5px] text-[var(--ink-tertiary)]">
                        <div className="font-mono-code flex items-center gap-1.5 truncate">
                          {card.workspace?.branch && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <FolderGit2 className="h-3 w-3 shrink-0" />
                              <span className="max-w-[95px] truncate">
                                {card.workspace.branch}
                              </span>
                            </span>
                          )}
                          {card.workspace?.herdrTerminalId ? (
                            <button
                              onClick={() =>
                                handleFocusHerdr(
                                  card.workspace!.herdrTerminalId!,
                                )
                              }
                              title="点击在 Herdr 中聚焦此终端"
                              className="cursor-pointer rounded bg-black/[0.05] px-1.5 py-0.5 text-[var(--ink-secondary)] transition hover:bg-zinc-900 hover:text-white dark:bg-white/[0.08] dark:hover:bg-white dark:hover:text-zinc-950"
                            >
                              ⌘ {card.workspace.herdrTerminalId}
                            </button>
                          ) : (
                            <button
                              onClick={() => handleDispatchHerdr(card)}
                              title="在 Herdr 中新建 Agent 终端执行此任务"
                              className="inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 hover:bg-black/[0.05] hover:text-[var(--ink-primary)] dark:hover:bg-white/[0.08]"
                            >
                              <Play className="h-2.5 w-2.5" /> Herdr
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => triggerFilePicker(card.id, true)}
                            title="上传实机截图或录屏并提测"
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[10.5px] font-medium transition ${
                              isShaking
                                ? "bg-pink-600 text-white"
                                : "text-[var(--ink-tertiary)] hover:bg-black/[0.05] hover:text-[var(--ink-primary)] dark:hover:bg-white/[0.08]"
                            }`}
                          >
                            <Upload className="h-2.5 w-2.5" />
                            {isShaking ? "补传证据" : "传图"}
                          </button>
                          <button
                            onClick={() => handleTrySubmitVerify(card)}
                            className="cursor-pointer rounded-[6px] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] transition hover:bg-black/[0.05] hover:text-[var(--ink-primary)] dark:hover:bg-white/[0.08]"
                          >
                            提测 →
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </section>

            {/* ═══ COLUMN 3: 待检验 (E2E VISUAL VERIFICATION) ═══ */}
            <section
              onMouseEnter={() => mood !== "gate_reject" && setMood("verify")}
              className="lumi-well flex min-h-0 flex-col rounded-[14px] p-2"
            >
              <div className="flex items-center justify-between px-2 py-1.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-violet-500" />
                  <h2 className="text-[12.5px] font-semibold tracking-[-0.01em]">
                    待检验
                  </h2>
                  <span className="font-mono-code text-[11px] text-[var(--ink-tertiary)]">
                    {byCol("verify").length}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--ink-tertiary)]">
                  强制实机截图 / 录屏
                </span>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto px-0.5 py-1">
                {byCol("verify").map((card) => (
                  <motion.article
                    key={card.id}
                    layout
                    layoutId={`card-${card.id}`}
                    transition={SPRING_SPATIAL}
                    className="lumi-card overflow-hidden rounded-[10px] p-2.5"
                  >
                    {card.verification.evidence.length > 0 && (
                      <div
                        onClick={() => {
                          setInspectIdx(0);
                          setInspectingCard(card);
                        }}
                        className="cursor-pointer"
                      >
                        <ViewportPreview
                          evidence={card.verification.evidence}
                        />
                      </div>
                    )}

                    <div className="mt-2.5 px-0.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono-code text-[var(--ink-tertiary)]">
                          {card.code}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          {card.verification.evidence.length} proof ·{" "}
                          {
                            card.verification.checklist.filter((c) => c.passed)
                              .length
                          }{" "}
                          checks
                        </span>
                      </div>

                      <h3
                        onClick={() => {
                          setInspectIdx(0);
                          setInspectingCard(card);
                        }}
                        className="mt-1 cursor-pointer text-[13.5px] leading-[1.4] font-medium tracking-[-0.008em] text-[var(--ink-primary)] hover:underline"
                      >
                        {card.title}
                      </h3>

                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2">
                        <button
                          onClick={() => {
                            setInspectIdx(0);
                            setInspectingCard(card);
                          }}
                          className="cursor-pointer rounded-[6px] px-2 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] transition hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                        >
                          逐帧审阅 / 打回
                        </button>
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          transition={SPRING_SNAPPY}
                          onClick={() => handleApproveDone(card)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-[7px] bg-zinc-900 px-2.5 py-1 text-[11.5px] font-medium text-white shadow-xs transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                        >
                          <Check className="h-3 w-3 stroke-[2.5]" />
                          验收通过
                        </motion.button>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            </section>

            {/* ═══ COLUMN 4: 已完成 (HALL OF FAME EDITION WALL) ═══ */}
            <section
              onMouseEnter={() => mood !== "gate_reject" && setMood("done")}
              className="lumi-well flex min-h-0 flex-col rounded-[14px] p-2"
            >
              <div className="flex items-center justify-between px-2 py-1.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <h2 className="text-[12.5px] font-semibold tracking-[-0.01em]">
                    已完成
                  </h2>
                  <span className="font-mono-code text-[11px] text-[var(--ink-tertiary)]">
                    {byCol("done").length}
                  </span>
                </div>
                <button
                  onClick={() => setViewMode("bento")}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <Trophy className="h-3 w-3" />
                  荣誉墙
                </button>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto px-0.5 py-1">
                {byCol("done").map((card) => (
                  <EditionPlaque
                    key={card.id}
                    card={card}
                    onSelect={(c) => {
                      setInspectIdx(0);
                      setInspectingCard(c);
                    }}
                  />
                ))}
              </div>
            </section>
          </main>
        </LayoutGroup>
      )}

      {/* ─── Hall of Fame Bento View ─── */}
      {viewMode === "bento" && (
        <main className="mx-auto w-full max-w-6xl flex-1 overflow-y-auto p-6">
          <div className="mb-6 flex items-end justify-between border-b border-[var(--hairline)] pb-4">
            <div>
              <div className="font-mono-code text-[11px] uppercase tracking-wider text-[var(--ink-tertiary)]">
                Verified Shipped Releases · Local Vault
              </div>
              <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">
                交付荣誉展柜 · Hall of Fame
              </h1>
            </div>
            <div className="font-mono-code flex items-center gap-6 text-right">
              <div>
                <div className="text-[18px] font-semibold">
                  {stats?.verifiedCount ?? byCol("done").length}
                </div>
                <div className="text-[11px] text-[var(--ink-tertiary)]">
                  Verified Editions
                </div>
              </div>
              <div>
                <div className="text-[18px] font-semibold">
                  {stats?.avgCycleMinutes ?? 32}m
                </div>
                <div className="text-[11px] text-[var(--ink-tertiary)]">
                  Avg Cycle Time
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {byCol("done").map((card) => (
              <EditionPlaque
                key={card.id}
                card={card}
                onSelect={(c) => {
                  setInspectIdx(0);
                  setInspectingCard(c);
                }}
              />
            ))}
          </div>
        </main>
      )}

      {/* ─── Icebox Archive View ─── */}
      {viewMode === "icebox" && (
        <main className="mx-auto w-full max-w-4xl flex-1 overflow-y-auto p-6">
          <div className="mb-4 flex items-center justify-between border-b border-[var(--hairline)] pb-3">
            <div>
              <h1 className="text-[18px] font-semibold">灵感冰封舱 · Icebox</h1>
              <p className="text-[12px] text-[var(--ink-secondary)]">
                暂时搁置或实验证伪的想法，保持主四列永远清爽高信噪比。
              </p>
            </div>
          </div>
          {byCol("icebox").length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[var(--hairline)] p-10 text-center text-[13px] text-[var(--ink-tertiary)]">
              当前冰封舱为空
            </div>
          ) : (
            <div className="space-y-2.5">
              {byCol("icebox").map((card) => (
                <div
                  key={card.id}
                  className="lumi-card flex items-center justify-between rounded-[10px] p-3.5"
                >
                  <div>
                    <div className="font-mono-code text-[11px] text-[var(--ink-tertiary)]">
                      {card.code}
                    </div>
                    <div className="text-[13.5px] font-medium">{card.title}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={async () => {
                        await lumiApi.transitionColumn(card.id, "idea", "human");
                        await loadBoard();
                        showNotice("已重新激活回想法列");
                      }}
                      className="cursor-pointer rounded-[6px] bg-zinc-900 px-2.5 py-1 text-[11.5px] font-medium text-white dark:bg-white dark:text-zinc-950"
                    >
                      重新激活
                    </button>
                    <button
                      onClick={async () => {
                        await lumiApi.deleteCard(card.id);
                        await loadBoard();
                        showNotice("已永久移除卡片");
                      }}
                      className="cursor-pointer rounded-[6px] p-1.5 text-[var(--ink-tertiary)] hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {/* ─── Modal 1: Spec Incubator (Idea -> TODO) ─── */}
      <AnimatePresence>
        {specDraftCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setSpecDraftCard(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6 }}
              transition={SPRING_SPATIAL}
              onSubmit={handleConfirmSpec}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl space-y-3.5 rounded-[16px] bg-white p-5 shadow-2xl ring-1 ring-black/10 dark:bg-[#171A21] dark:ring-white/10"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono-code text-[11px] text-[var(--ink-tertiary)]">
                    {specDraftCard.code} · 方案孵化桥
                  </span>
                  <h2 className="text-[15px] font-semibold">
                    {specDraftCard.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSpecDraftCard(null)}
                  className="cursor-pointer rounded p-1 text-[var(--ink-tertiary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <label className="mb-1 block text-[11.5px] font-medium text-[var(--ink-secondary)]">
                  技术方案 (Spec Markdown · 必填)
                </label>
                <textarea
                  required
                  minLength={10}
                  rows={4}
                  value={specText}
                  onChange={(e) => setSpecText(e.target.value)}
                  className="w-full rounded-[8px] border border-[var(--hairline)] bg-black/[0.02] p-2.5 text-[12.5px] leading-[1.5] outline-none focus:border-zinc-400 dark:bg-white/[0.03]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11.5px] font-medium text-[var(--ink-secondary)]">
                  端到端验收清单（每行一项）
                </label>
                <textarea
                  rows={3}
                  value={specChecklistRaw}
                  onChange={(e) => setSpecChecklistRaw(e.target.value)}
                  className="w-full rounded-[8px] border border-[var(--hairline)] bg-black/[0.02] p-2.5 text-[12px] outline-none focus:border-zinc-400 dark:bg-white/[0.03]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ink-tertiary)]">
                    主责 Agent
                  </label>
                  <select
                    value={specAgent}
                    onChange={(e) =>
                      setSpecAgent(e.target.value as AgentProvider)
                    }
                    className="w-full rounded-[8px] border border-[var(--hairline)] bg-transparent px-2 py-1.5 text-[12px] outline-none dark:bg-[#1E222B]"
                  >
                    {AGENT_OPTIONS.map((ag) => (
                      <option key={ag.provider} value={ag.provider}>
                        {ag.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ink-tertiary)]">
                    Git 分支
                  </label>
                  <input
                    value={specBranch}
                    onChange={(e) => setSpecBranch(e.target.value)}
                    placeholder="feat/..."
                    className="font-mono-code w-full rounded-[8px] border border-[var(--hairline)] bg-transparent px-2.5 py-1.5 text-[12px] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ink-tertiary)]">
                    Herdr 终端 ID
                  </label>
                  <input
                    value={specPane}
                    onChange={(e) => setSpecPane(e.target.value)}
                    placeholder="如 t4 (可选)"
                    className="font-mono-code w-full rounded-[8px] border border-[var(--hairline)] bg-transparent px-2.5 py-1.5 text-[12px] outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSpecDraftCard(null)}
                  className="cursor-pointer rounded-[8px] px-3 py-1.5 text-[12px] text-[var(--ink-secondary)]"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-[8px] bg-zinc-900 px-3.5 py-1.5 text-[12px] font-medium text-white dark:bg-white dark:text-zinc-950"
                >
                  确认方案并移入 TODO
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Modal 2: Cinema Verification & Card Detail Sheet ─── */}
      <AnimatePresence>
        {inspectingCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setInspectingCard(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/48 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={SPRING_SPATIAL}
              onClick={(e) => e.stopPropagation()}
              className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-[16px] bg-white shadow-2xl ring-1 ring-black/10 md:grid-cols-12 dark:bg-[#161920] dark:ring-white/10"
            >
              {/* Left 7 Cols: E2E Media Player & Dropzone */}
              <div className="flex flex-col justify-between bg-[#090A0D] p-4 md:col-span-7">
                <div>
                  <div className="mb-3 flex items-center justify-between text-[11.5px] text-white/65">
                    <span className="font-mono-code">
                      {inspectingCard.code} · {inspectingCard.column.toUpperCase()}
                    </span>
                    <button
                      onClick={() =>
                        triggerFilePicker(
                          inspectingCard.id,
                          inspectingCard.column === "todo",
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-white/20"
                    >
                      <Upload className="h-3 w-3" />+ 追加截图/录屏
                    </button>
                  </div>

                  {inspectingCard.verification.evidence.length > 0 ? (
                    <ViewportPreview
                      evidence={inspectingCard.verification.evidence}
                      activeIdx={inspectIdx}
                      onIndexChange={setInspectIdx}
                      onTimeUpdateSec={setPinnedVideoSec}
                    />
                  ) : (
                    <div
                      onClick={() => triggerFilePicker(inspectingCard.id, true)}
                      className="flex aspect-[16/10] cursor-pointer flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-white/20 bg-white/[0.02] text-white/55 transition hover:border-white/40 hover:text-white/85"
                    >
                      <Upload className="h-5 w-5" />
                      <span className="text-[12px]">
                        点击或拖拽实机截图 / E2E 录屏至此即可提测
                      </span>
                    </div>
                  )}
                </div>

                {inspectingCard.verification.evidence.length > 1 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {inspectingCard.verification.evidence.map((ev, i) => (
                      <button
                        key={ev.id}
                        onClick={() => setInspectIdx(i)}
                        className={`cursor-pointer rounded-[6px] border px-2.5 py-1.5 text-left text-[11px] transition ${
                          i === inspectIdx
                            ? "border-white/45 bg-white/12 text-white"
                            : "border-white/10 bg-white/[0.03] text-white/55"
                        }`}
                      >
                        <div className="font-mono-code text-[9.5px] uppercase">
                          {ev.kind} #{i + 1}
                        </div>
                        <div className="max-w-[140px] truncate">
                          {ev.caption}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right 5 Cols: Spec, Interactive Checklist & Actions */}
              <div className="flex max-h-[82vh] flex-col justify-between overflow-y-auto p-5 md:col-span-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-[15.5px] leading-[1.38] font-semibold tracking-[-0.015em]">
                      {inspectingCard.title}
                    </h2>
                    <button
                      onClick={() => setInspectingCard(null)}
                      className="cursor-pointer rounded-md p-1 text-[var(--ink-tertiary)] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {inspectingCard.specMarkdown && (
                    <pre className="mt-2.5 whitespace-pre-wrap rounded-[8px] bg-black/[0.03] p-2.5 font-sans text-[12px] leading-[1.55] text-[var(--ink-secondary)] dark:bg-white/[0.04]">
                      {inspectingCard.specMarkdown}
                    </pre>
                  )}

                  {inspectingCard.verification.checklist.length > 0 && (
                    <div className="mt-4 space-y-1.5 border-t border-[var(--hairline)] pt-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-tertiary)]">
                        验收核对项（点击可勾选）
                      </div>
                      {inspectingCard.verification.checklist.map((item, idx) => (
                        <button
                          key={`${item.label}-${idx}`}
                          onClick={() =>
                            handleToggleChecklist(inspectingCard, idx)
                          }
                          className="flex w-full cursor-pointer items-start gap-2 rounded px-1 py-1 text-left text-[12px] text-[var(--ink-secondary)] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                        >
                          <span
                            className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border ${
                              item.passed
                                ? "border-emerald-500 bg-emerald-500 text-white"
                                : "border-[var(--ink-tertiary)]"
                            }`}
                          >
                            {item.passed && <Check className="h-2.5 w-2.5" />}
                          </span>
                          <span
                            className={
                              item.passed ? "line-through opacity-65" : ""
                            }
                          >
                            {item.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {inspectingCard.column === "verify" ? (
                  <div className="mt-5 space-y-2.5 border-t border-[var(--hairline)] pt-3.5">
                    <input
                      value={reworkNote}
                      onChange={(e) => setReworkNote(e.target.value)}
                      placeholder={`锚定时间码 ${formatTimecode(
                        pinnedVideoSec,
                      )} 填写打回修改意见...`}
                      className="w-full rounded-[8px] border border-[var(--hairline)] bg-black/[0.025] px-2.5 py-1.5 text-[12px] outline-none focus:border-zinc-400 dark:bg-white/[0.04]"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => handleRejectToAgent(inspectingCard)}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border border-[var(--hairline)] py-1.5 text-[12px] font-medium text-[var(--ink-secondary)] transition hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        带帧打回重修
                      </button>
                      <button
                        onClick={() => handleApproveDone(inspectingCard)}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] bg-zinc-900 py-1.5 text-[12px] font-medium text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        盖章入驻荣誉墙
                      </button>
                    </div>
                  </div>
                ) : inspectingCard.column === "done" ? (
                  <div className="font-mono-code mt-5 border-t border-[var(--hairline)] pt-3 text-[11px] text-emerald-600 dark:text-emerald-400">
                    ✓ EDITION {inspectingCard.trophy?.editionNumber} · 已永久归档荣誉墙
                  </div>
                ) : (
                  <div className="mt-5 flex items-center justify-between border-t border-[var(--hairline)] pt-3">
                    <button
                      onClick={async () => {
                        await lumiApi.transitionColumn(
                          inspectingCard.id,
                          "icebox",
                          "human",
                        );
                        setInspectingCard(null);
                        await loadBoard();
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11.5px] text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)]"
                    >
                      <Archive className="h-3.5 w-3.5" /> 移入冰封舱
                    </button>
                    <button
                      onClick={() => handleTrySubmitVerify(inspectingCard)}
                      className="cursor-pointer rounded-[8px] bg-zinc-900 px-3 py-1.5 text-[12px] font-medium text-white dark:bg-white dark:text-zinc-950"
                    >
                      提交至待检验 →
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Modal 3: Multica Bi-Directional Sync Settings ─── */}
      <AnimatePresence>
        {multicaOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMulticaOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6 }}
              transition={SPRING_SPATIAL}
              onSubmit={handleMulticaSync}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md space-y-3.5 rounded-[16px] bg-white p-5 shadow-2xl ring-1 ring-black/10 dark:bg-[#171A21] dark:ring-white/10"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">
                  Multica 双向互通配置
                </h2>
                <button
                  type="button"
                  onClick={() => setMulticaOpen(false)}
                  className="cursor-pointer rounded p-1 text-[var(--ink-tertiary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-[12px] text-[var(--ink-secondary)]">
                第一列「想法」默认仅保存在本机隐私目录；连接后将自动双向镜像 TODO
                与已完成 Issue 状态。
              </p>
              <div>
                <label className="mb-1 block text-[11.5px] font-medium">
                  Multica 服务地址
                </label>
                <input
                  required
                  value={multicaUrl}
                  onChange={(e) => setMulticaUrl(e.target.value)}
                  placeholder="http://127.0.0.1:8080 或 https://app.multica.ai"
                  className="font-mono-code w-full rounded-[8px] border border-[var(--hairline)] bg-transparent px-2.5 py-1.5 text-[12px] outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11.5px] font-medium">
                    Workspace ID
                  </label>
                  <input
                    value={multicaWs}
                    onChange={(e) => setMulticaWs(e.target.value)}
                    placeholder="default"
                    className="font-mono-code w-full rounded-[8px] border border-[var(--hairline)] bg-transparent px-2.5 py-1.5 text-[12px] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11.5px] font-medium">
                    API Token (可选)
                  </label>
                  <input
                    type="password"
                    value={multicaToken}
                    onChange={(e) => setMulticaToken(e.target.value)}
                    placeholder={
                      multicaStatus?.hasToken ? "已保存密钥" : "Bearer token..."
                    }
                    className="font-mono-code w-full rounded-[8px] border border-[var(--hairline)] bg-transparent px-2.5 py-1.5 text-[12px] outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMulticaOpen(false)}
                  className="cursor-pointer rounded-[8px] px-3 py-1.5 text-[12px] text-[var(--ink-secondary)]"
                >
                  关闭
                </button>
                <button
                  type="submit"
                  disabled={syncingMultica}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] bg-zinc-900 px-3.5 py-1.5 text-[12px] font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      syncingMultica ? "animate-spin" : ""
                    }`}
                  />
                  保存并立即同步
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Command Palette (⌘K) ─── */}
      <AnimatePresence>
        {cmdOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setCmdOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/35 pt-[14vh] backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -6 }}
              transition={SPRING_SNAPPY}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg overflow-hidden rounded-[14px] bg-white shadow-2xl ring-1 ring-black/10 dark:bg-[#171A21] dark:ring-white/12"
            >
              <div className="flex items-center gap-2.5 border-b border-[var(--hairline)] px-3.5 py-2.5">
                <Command className="h-4 w-4 text-[var(--ink-tertiary)]" />
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="SQLite FTS5 全文搜索单号、标题、分支，或执行指令..."
                  className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-[var(--ink-tertiary)]"
                />
              </div>
              <div className="p-1.5 text-[12.5px]">
                <button
                  onClick={() => {
                    setCmdOpen(false);
                    setViewMode("board");
                    setNewIdeaOpen(true);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[8px] px-3 py-2 text-left hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                >
                  <span>新建原始灵感卡片（落盘 ~/.lumi/cards/）</span>
                  <kbd className="font-mono-code text-[11px] text-[var(--ink-tertiary)]">
                    N
                  </kbd>
                </button>
                <button
                  onClick={() => {
                    setDark((d) => !d);
                    setCmdOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[8px] px-3 py-2 text-left hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                >
                  <span>切换 Studio 浅色 / Obsidian 深色主题</span>
                  <kbd className="font-mono-code text-[11px] text-[var(--ink-tertiary)]">
                    Theme
                  </kbd>
                </button>
                <button
                  onClick={() => {
                    setCmdOpen(false);
                    setMulticaOpen(true);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[8px] px-3 py-2 text-left hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                >
                  <span>配置并执行 Multica 双向同步</span>
                  <kbd className="font-mono-code text-[11px] text-[var(--ink-tertiary)]">
                    Sync
                  </kbd>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Minimalist Bottom-Right Status Toast ─── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={SPRING_SNAPPY}
            className="fixed right-4 bottom-4 z-50 rounded-[10px] bg-zinc-900 px-3.5 py-2 text-[12px] font-medium text-white shadow-lg dark:bg-white dark:text-zinc-950"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
