import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Command,
  CornerDownLeft,
  FolderGit2,
  Layers,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Terminal,
  Trophy,
  X,
} from "lucide-react";
import type { LumiColumn } from "@lumi-board/schema";
import { INITIAL_CARDS, type StudioCard } from "./data/seedBoard";
import { ViewportPreview } from "./components/ViewportPreview";

/**
 * 120Hz Physics Spring Matrix (see docs/DESIGN_SYSTEM.md §5.1)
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

const MOOD_META: Record<
  LumiMood,
  { img: string; tag: string; line: string }
> = {
  idea: {
    img: "/mascot/lumi-state-idea.png",
    tag: "书记待命",
    line: "有新灵感按 N 随手记下，随时叫我梳理 Spec。",
  },
  todo: {
    img: "/mascot/lumi-state-todo.png",
    tag: "千花侦探巡检",
    line: "t4 Codex 正在施工 · t7 Claude 等待转码参数确认。",
  },
  verify: {
    img: "/mascot/lumi-state-verify.png",
    tag: "端到端验货官",
    line: "2 项提测已附实机录屏，悬停缩略图即可逐帧刮擦审阅。",
  },
  done: {
    img: "/mascot/lumi-state-done.png",
    tag: "交付达成",
    line: "已归档入驻荣誉墙！今晚值得奖励一碗特浓拉面。",
  },
  gate_reject: {
    img: "/mascot/lumi-state-verify.png",
    tag: "门禁拦截 · ハリセン",
    line: "驳回提测：缺少实机截图或录屏证据，补齐后方可进入待检验。",
  },
};

const AGENT_BADGE: Record<string, { dot: string; label: string }> = {
  codex: { dot: "bg-emerald-500", label: "Codex" },
  claude: { dot: "bg-amber-600", label: "Claude" },
  agy: { dot: "bg-blue-500", label: "AGY" },
  openclaw: { dot: "bg-pink-500", label: "OpenClaw" },
  multica: { dot: "bg-indigo-500", label: "Multica" },
};

const EditionPlaque: React.FC<{
  card: StudioCard;
  onSelect: (card: StudioCard) => void;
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
      {/* Subtle 6% Apple-Wallet Titanium Pointer Specular Sheen */}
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
          EDITION {card.editionNumber ?? "#025"}
        </span>
        <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-600 dark:text-emerald-400">
          <Check className="h-3 w-3 stroke-[2.4]" />
          Verified {card.shippedDate ?? "12.03"}
        </span>
      </div>

      {card.frames && card.frames.length > 0 && (
        <div className="mb-2.5">
          <ViewportPreview frames={card.frames} compact />
        </div>
      )}

      <h3 className="line-clamp-2 text-[13px] leading-[1.42] font-medium tracking-[-0.008em] text-[var(--ink-primary)]">
        {card.title}
      </h3>

      <div className="mt-2.5 flex items-center justify-between border-t border-[var(--hairline)] pt-2 text-[11px] text-[var(--ink-tertiary)]">
        <div className="flex items-center gap-1.5">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              AGENT_BADGE[card.agent?.provider ?? "agy"]?.dot ?? "bg-zinc-400"
            }`}
          />
          <span>{card.agent?.name ?? "Human + AI"}</span>
        </div>
        <span className="font-mono-code">{card.cycleMinutes ?? 32}m cycle</span>
      </div>
    </motion.div>
  );
};

export const App: React.FC = () => {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("theme") === "dark";
  });
  const [viewMode, setViewMode] = useState<"board" | "bento">("board");
  const [cards, setCards] = useState<StudioCard[]>(INITIAL_CARDS);
  const [mood, setMood] = useState<LumiMood>("todo");
  const [podOpen, setPodOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("pod") === "open";
  });
  const [rejectedCardId, setRejectedCardId] = useState<string | null>(null);
  const [inspectingCard, setInspectingCard] = useState<StudioCard | null>(null);
  const [inspectFrameIdx, setInspectFrameIdx] = useState(0);
  const [reworkNote, setReworkNote] = useState("");
  const [newIdeaOpen, setNewIdeaOpen] = useState(false);
  const [newIdeaTitle, setNewIdeaTitle] = useState("");
  const [cmdOpen, setCmdOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [agentFilter, setAgentFilter] = useState<string>("all");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  // Global Keyboard Shortcuts (⌘K, N, Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (
        e.key.toLowerCase() === "n" &&
        !cmdOpen &&
        !inspectingCard &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setNewIdeaOpen(true);
        setMood("idea");
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setInspectingCard(null);
        setPodOpen(false);
        setNewIdeaOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cmdOpen, inspectingCard]);

  const filteredCards = useMemo(() => {
    return cards.filter((c) => {
      if (agentFilter !== "all" && c.agent?.provider !== agentFilter) {
        return false;
      }
      if (
        searchQuery.trim() &&
        !`${c.title} ${c.summary} ${c.code}`
          .toLowerCase()
          .includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [cards, agentFilter, searchQuery]);

  const byCol = (col: LumiColumn) =>
    filteredCards.filter((c) => c.column === col);

  // Action 1: Capture New Spark into Column 1
  const handleAddIdea = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIdeaTitle.trim()) return;
    const next: StudioCard = {
      id: `c-idea-${Date.now()}`,
      code: `LUMI-${112 + cards.length}`,
      title: newIdeaTitle.trim(),
      summary: "新捕获原始灵感，待梳理技术边界与端到端验收标准。",
      column: "idea",
      sourceNote: "Just now · Studio",
    };
    setCards((prev) => [next, ...prev]);
    setNewIdeaTitle("");
    setNewIdeaOpen(false);
    setMood("idea");
  };

  // Action 2: Promote Idea -> TODO with Spec
  const handlePromoteToTodo = (card: StudioCard) => {
    setCards((prev) =>
      prev.map((c) =>
        c.id === card.id
          ? {
              ...c,
              column: "todo",
              todoState: "ready",
              agent: { provider: "agy", name: "Antigravity" },
              branch: `feat/${c.code.toLowerCase()}`,
              stepsDone: 0,
              stepsTotal: 3,
              specBullets: [
                "明确输入输出 Schema 与边界条件",
                "完成核心逻辑实现与类型检查",
                "采集实机截图或录屏提交第三列验收",
              ],
            }
          : c,
      ),
    );
    setMood("todo");
  };

  // Action 3: Attempt TODO -> Verify (Enforces Visual Proof-of-Work Gate!)
  const handleTrySubmitVerify = (card: StudioCard, attachDemoProof = false) => {
    const hasProof =
      attachDemoProof || (card.frames && card.frames.length > 0);
    if (!hasProof) {
      setRejectedCardId(card.id);
      setMood("gate_reject");
      setPodOpen(true);
      window.setTimeout(() => setRejectedCardId(null), 520);
      return;
    }

    setCards((prev) =>
      prev.map((c) =>
        c.id === card.id
          ? {
              ...c,
              column: "verify",
              durationLabel: "0:11 · E2E",
              checksPassed: c.specBullets?.length ?? 3,
              frames: c.frames ?? [
                {
                  timecode: "00:03.0",
                  label: `${c.code} · Live Capture`,
                  scene: "multica-sync",
                  assertion: "✓ 端到端交互流与实机截图核验通过",
                },
                {
                  timecode: "00:09.4",
                  label: `${c.code} · Final State`,
                  scene: "bento-trophy",
                  assertion: "✓ 零控制台报错 · 帧率稳定 60fps",
                },
              ],
            }
          : c,
      ),
    );
    setPodOpen(false);
    setMood("verify");
  };

  // Action 4: Human Sign-off Verify -> Done (Hall of Fame Minting)
  const handleApproveDone = (card: StudioCard) => {
    const doneCount = cards.filter((c) => c.column === "done").length;
    setCards((prev) =>
      prev.map((c) =>
        c.id === card.id
          ? {
              ...c,
              column: "done",
              editionNumber: `#0${25 + doneCount}`,
              shippedDate: "12.03",
              cycleMinutes: 34,
            }
          : c,
      ),
    );
    setInspectingCard(null);
    setMood("done");
  };

  // Action 5: Annotated Frame Reject Verify -> TODO (Building)
  const handleRejectToAgent = (card: StudioCard) => {
    const pinnedFrame =
      card.frames?.[inspectFrameIdx]?.timecode ?? "00:00.0";
    const reason =
      reworkNote.trim() || `帧 ${pinnedFrame} 细节间距需微调，已回传终端复现`;
    setCards((prev) =>
      prev.map((c) =>
        c.id === card.id
          ? {
              ...c,
              column: "todo",
              todoState: "building",
              summary: `[打回微调 @ ${pinnedFrame}] ${reason}`,
            }
          : c,
      ),
    );
    setReworkNote("");
    setInspectingCard(null);
    setMood("todo");
  };

  const activeMood = MOOD_META[mood];

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      {/* ─── Top Studio Chrome Bar (48px, Apple/Linear Restraint) ─── */}
      <header className="lumi-glass z-30 flex h-12 shrink-0 items-center justify-between border-b border-[var(--hairline)] px-4">
        {/* Left: Workspace Identity & Live Protocol Bridges */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-[7px] bg-zinc-900 text-[11px] font-semibold text-white shadow-xs dark:bg-white dark:text-zinc-950">
              L
            </div>
            <span className="text-[13.5px] font-semibold tracking-[-0.015em]">
              Lumi Board
            </span>
            <span className="font-mono-code rounded bg-black/[0.04] px-1.5 py-0.5 text-[10.5px] text-[var(--ink-tertiary)] dark:bg-white/[0.06]">
              v0.2
            </span>
          </div>

          <div className="hidden h-3.5 w-[1px] bg-[var(--hairline)] md:block" />

          {/* Ecosystem Status Micro-Pills */}
          <div className="hidden items-center gap-1.5 text-[11.5px] text-[var(--ink-secondary)] lg:flex">
            <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              MCP · 4 Agents
            </span>
            <span className="text-[var(--ink-tertiary)]">·</span>
            <span className="font-mono-code inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px]">
              <Terminal className="h-3 w-3 text-[var(--ink-tertiary)]" />
              Herdr GPUI
            </span>
            <span className="text-[var(--ink-tertiary)]">·</span>
            <span className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px]">
              <Layers className="h-3 w-3 text-[var(--ink-tertiary)]" />
              Multica Sync
            </span>
          </div>
        </div>

        {/* Center: View Segmented Switcher & Agent Filter */}
        <div className="flex items-center gap-2">
          <LayoutGroup id="top-view-tabs">
            <div className="flex items-center rounded-[8px] bg-black/[0.045] p-0.5 dark:bg-white/[0.06]">
              {(
                [
                  { key: "board", label: "四列看板" },
                  { key: "bento", label: "荣誉展柜" },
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
            <span>检索或指令...</span>
            <kbd className="font-mono-code rounded bg-black/[0.05] px-1 text-[10px] dark:bg-white/[0.08]">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right: Theme Switch + Meta Muse × Chika "Lumi Pod" */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setDark((d) => !d)}
            aria-label="Toggle theme"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] border border-[var(--hairline)] text-[var(--ink-secondary)] transition hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {/* ─── LUMI POD (Dynamic Island × Meta Muse Charm Capsule) ─── */}
          <div className="relative">
            <motion.button
              layout
              transition={SPRING_SNAPPY}
              onClick={() => setPodOpen((v) => !v)}
              className={`flex h-8 cursor-pointer items-center gap-2 rounded-full border pr-3 pl-1 transition ${
                mood === "gate_reject"
                  ? "border-pink-500/40 bg-pink-500/[0.08]"
                  : "border-[var(--hairline)] bg-white/85 hover:border-pink-400/40 dark:bg-[#191C23]"
              }`}
            >
              <div className="relative h-6 w-6 shrink-0 overflow-hidden rounded-full bg-[#F5F5F7] ring-1 ring-black/5 dark:bg-zinc-800 dark:ring-white/10">
                <motion.img
                  key={activeMood.img}
                  initial={{ scale: 0.88, opacity: 0 }}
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
              <span className="max-w-[210px] truncate text-[11.5px] font-medium text-[var(--ink-secondary)]">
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

            {/* Expanded Lumi Companion Card */}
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

                  {/* State Switcher Preview Strip */}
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
        </div>

        <div className="font-mono-code hidden items-center gap-3 text-[11px] text-[var(--ink-tertiary)] sm:flex">
          <span>~/.lumi/cards/*.md</span>
          <span>·</span>
          <span>PoW Visual Gate: Enforced</span>
        </div>
      </div>

      {/* ─── Main Workspace Stage ─── */}
      {viewMode === "board" ? (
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
                      className="lumi-card rounded-[10px] p-2.5"
                    >
                      <input
                        autoFocus
                        value={newIdeaTitle}
                        onChange={(e) => setNewIdeaTitle(e.target.value)}
                        placeholder="输入最原始的想法，回车落盘..."
                        className="w-full bg-transparent text-[13px] font-medium outline-none placeholder:text-[var(--ink-tertiary)]"
                      />
                      <div className="mt-2 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setNewIdeaOpen(false)}
                          className="cursor-pointer rounded px-2 py-0.5 text-[11px] text-[var(--ink-tertiary)]"
                        >
                          取消
                        </button>
                        <button
                          type="submit"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-white dark:bg-white dark:text-zinc-950"
                        >
                          记录 <CornerDownLeft className="h-2.5 w-2.5" />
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
                    <h3 className="text-[13.5px] leading-[1.42] font-medium tracking-[-0.008em] text-[var(--ink-primary)]">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-[12px] leading-[1.5] text-[var(--ink-secondary)]">
                      {card.summary}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between pt-0.5">
                      <span className="font-mono-code text-[10.5px] text-[var(--ink-tertiary)]">
                        {card.sourceNote}
                      </span>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => handlePromoteToTodo(card)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] bg-black/[0.04] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] opacity-85 transition group-hover:bg-zinc-900 group-hover:text-white dark:bg-white/[0.06] dark:group-hover:bg-white dark:group-hover:text-zinc-950"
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
                  方案就绪 & 施工中
                </span>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto px-0.5 py-1">
                {byCol("todo").map((card) => {
                  const isBuilding = card.todoState === "building";
                  const isBlocked = card.todoState === "blocked";
                  const isShaking = rejectedCardId === card.id;
                  const stepsTotal = card.stepsTotal ?? 3;
                  const stepsDone = card.stepsDone ?? 0;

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
                      className={`lumi-card rounded-[10px] p-3 ${
                        isBlocked
                          ? "ring-1 ring-amber-500/35"
                          : isShaking
                            ? "ring-1 ring-pink-500/60"
                            : ""
                      }`}
                    >
                      {/* Top Micro-Status Header */}
                      <div className="flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-code text-[var(--ink-tertiary)]">
                            {card.code}
                          </span>
                          <span className="text-[var(--ink-tertiary)]">·</span>
                          {isBuilding && (
                            <span className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-500" />
                              Building
                            </span>
                          )}
                          {isBlocked && (
                            <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                              Blocked
                            </span>
                          )}
                          {card.todoState === "ready" && (
                            <span className="text-[var(--ink-tertiary)]">
                              Ready
                            </span>
                          )}
                        </div>

                        {card.agent && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-black/[0.04] px-2 py-0.5 text-[10.5px] font-medium text-[var(--ink-secondary)] dark:bg-white/[0.06]">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                AGENT_BADGE[card.agent.provider]?.dot ??
                                "bg-zinc-400"
                              }`}
                            />
                            {card.agent.name}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-1.5 text-[13.5px] leading-[1.42] font-medium tracking-[-0.008em] text-[var(--ink-primary)]">
                        {card.title}
                      </h3>

                      {isBlocked && card.blockedReason ? (
                        <div className="mt-2 rounded-[6px] bg-amber-500/[0.08] px-2 py-1.5 text-[11.5px] leading-[1.4] text-amber-800 dark:text-amber-300">
                          {card.blockedReason}
                        </div>
                      ) : (
                        <p className="mt-1 line-clamp-2 text-[12px] leading-[1.48] text-[var(--ink-secondary)]">
                          {card.summary}
                        </p>
                      )}

                      {/* Segmented 2px Step Progress */}
                      <div className="mt-2.5 flex items-center gap-1">
                        {Array.from({ length: stepsTotal }).map((_, i) => (
                          <div
                            key={i}
                            className={`h-[2px] flex-1 rounded-full ${
                              i < stepsDone
                                ? isBlocked
                                  ? "bg-amber-500"
                                  : "bg-blue-500"
                                : "bg-black/[0.08] dark:bg-white/[0.1]"
                            }`}
                          />
                        ))}
                        <span className="font-mono-code ml-1.5 text-[10px] text-[var(--ink-tertiary)]">
                          {stepsDone}/{stepsTotal}
                        </span>
                      </div>

                      {/* Footer: Branch + Herdr Terminal + PoW Submit Gate */}
                      <div className="mt-2.5 flex items-center justify-between border-t border-[var(--hairline)] pt-2 text-[10.5px] text-[var(--ink-tertiary)]">
                        <div className="font-mono-code flex items-center gap-2 truncate">
                          {card.branch && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <FolderGit2 className="h-3 w-3 shrink-0" />
                              <span className="max-w-[105px] truncate">
                                {card.branch}
                              </span>
                            </span>
                          )}
                          {card.herdrPane && (
                            <span className="rounded bg-black/[0.045] px-1.5 py-0.5 text-[var(--ink-secondary)] dark:bg-white/[0.07]">
                              ⌘ {card.herdrPane}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          {isShaking ? (
                            <button
                              onClick={() => handleTrySubmitVerify(card, true)}
                              className="cursor-pointer rounded-[6px] bg-pink-600 px-2 py-0.5 text-[10.5px] font-medium text-white"
                            >
                              + 附截图提测
                            </button>
                          ) : (
                            <button
                              onClick={() => handleTrySubmitVerify(card, false)}
                              className="cursor-pointer rounded-[6px] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] transition hover:bg-black/[0.05] hover:text-[var(--ink-primary)] dark:hover:bg-white/[0.08]"
                              title="无截图提测将触发 Lumi 门禁阻尼拦截"
                            >
                              提测 →
                            </button>
                          )}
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
                    {/* 16:10 Interactive Hover-Scrubbing Viewport */}
                    {card.frames && (
                      <div
                        onClick={() => {
                          setInspectFrameIdx(0);
                          setInspectingCard(card);
                        }}
                        className="cursor-pointer"
                      >
                        <ViewportPreview
                          frames={card.frames}
                          durationLabel={card.durationLabel}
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
                          {card.checksPassed ?? 3} E2E checks
                        </span>
                      </div>

                      <h3
                        onClick={() => {
                          setInspectFrameIdx(0);
                          setInspectingCard(card);
                        }}
                        className="mt-1 cursor-pointer text-[13.5px] leading-[1.4] font-medium tracking-[-0.008em] text-[var(--ink-primary)] hover:underline"
                      >
                        {card.title}
                      </h3>

                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2">
                        <button
                          onClick={() => {
                            setInspectFrameIdx(0);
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
                      setInspectFrameIdx(0);
                      setInspectingCard(c);
                    }}
                  />
                ))}
              </div>
            </section>
          </main>
        </LayoutGroup>
      ) : (
        /* ─── Hall of Fame Bento Gallery View ─── */
        <main className="mx-auto w-full max-w-6xl flex-1 overflow-y-auto p-6">
          <div className="mb-6 flex items-end justify-between border-b border-[var(--hairline)] pb-4">
            <div>
              <div className="font-mono-code text-[11px] uppercase tracking-wider text-[var(--ink-tertiary)]">
                Season 2026 · Q4 Verified Releases
              </div>
              <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">
                交付荣誉展柜 · Hall of Fame
              </h1>
            </div>
            <div className="font-mono-code flex items-center gap-6 text-right">
              <div>
                <div className="text-[18px] font-semibold">
                  {byCol("done").length}
                </div>
                <div className="text-[11px] text-[var(--ink-tertiary)]">
                  Verified Editions
                </div>
              </div>
              <div>
                <div className="text-[18px] font-semibold">32m</div>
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
                onSelect={(c) => setInspectingCard(c)}
              />
            ))}
          </div>
        </main>
      )}

      {/* ─── Cinema Verification & Frame-Pin Rework Sheet ─── */}
      <AnimatePresence>
        {inspectingCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setInspectingCard(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={SPRING_SPATIAL}
              onClick={(e) => e.stopPropagation()}
              className="lumi-card grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-[16px] md:grid-cols-12"
            >
              {/* Left 7 Cols: High-Res Frame Scrubber */}
              <div className="flex flex-col justify-between bg-[#090A0D] p-4 md:col-span-7">
                <div>
                  <div className="mb-3 flex items-center justify-between text-[11.5px] text-white/60">
                    <span className="font-mono-code">{inspectingCard.code}</span>
                    <span className="font-mono-code">
                      Frame{" "}
                      {inspectingCard.frames?.[inspectFrameIdx]?.timecode ??
                        "Verified"}
                    </span>
                  </div>
                  {inspectingCard.frames && (
                    <ViewportPreview
                      frames={inspectingCard.frames}
                      durationLabel={inspectingCard.durationLabel}
                      activeIdx={inspectFrameIdx}
                      onFrameChange={setInspectFrameIdx}
                    />
                  )}
                </div>

                {inspectingCard.frames && inspectingCard.frames.length > 1 && (
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {inspectingCard.frames.map((f, i) => (
                      <button
                        key={f.timecode}
                        onClick={() => setInspectFrameIdx(i)}
                        className={`cursor-pointer rounded-[8px] border p-2 text-left transition ${
                          i === inspectFrameIdx
                            ? "border-white/40 bg-white/[0.09] text-white"
                            : "border-white/10 bg-white/[0.02] text-white/50 hover:text-white/80"
                        }`}
                      >
                        <div className="font-mono-code text-[10px]">
                          {f.timecode}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] font-medium">
                          {f.label}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right 5 Cols: Spec Checklist & Frame-Pinned Decision */}
              <div className="flex flex-col justify-between p-5 md:col-span-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-[16px] leading-[1.38] font-semibold tracking-[-0.015em]">
                      {inspectingCard.title}
                    </h2>
                    <button
                      onClick={() => setInspectingCard(null)}
                      className="cursor-pointer rounded-md p-1 text-[var(--ink-tertiary)] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-2 text-[12.5px] leading-[1.55] text-[var(--ink-secondary)]">
                    {inspectingCard.summary}
                  </p>

                  {inspectingCard.specBullets && (
                    <div className="mt-4 space-y-2 border-t border-[var(--hairline)] pt-3.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-tertiary)]">
                        端到端核验清单
                      </div>
                      {inspectingCard.specBullets.map((item) => (
                        <div
                          key={item}
                          className="flex items-start gap-2 text-[12px] text-[var(--ink-secondary)]"
                        >
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {inspectingCard.column === "verify" ? (
                  <div className="mt-6 space-y-2.5 border-t border-[var(--hairline)] pt-3.5">
                    <input
                      value={reworkNote}
                      onChange={(e) => setReworkNote(e.target.value)}
                      placeholder={`锚定帧 ${
                        inspectingCard.frames?.[inspectFrameIdx]?.timecode ??
                        "00:00"
                      } 填写打回意见（可选）...`}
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
                ) : (
                  <div className="font-mono-code mt-6 border-t border-[var(--hairline)] pt-3 text-[11px] text-emerald-600 dark:text-emerald-400">
                    ✓ EDITION {inspectingCard.editionNumber} · 已永久归档荣誉墙
                  </div>
                )}
              </div>
            </motion.div>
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
              className="lumi-glass w-full max-w-lg overflow-hidden rounded-[14px] shadow-2xl ring-1 ring-black/10 dark:ring-white/12"
            >
              <div className="flex items-center gap-2.5 border-b border-[var(--hairline)] px-3.5 py-2.5">
                <Command className="h-4 w-4 text-[var(--ink-tertiary)]" />
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索卡片单号、分支，或执行快捷指令..."
                  className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-[var(--ink-tertiary)]"
                />
              </div>
              <div className="p-1.5 text-[12.5px]">
                <button
                  onClick={() => {
                    setCmdOpen(false);
                    setNewIdeaOpen(true);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[8px] px-3 py-2 text-left hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                >
                  <span>新建原始灵感卡片（进入第一列 想法）</span>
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
                    setViewMode((m) => (m === "board" ? "bento" : "board"));
                    setCmdOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[8px] px-3 py-2 text-left hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                >
                  <span>切换 四列看板 / 荣誉展柜 Bento 视图</span>
                  <kbd className="font-mono-code text-[11px] text-[var(--ink-tertiary)]">
                    View
                  </kbd>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
