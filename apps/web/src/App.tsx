import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import confetti from "canvas-confetti";
import {
  Archive,
  ArrowRight,
  Check,
  Moon,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Trash2,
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
import {
  ChikaDesktopPet,
  type ChikaPose,
} from "./components/ChikaDesktopPet";
import {
  IOS_SPRING,
  IosSheet,
  LiquidIconButton,
  LiquidSegmentedControl,
} from "./components/IosPrimitives";

const AGENT_OPTIONS: Array<{
  provider: AgentProvider;
  label: string;
  color: string;
}> = [
  { provider: "codex", label: "Codex", color: "bg-emerald-500" },
  { provider: "claude", label: "Claude", color: "bg-amber-500" },
  { provider: "agy", label: "AGY", color: "bg-blue-500" },
  { provider: "openclaw", label: "OpenClaw", color: "bg-pink-500" },
  { provider: "multica", label: "Multica", color: "bg-indigo-500" },
  { provider: "human", label: "Me", color: "bg-zinc-500" },
];

function agentColor(provider?: string): string {
  return (
    AGENT_OPTIONS.find((a) => a.provider === provider)?.color ?? "bg-zinc-400"
  );
}

const TODO_STATE_LABEL: Record<
  TodoMicroState,
  { text: string; dot: string; badge: string }
> = {
  ready: {
    text: "待开工",
    dot: "bg-zinc-400",
    badge: "text-[var(--ink-tertiary)] bg-black/[0.04] dark:bg-white/[0.06]",
  },
  building: {
    text: "施工中",
    dot: "bg-[var(--ios-blue)] animate-pulse",
    badge: "text-[#007AFF] bg-[#007AFF]/10 dark:text-[#409CFF] dark:bg-[#0A84FF]/15",
  },
  blocked: {
    text: "待确认",
    dot: "bg-[var(--ios-orange)]",
    badge: "text-[#D97706] bg-[#FF9500]/12 dark:text-[#FFB340] dark:bg-[#FF9F0A]/16",
  },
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
  const [online, setOnline] = useState<boolean>(true);
  const [toast, setToast] = useState<string | null>(null);

  // Chika Desktop Pet State (Driven intentionally, NEVER flickering on column hover!)
  const [petPose, setPetPose] = useState<ChikaPose>("wave");
  const [petSpeech, setPetSpeech] = useState<string | null>(
    "Don da Yo! 欢迎回来会长，今天先翻哪张牌？♪",
  );
  const [bonkTrigger, setBonkTrigger] = useState(0);
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);

  const [rejectedCardId, setRejectedCardId] = useState<string | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);

  // iOS Sheets
  const [newIdeaOpen, setNewIdeaOpen] = useState(false);
  const [newIdeaTitle, setNewIdeaTitle] = useState("");
  const [newIdeaSummary, setNewIdeaSummary] = useState("");

  const [specDraftCard, setSpecDraftCard] = useState<LumiCard | null>(null);
  const [specText, setSpecText] = useState("");
  const [specChecklistRaw, setSpecChecklistRaw] = useState("");
  const [specAgent, setSpecAgent] = useState<AgentProvider>("codex");
  const [specBranch, setSpecBranch] = useState("");
  const [specPane, setSpecPane] = useState("");

  const [activeCard, setActiveCard] = useState<LumiCard | null>(null);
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

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetRef = useRef<{
    cardId: string;
    autoSubmitVerify: boolean;
  } | null>(null);

  const showNotice = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const loadBoard = useCallback(async () => {
    try {
      const snap = await lumiApi.fetchBoard({
        q: searchQuery || undefined,
        includeIcebox: true,
      });
      setCards(snap.cards);
      setStats(snap.stats);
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
      setActiveCard((curr) =>
        curr ? (snap.cards.find((c) => c.id === curr.id) ?? null) : null,
      );
    } catch {
      setOnline(false);
    }
  }, [searchQuery]);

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

  // Global Shortcuts (⌘K search, N new spark)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (
        e.key.toLowerCase() === "n" &&
        !searchOpen &&
        !activeCard &&
        !specDraftCard &&
        !multicaOpen &&
        !newIdeaOpen &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setNewIdeaOpen(true);
        setPetPose("idea");
        setPetSpeech("有新脑洞啦？快写下来交给本书记！");
      } else if (e.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, activeCard, specDraftCard, multicaOpen, newIdeaOpen]);

  const byCol = (col: LumiColumn) => cards.filter((c) => c.column === col);

  // 1. Add Spark
  const handleAddIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIdeaTitle.trim()) return;
    try {
      await lumiApi.createIdea({
        title: newIdeaTitle.trim(),
        summary: newIdeaSummary.trim() || undefined,
      });
      setNewIdeaTitle("");
      setNewIdeaSummary("");
      setNewIdeaOpen(false);
      setPetPose("idea");
      setPetSpeech("新点子收好啦！想开工时点一下箭头就能排方案哦♪");
      await loadBoard();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "创建失败");
    }
  };

  // 2. Open Spec Sheet
  const openSpecModal = (card: LumiCard, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSpecDraftCard(card);
    setSpecText(
      card.specMarkdown ??
        `1. 明确核心输入输出与交互边界\n2. 完成代码实现并通过类型检查\n3. 附上实机截图或录屏进入待检验`,
    );
    setSpecChecklistRaw(
      card.verification.checklist.length > 0
        ? card.verification.checklist.map((i) => i.label).join("\n")
        : "核心交互自测通过\n附带实机截图或录屏",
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
      setPetPose("detective");
      setPetSpeech(`方案已锁定！千花侦探盯紧 ${agentMeta?.label ?? "Agent"} 开工咯～`);
      await loadBoard();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "保存失败");
    }
  };

  // 3. Cycle TODO State
  const handleCycleTodoState = async (
    card: LumiCard,
    e: React.MouseEvent,
  ) => {
    e.stopPropagation();
    const order: TodoMicroState[] = ["ready", "building", "blocked"];
    const next =
      order[(order.indexOf(card.todoState ?? "ready") + 1) % order.length]!;
    await lumiApi.updateCard(card.id, { todoState: next });
    await loadBoard();
  };

  // 4. Upload Media
  const handleUploadMedia = async (
    cardId: string,
    file: File,
    autoSubmitVerify: boolean,
  ) => {
    try {
      await lumiApi.uploadEvidence(cardId, file, {
        caption: file.name,
        autoSubmitVerify,
      });
      setPetPose("fan");
      setPetSpeech("收到实机画面！本书记来仔细验验货～🔍");
      await loadBoard();
      showNotice(autoSubmitVerify ? "已上传证据并移入待检验" : "已添加媒体证据");
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "上传失败");
    }
  };

  const triggerFilePicker = (
    cardId: string,
    autoSubmitVerify: boolean,
    e?: React.MouseEvent,
  ) => {
    e?.stopPropagation();
    uploadTargetRef.current = { cardId, autoSubmitVerify };
    fileInputRef.current?.click();
  };

  // 5. Try Submit Verify (Triggers Chika's Harisen Slap-Fan Bonk if unverified!)
  const handleTrySubmitVerify = async (
    card: LumiCard,
    e?: React.MouseEvent,
  ) => {
    e?.stopPropagation();
    try {
      await lumiApi.transitionColumn(card.id, "verify", "agent");
      setPetPose("fan");
      setPetSpeech("提测成功！快点开画面验收一下吧～");
      await loadBoard();
    } catch {
      setRejectedCardId(card.id);
      setPetPose("fan");
      setBonkTrigger((n) => n + 1);
      setPetSpeech("啪！！没传截图或录屏就想过关？拖张图进来再提测！");
      window.setTimeout(() => setRejectedCardId(null), 520);
    }
  };

  // 6. Approve Done -> Celebration + Sakura Confetti + Ramen Chika!
  const handleApproveDone = async (card: LumiCard, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await lumiApi.transitionColumn(card.id, "done", "human");
      setActiveCard(null);
      setPetPose("ramen");
      setCelebrateTrigger((n) => n + 1);
      setPetSpeech("大成功！！已收入荣誉墙，走走走吃豚骨拉面去！🍜");
      confetti({
        particleCount: 45,
        spread: 60,
        origin: { x: 0.82, y: 0.78 },
        colors: ["#FF85A2", "#FBBF24", "#60A5FA", "#34D399"],
      });
      await loadBoard();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "验收失败");
    }
  };

  // 7. Reject Back to TODO
  const handleRejectToAgent = async (card: LumiCard) => {
    const hasVideo = card.verification.evidence.some((e) => e.kind === "video");
    try {
      await lumiApi.rejectCard(card.id, {
        reason: reworkNote.trim() || "视觉细节需微调",
        videoTimestampSec: hasVideo ? pinnedVideoSec : undefined,
      });
      setReworkNote("");
      setActiveCard(null);
      setPetPose("fan");
      setPetSpeech("已拍回重修！改完记得重新附上截图哦～");
      await loadBoard();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "打回失败");
    }
  };

  const handleToggleChecklist = async (card: LumiCard, idx: number) => {
    const nextList = card.verification.checklist.map((item, i) =>
      i === idx ? { ...item, passed: !item.passed } : item,
    );
    await lumiApi.updateCard(card.id, {
      verification: { ...card.verification, checklist: nextList },
    });
    await loadBoard();
  };

  const blockedCount = byCol("todo").filter(
    (c) => c.todoState === "blocked",
  ).length;

  return (
    <div className="ios-wallpaper relative flex h-screen w-screen flex-col overflow-hidden">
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

      {/* ─── Floating iOS 26 Liquid Glass Capsule Navigation ─── */}
      <header className="z-30 mx-auto flex w-full max-w-[1520px] shrink-0 items-center justify-between px-6 pt-4 pb-2">
        {/* Left Brand Pill */}
        <div className="liquid-glass flex items-center gap-2.5 rounded-full py-1.5 pr-4 pl-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-b from-zinc-800 to-zinc-950 text-[13px] font-bold text-white shadow-sm dark:from-white dark:to-zinc-200 dark:text-zinc-950">
            L
          </div>
          <span className="text-[14.5px] font-semibold tracking-[-0.02em]">
            Lumi
          </span>
          <span
            className={`h-2 w-2 rounded-full ${
              online ? "bg-[var(--ios-green)]" : "bg-[var(--ios-orange)]"
            }`}
            title={online ? "本地实时连接正常" : "离线预览"}
          />
        </div>

        {/* Center Segmented Control */}
        <LiquidSegmentedControl
          id="main-nav"
          value={viewMode}
          onChange={setViewMode}
          items={[
            { key: "board", label: "看板" },
            {
              key: "bento",
              label: "荣誉墙",
              count: stats?.verifiedCount ?? byCol("done").length,
            },
            {
              key: "icebox",
              label: "冰封",
              count: byCol("icebox").length,
            },
          ]}
        />

        {/* Right Floating Action Capsule */}
        <div className="liquid-glass flex items-center gap-1 rounded-full p-1">
          {searchOpen ? (
            <div className="flex items-center gap-1.5 px-2.5">
              <Search className="h-3.5 w-3.5 text-[var(--ink-tertiary)]" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索..."
                className="w-32 bg-transparent text-[13px] outline-none"
              />
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSearchOpen(false);
                }}
                className="cursor-pointer text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <LiquidIconButton
              onClick={() => setSearchOpen(true)}
              title="搜索 (⌘K)"
            >
              <Search className="h-4 w-4" />
            </LiquidIconButton>
          )}

          <LiquidIconButton
            onClick={() => setMulticaOpen(true)}
            active={Boolean(multicaStatus?.enabled)}
            title="Multica 同步设置"
          >
            <RefreshCw className="h-4 w-4" />
          </LiquidIconButton>

          <LiquidIconButton
            onClick={() => setDark((d) => !d)}
            title="切换浅色 / 深色外观"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </LiquidIconButton>

          <motion.button
            whileTap={{ scale: 0.94 }}
            transition={IOS_SPRING}
            onClick={() => setNewIdeaOpen(true)}
            className="ml-0.5 inline-flex h-9 cursor-pointer items-center gap-1 rounded-full bg-[var(--ios-blue)] px-3.5 text-[13px] font-semibold text-white shadow-[0_4px_12px_rgba(0,122,255,0.32),inset_0_1px_0_rgba(255,255,255,0.35)]"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>灵感</span>
          </motion.button>
        </div>
      </header>

      {/* ─── Main Spatial Kanban Stage (Clean, Low-Text, Content-First) ─── */}
      {viewMode === "board" && (
        <LayoutGroup id="ios-kanban">
          <main className="mx-auto grid min-h-0 w-full max-w-[1520px] flex-1 grid-cols-1 items-start gap-5 overflow-x-auto px-6 pt-3 pb-6 md:grid-cols-2 xl:grid-cols-4">
            {/* ═══ 1. 想法 (IDEA) ═══ */}
            <section className="ios-tray flex max-h-full min-h-0 flex-col rounded-[26px] p-3.5">
              <div className="flex items-center justify-between px-2.5 pt-1 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
                  <h2 className="text-[15px] font-semibold tracking-[-0.015em]">
                    想法
                  </h2>
                </div>
                <span className="font-mono-code rounded-full bg-black/[0.05] px-2 py-0.5 text-[11.5px] font-medium text-[var(--ink-secondary)] dark:bg-white/[0.08]">
                  {byCol("idea").length}
                </span>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto px-0.5 pb-2">
                {byCol("idea").map((card) => (
                  <motion.article
                    key={card.id}
                    layout
                    layoutId={`card-${card.id}`}
                    transition={IOS_SPRING}
                    onClick={() => setActiveCard(card)}
                    className="ios-card group cursor-pointer rounded-[20px] p-4"
                  >
                    <h3 className="line-clamp-2 text-[14.5px] leading-[1.42] font-medium tracking-[-0.01em]">
                      {card.title}
                    </h3>

                    <div className="mt-3 flex items-center justify-between">
                      <span className="rounded-full bg-black/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-tertiary)] dark:bg-white/[0.06]">
                        {card.tags[0] ? `#${card.tags[0]}` : "灵感"}
                      </span>

                      <motion.button
                        whileTap={{ scale: 0.92 }}
                        onClick={(e) => openSpecModal(card, e)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/[0.05] px-3 py-1 text-[12px] font-medium text-[var(--ink-secondary)] transition group-hover:bg-[var(--ios-blue)] group-hover:text-white dark:bg-white/[0.08]"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>立项</span>
                        <ArrowRight className="h-3 w-3" />
                      </motion.button>
                    </div>
                  </motion.article>
                ))}
              </div>
            </section>

            {/* ═══ 2. TODO (ACTIVE SPECS) ═══ */}
            <section className="ios-tray flex max-h-full min-h-0 flex-col rounded-[26px] p-3.5">
              <div className="flex items-center justify-between px-2.5 pt-1 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--ios-blue)] shadow-[0_0_8px_rgba(0,122,255,0.55)]" />
                  <h2 className="text-[15px] font-semibold tracking-[-0.015em]">
                    TODO
                  </h2>
                </div>
                <span className="font-mono-code rounded-full bg-black/[0.05] px-2 py-0.5 text-[11.5px] font-medium text-[var(--ink-secondary)] dark:bg-white/[0.08]">
                  {byCol("todo").length}
                </span>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto px-0.5 pb-2">
                {byCol("todo").map((card) => {
                  const stateKey = card.todoState ?? "ready";
                  const st = TODO_STATE_LABEL[stateKey];
                  const isShaking = rejectedCardId === card.id;
                  const isDragOver = dragOverCardId === card.id;
                  const total = card.verification.checklist.length;
                  const done = card.verification.checklist.filter(
                    (c) => c.passed,
                  ).length;

                  return (
                    <motion.article
                      key={card.id}
                      layout
                      layoutId={`card-${card.id}`}
                      animate={
                        isShaking ? { x: [0, -8, 7, -5, 3, 0] } : { x: 0 }
                      }
                      transition={isShaking ? { duration: 0.36 } : IOS_SPRING}
                      onClick={() => setActiveCard(card)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverCardId(card.id);
                      }}
                      onDragLeave={() => setDragOverCardId(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverCardId(null);
                        const file = e.dataTransfer.files?.[0];
                        if (file) handleUploadMedia(card.id, file, true);
                      }}
                      className={`ios-card cursor-pointer rounded-[20px] p-4 ${
                        isDragOver
                          ? "ring-2 ring-[var(--ios-blue)]"
                          : isShaking
                            ? "ring-2 ring-[var(--ios-pink)]"
                            : ""
                      }`}
                    >
                      {/* Clean Top Chips: Agent + Micro-State */}
                      <div className="flex items-center justify-between">
                        {card.assignee ? (
                          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink-secondary)]">
                            <span
                              className={`h-2 w-2 rounded-full ${agentColor(
                                card.assignee.provider,
                              )}`}
                            />
                            {card.assignee.displayName}
                          </span>
                        ) : (
                          <span className="text-[12px] text-[var(--ink-tertiary)]">
                            未指派
                          </span>
                        )}

                        <button
                          onClick={(e) => handleCycleTodoState(card, e)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${st.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                          {st.text}
                        </button>
                      </div>

                      {/* Concise Title Only (Zero Wall of Text!) */}
                      <h3 className="mt-2.5 line-clamp-2 text-[14.5px] leading-[1.4] font-medium tracking-[-0.01em]">
                        {card.title}
                      </h3>

                      {/* Smooth iOS Capsule Progress Bar */}
                      {total > 0 && (
                        <div className="mt-3 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.1]">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                stateKey === "blocked"
                                  ? "bg-[var(--ios-orange)]"
                                  : "bg-[var(--ios-blue)]"
                              }`}
                              style={{
                                width: `${Math.max(12, (done / total) * 100)}%`,
                              }}
                            />
                          </div>
                          <span className="font-mono-code text-[11px] text-[var(--ink-tertiary)]">
                            {done}/{total}
                          </span>
                        </div>
                      )}

                      {/* Compact Action Footer */}
                      <div className="mt-3 flex items-center justify-between pt-0.5">
                        {card.workspace?.herdrTerminalId ? (
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                await lumiApi.focusHerdr(
                                  card.workspace!.herdrTerminalId!,
                                );
                                showNotice(
                                  `已切换至终端 ${card.workspace!.herdrTerminalId}`,
                                );
                              } catch {
                                showNotice("请先打开 Herdr 窗口");
                              }
                            }}
                            className="font-mono-code cursor-pointer rounded-full bg-black/[0.045] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)] transition hover:bg-zinc-900 hover:text-white dark:bg-white/[0.08] dark:hover:bg-white dark:hover:text-zinc-950"
                          >
                            ⌘ {card.workspace.herdrTerminalId}
                          </button>
                        ) : (
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                await lumiApi.dispatchHerdr(card.id, "claude");
                                await loadBoard();
                                showNotice("已在 Herdr 拉起终端");
                              } catch {
                                showNotice("请先打开 Herdr");
                              }
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/[0.045] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] dark:bg-white/[0.08]"
                          >
                            <Play className="h-2.5 w-2.5 fill-current" /> 派单
                          </button>
                        )}

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={(e) => triggerFilePicker(card.id, true, e)}
                            title="上传截图或录屏并提测"
                            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition ${
                              isShaking
                                ? "bg-[var(--ios-pink)] text-white"
                                : "bg-black/[0.045] text-[var(--ink-secondary)] hover:bg-black/[0.09] dark:bg-white/[0.08]"
                            }`}
                          >
                            <Upload className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={(e) => handleTrySubmitVerify(card, e)}
                            className="cursor-pointer rounded-full bg-black/[0.05] px-3 py-1 text-[12px] font-medium text-[var(--ink-primary)] transition hover:bg-[var(--ios-indigo)] hover:text-white dark:bg-white/[0.09]"
                          >
                            提测
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </section>

            {/* ═══ 3. 待检验 (VISUAL E2E VERIFY) ═══ */}
            <section className="ios-tray flex max-h-full min-h-0 flex-col rounded-[26px] p-3.5">
              <div className="flex items-center justify-between px-2.5 pt-1 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--ios-indigo)] shadow-[0_0_8px_rgba(88,86,214,0.55)]" />
                  <h2 className="text-[15px] font-semibold tracking-[-0.015em]">
                    待检验
                  </h2>
                </div>
                <span className="font-mono-code rounded-full bg-black/[0.05] px-2 py-0.5 text-[11.5px] font-medium text-[var(--ink-secondary)] dark:bg-white/[0.08]">
                  {byCol("verify").length}
                </span>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto px-0.5 pb-2">
                {byCol("verify").map((card) => (
                  <motion.article
                    key={card.id}
                    layout
                    layoutId={`card-${card.id}`}
                    transition={IOS_SPRING}
                    onClick={() => {
                      setInspectIdx(0);
                      setActiveCard(card);
                    }}
                    className="ios-card cursor-pointer overflow-hidden rounded-[22px] p-2.5"
                  >
                    <ViewportPreview evidence={card.verification.evidence} />

                    <div className="px-1.5 pt-3 pb-1">
                      <h3 className="line-clamp-1 text-[14.5px] font-medium tracking-[-0.01em]">
                        {card.title}
                      </h3>

                      <div className="mt-3 flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectIdx(0);
                            setActiveCard(card);
                          }}
                          className="flex-1 cursor-pointer rounded-full bg-black/[0.05] py-1.5 text-[12.5px] font-medium text-[var(--ink-secondary)] transition hover:bg-black/[0.09] dark:bg-white/[0.08]"
                        >
                          审阅
                        </button>
                        <motion.button
                          whileTap={{ scale: 0.95 }}
                          onClick={(e) => handleApproveDone(card, e)}
                          className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-full bg-[var(--ios-green)] py-1.5 text-[12.5px] font-semibold text-white shadow-[0_4px_12px_rgba(52,199,89,0.3)]"
                        >
                          <Check className="h-3.5 w-3.5 stroke-[2.6]" />
                          通过
                        </motion.button>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            </section>

            {/* ═══ 4. 已完成 (HALL OF FAME) ═══ */}
            <section className="ios-tray flex max-h-full min-h-0 flex-col rounded-[26px] p-3.5">
              <div className="flex items-center justify-between px-2.5 pt-1 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--ios-green)] shadow-[0_0_8px_rgba(52,199,89,0.55)]" />
                  <h2 className="text-[15px] font-semibold tracking-[-0.015em]">
                    已完成
                  </h2>
                </div>
                <span className="font-mono-code rounded-full bg-black/[0.05] px-2 py-0.5 text-[11.5px] font-medium text-[var(--ink-secondary)] dark:bg-white/[0.08]">
                  {byCol("done").length}
                </span>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto px-0.5 pb-1">
                {byCol("done").map((card) => (
                  <motion.article
                    key={card.id}
                    layout
                    layoutId={`card-${card.id}`}
                    transition={IOS_SPRING}
                    onClick={() => {
                      setInspectIdx(0);
                      setActiveCard(card);
                    }}
                    className="ios-card cursor-pointer overflow-hidden rounded-[22px] p-2.5"
                  >
                    {card.verification.evidence.length > 0 && (
                      <ViewportPreview
                        evidence={card.verification.evidence}
                        compact
                        badgeText={card.trophy?.editionNumber ?? "#001"}
                      />
                    )}
                    <div className="px-1.5 pt-2.5 pb-1">
                      <h3 className="line-clamp-1 text-[14px] font-medium tracking-[-0.01em]">
                        {card.title}
                      </h3>
                      <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-[var(--ink-tertiary)]">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${agentColor(
                              card.assignee?.provider,
                            )}`}
                          />
                          {card.assignee?.displayName ?? "Verified"}
                        </span>
                        <span className="font-mono-code">
                          {card.trophy?.metrics?.cycleTimeMinutes ?? 30}m
                        </span>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            </section>
          </main>
        </LayoutGroup>
      )}

      {/* ─── Hall of Fame Bento Gallery ─── */}
      {viewMode === "bento" && (
        <main className="mx-auto w-full max-w-6xl flex-1 overflow-y-auto px-6 pt-6 pb-28">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {byCol("done").map((card) => (
              <div
                key={card.id}
                onClick={() => setActiveCard(card)}
                className="ios-card cursor-pointer overflow-hidden rounded-[24px] p-3"
              >
                {card.verification.evidence.length > 0 && (
                  <ViewportPreview
                    evidence={card.verification.evidence}
                    badgeText={`EDITION ${card.trophy?.editionNumber ?? "#001"}`}
                  />
                )}
                <div className="px-2 pt-3 pb-1">
                  <h3 className="text-[15.5px] font-semibold tracking-[-0.015em]">
                    {card.title}
                  </h3>
                  {card.trophy?.lumiQuote && (
                    <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
                      “{card.trophy.lumiQuote}”
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </main>
      )}

      {/* ─── Icebox View ─── */}
      {viewMode === "icebox" && (
        <main className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-6 pt-6 pb-28">
          {byCol("icebox").length === 0 ? (
            <div className="ios-tray rounded-[24px] p-12 text-center text-[14px] text-[var(--ink-tertiary)]">
              冰封舱暂无搁置灵感
            </div>
          ) : (
            <div className="space-y-2.5">
              {byCol("icebox").map((card) => (
                <div
                  key={card.id}
                  className="ios-card flex items-center justify-between rounded-[20px] px-5 py-4"
                >
                  <span className="text-[14.5px] font-medium">{card.title}</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={async () => {
                        await lumiApi.transitionColumn(card.id, "idea", "human");
                        await loadBoard();
                      }}
                      className="cursor-pointer rounded-full bg-[var(--ios-blue)] px-3.5 py-1 text-[12.5px] font-semibold text-white"
                    >
                      唤醒
                    </button>
                    <button
                      onClick={async () => {
                        await lumiApi.deleteCard(card.id);
                        await loadBoard();
                      }}
                      className="cursor-pointer rounded-full p-2 text-[var(--ink-tertiary)] hover:text-[var(--ios-pink)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {/* ─── CHIKA FUJIWARA DESKTOP PET (千花书记灵魂桌宠) ─── */}
      <ChikaDesktopPet
        pose={petPose}
        speech={petSpeech}
        bonkTrigger={bonkTrigger}
        celebrateTrigger={celebrateTrigger}
        blockedCount={blockedCount}
        verifyCount={byCol("verify").length}
        onPoseSelect={(nextPose, nextLine) => {
          setPetPose(nextPose);
          setPetSpeech(nextLine);
        }}
      />

      {/* ─── iOS Sheet 1: New Spark ─── */}
      <IosSheet
        open={newIdeaOpen}
        onOpenChange={setNewIdeaOpen}
        title="记录新灵感"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddIdea} className="space-y-4">
          <h2 className="text-[18px] font-semibold tracking-[-0.02em]">
            新灵感
          </h2>
          <input
            autoFocus
            required
            value={newIdeaTitle}
            onChange={(e) => setNewIdeaTitle(e.target.value)}
            placeholder="一句话描述你的想法..."
            className="ios-card w-full rounded-[16px] px-4 py-3 text-[15px] font-medium outline-none"
          />
          <textarea
            rows={3}
            value={newIdeaSummary}
            onChange={(e) => setNewIdeaSummary(e.target.value)}
            placeholder="补充细节备注（可选）..."
            className="ios-card w-full resize-none rounded-[16px] px-4 py-3 text-[14px] text-[var(--ink-secondary)] outline-none"
          />
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setNewIdeaOpen(false)}
              className="cursor-pointer rounded-full px-4 py-2 text-[14px] font-medium text-[var(--ink-secondary)]"
            >
              取消
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-full bg-[var(--ios-blue)] px-5 py-2 text-[14px] font-semibold text-white shadow-sm"
            >
              保存
            </button>
          </div>
        </form>
      </IosSheet>

      {/* ─── iOS Sheet 2: Spec Incubator (Idea -> TODO) ─── */}
      <IosSheet
        open={Boolean(specDraftCard)}
        onOpenChange={(o) => !o && setSpecDraftCard(null)}
        title="立项与技术方案"
        maxWidthClass="max-w-xl"
      >
        {specDraftCard && (
          <form onSubmit={handleConfirmSpec} className="space-y-4">
            <h2 className="text-[18px] font-semibold tracking-[-0.02em]">
              {specDraftCard.title}
            </h2>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-[var(--ink-secondary)]">
                技术方案
              </label>
              <textarea
                required
                minLength={10}
                rows={4}
                value={specText}
                onChange={(e) => setSpecText(e.target.value)}
                className="ios-card w-full rounded-[16px] p-3.5 text-[13.5px] leading-[1.55] outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-[var(--ink-secondary)]">
                验收清单（每行一项）
              </label>
              <textarea
                rows={3}
                value={specChecklistRaw}
                onChange={(e) => setSpecChecklistRaw(e.target.value)}
                className="ios-card w-full rounded-[16px] p-3.5 text-[13.5px] outline-none"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <select
                value={specAgent}
                onChange={(e) => setSpecAgent(e.target.value as AgentProvider)}
                className="ios-card rounded-[14px] px-3 py-2.5 text-[13px] font-medium outline-none"
              >
                {AGENT_OPTIONS.map((ag) => (
                  <option key={ag.provider} value={ag.provider}>
                    {ag.label}
                  </option>
                ))}
              </select>
              <input
                value={specBranch}
                onChange={(e) => setSpecBranch(e.target.value)}
                placeholder="Git 分支"
                className="ios-card font-mono-code rounded-[14px] px-3 py-2.5 text-[12.5px] outline-none"
              />
              <input
                value={specPane}
                onChange={(e) => setSpecPane(e.target.value)}
                placeholder="Herdr 终端 (如 t4)"
                className="ios-card font-mono-code rounded-[14px] px-3 py-2.5 text-[12.5px] outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="submit"
                className="cursor-pointer rounded-full bg-[var(--ios-blue)] px-6 py-2 text-[14px] font-semibold text-white shadow-sm"
              >
                移入 TODO
              </button>
            </div>
          </form>
        )}
      </IosSheet>

      {/* ─── iOS Sheet 3: Progressive Disclosure Detail & E2E Inspection ─── */}
      <IosSheet
        open={Boolean(activeCard)}
        onOpenChange={(o) => !o && setActiveCard(null)}
        title={activeCard?.title}
        maxWidthClass="max-w-4xl"
      >
        {activeCard && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Left Media Viewport */}
            <div className="space-y-3 md:col-span-7">
              {activeCard.verification.evidence.length > 0 ? (
                <ViewportPreview
                  evidence={activeCard.verification.evidence}
                  activeIdx={inspectIdx}
                  onIndexChange={setInspectIdx}
                  onTimeUpdateSec={setPinnedVideoSec}
                />
              ) : (
                <div
                  onClick={() =>
                    triggerFilePicker(
                      activeCard.id,
                      activeCard.column === "todo",
                    )
                  }
                  className="ios-tray flex aspect-[16/10] cursor-pointer flex-col items-center justify-center gap-2 rounded-[20px] text-[var(--ink-secondary)] transition hover:text-[var(--ios-blue)]"
                >
                  <Upload className="h-6 w-6" />
                  <span className="text-[13.5px] font-medium">
                    上传实机截图或录屏
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="flex gap-1.5 overflow-x-auto">
                  {activeCard.verification.evidence.map((ev, i) => (
                    <button
                      key={ev.id}
                      onClick={() => setInspectIdx(i)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-[12px] font-medium ${
                        i === inspectIdx
                          ? "bg-[var(--ios-blue)] text-white"
                          : "bg-black/[0.05] text-[var(--ink-secondary)] dark:bg-white/[0.08]"
                      }`}
                    >
                      证据 #{i + 1}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() =>
                    triggerFilePicker(
                      activeCard.id,
                      activeCard.column === "todo",
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/[0.05] px-3 py-1 text-[12px] font-medium text-[var(--ink-secondary)] dark:bg-white/[0.08]"
                >
                  <Upload className="h-3.5 w-3.5" /> 追加媒体
                </button>
              </div>
            </div>

            {/* Right Metadata, Spec & Actions (All secondary text lives cleanly here!) */}
            <div className="flex flex-col justify-between space-y-4 md:col-span-5">
              <div className="space-y-3">
                <div className="font-mono-code flex items-center gap-2 text-[12px] text-[var(--ink-tertiary)]">
                  <span>{activeCard.code}</span>
                  {activeCard.workspace?.branch && (
                    <>
                      <span>·</span>
                      <span className="truncate">
                        {activeCard.workspace.branch}
                      </span>
                    </>
                  )}
                </div>

                <h2 className="text-[18px] leading-[1.35] font-semibold tracking-[-0.02em]">
                  {activeCard.title}
                </h2>

                {activeCard.summary && (
                  <p className="text-[13.5px] leading-[1.55] text-[var(--ink-secondary)]">
                    {activeCard.summary}
                  </p>
                )}

                {activeCard.specMarkdown && (
                  <div className="ios-card whitespace-pre-wrap rounded-[16px] p-3.5 text-[13px] leading-[1.55] text-[var(--ink-secondary)]">
                    {activeCard.specMarkdown}
                  </div>
                )}

                {activeCard.verification.checklist.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {activeCard.verification.checklist.map((item, idx) => (
                      <button
                        key={`${item.label}-${idx}`}
                        onClick={() => handleToggleChecklist(activeCard, idx)}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] px-2 py-1.5 text-left text-[13px] hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            item.passed
                              ? "border-[var(--ios-green)] bg-[var(--ios-green)] text-white"
                              : "border-[var(--ink-tertiary)]"
                          }`}
                        >
                          {item.passed && <Check className="h-3 w-3" />}
                        </span>
                        <span
                          className={
                            item.passed ? "line-through opacity-60" : ""
                          }
                        >
                          {item.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Contextual Sheet Footer */}
              <div className="space-y-2.5 border-t border-[var(--hairline)] pt-4">
                {activeCard.column === "verify" && (
                  <>
                    <input
                      value={reworkNote}
                      onChange={(e) => setReworkNote(e.target.value)}
                      placeholder={`备注问题（当前时间码 ${formatTimecode(
                        pinnedVideoSec,
                      )}）...`}
                      className="ios-card w-full rounded-full px-4 py-2 text-[13px] outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleRejectToAgent(activeCard)}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-black/[0.06] py-2 text-[13.5px] font-medium text-[var(--ink-primary)] dark:bg-white/[0.1]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> 打回重修
                      </button>
                      <button
                        onClick={() => handleApproveDone(activeCard)}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[var(--ios-green)] py-2 text-[13.5px] font-semibold text-white shadow-sm"
                      >
                        <Check className="h-4 w-4 stroke-[2.5]" /> 验收归档
                      </button>
                    </div>
                  </>
                )}

                {activeCard.column === "idea" && (
                  <div className="flex justify-between">
                    <button
                      onClick={async () => {
                        await lumiApi.transitionColumn(
                          activeCard.id,
                          "icebox",
                          "human",
                        );
                        setActiveCard(null);
                        await loadBoard();
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)]"
                    >
                      <Archive className="h-4 w-4" /> 移入冰封
                    </button>
                    <button
                      onClick={() => {
                        const c = activeCard;
                        setActiveCard(null);
                        openSpecModal(c);
                      }}
                      className="cursor-pointer rounded-full bg-[var(--ios-blue)] px-5 py-2 text-[13.5px] font-semibold text-white"
                    >
                      立项排方案
                    </button>
                  </div>
                )}

                {activeCard.column === "todo" && (
                  <div className="flex justify-between">
                    <button
                      onClick={async () => {
                        await lumiApi.transitionColumn(
                          activeCard.id,
                          "icebox",
                          "human",
                        );
                        setActiveCard(null);
                        await loadBoard();
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] text-[var(--ink-tertiary)]"
                    >
                      <Archive className="h-4 w-4" /> 搁置
                    </button>
                    <button
                      onClick={() => handleTrySubmitVerify(activeCard)}
                      className="cursor-pointer rounded-full bg-[var(--ios-indigo)] px-5 py-2 text-[13.5px] font-semibold text-white"
                    >
                      提交待检验
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </IosSheet>

      {/* ─── iOS Sheet 4: Multica Sync ─── */}
      <IosSheet
        open={multicaOpen}
        onOpenChange={setMulticaOpen}
        title="Multica 同步"
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={async (e) => {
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
              showNotice(err instanceof Error ? err.message : "连接失败");
            } finally {
              setSyncingMultica(false);
            }
          }}
          className="space-y-3.5"
        >
          <h2 className="text-[18px] font-semibold">Multica 同步</h2>
          <input
            required
            value={multicaUrl}
            onChange={(e) => setMulticaUrl(e.target.value)}
            placeholder="服务地址 (如 http://127.0.0.1:8080)"
            className="ios-card font-mono-code w-full rounded-[14px] px-4 py-2.5 text-[13px] outline-none"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              value={multicaWs}
              onChange={(e) => setMulticaWs(e.target.value)}
              placeholder="Workspace"
              className="ios-card font-mono-code rounded-[14px] px-3.5 py-2.5 text-[13px] outline-none"
            />
            <input
              type="password"
              value={multicaToken}
              onChange={(e) => setMulticaToken(e.target.value)}
              placeholder={multicaStatus?.hasToken ? "已保存 Token" : "API Token"}
              className="ios-card font-mono-code rounded-[14px] px-3.5 py-2.5 text-[13px] outline-none"
            />
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={syncingMultica}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--ios-blue)] px-5 py-2 text-[13.5px] font-semibold text-white"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncingMultica ? "animate-spin" : ""}`}
              />
              立即同步
            </button>
          </div>
        </form>
      </IosSheet>

      {/* ─── Subtle Top-Center iOS Dynamic Island Toast ─── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.94 }}
            transition={IOS_SPRING}
            className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-zinc-950/90 px-4 py-2 text-[13px] font-medium text-white shadow-lg backdrop-blur-xl dark:bg-white/95 dark:text-zinc-950"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
