import React, { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  CornerDownLeft,
  Hand,
  Heart,
  Kanban,
  Lightbulb,
  Music,
  Soup,
  Timer,
  X,
} from "lucide-react";

import chikaWaveUrl from "./assets/chika-wave.png";
import chikaIdeaUrl from "./assets/chika-idea.png";
import chikaTodoUrl from "./assets/chika-todo.png";
import chikaVerifyUrl from "./assets/chika-verify.png";
import chikaDoneUrl from "./assets/chika-done.png";

type ChikaPose = "wave" | "idea" | "detective" | "fan" | "ramen";

const POSE_SOURCES: Record<ChikaPose, string> = {
  wave: chikaWaveUrl,
  idea: chikaIdeaUrl,
  detective: chikaTodoUrl,
  fan: chikaVerifyUrl,
  ramen: chikaDoneUrl,
};

const HEADPAT_LINES = [
  "嘿嘿～摸头也不会给你走后门哦……不过再摸一下也可以 ♡",
  "呜～发型要乱掉啦！我的黑蝴蝶结可不能歪！",
  "今天会长也很努力呢，本书记给你加 100 分♪",
];

const POKE_LINES: Array<{ pose: ChikaPose; line: string;ote: string }> = [
  {
    pose: "wave",
    line: "Don da Yo!（どんだよ！）书记千花随时待命♪",
    ote: "♪",
  },
  {
    pose: "detective",
    line: "恋爱侦探千花观察中……你是不是又想开新坑啦？🔍",
    ote: "🔍",
  },
  {
    pose: "fan",
    line: "不带实机截图提测的任务，统统吃我一记纸折扇！啪！",
    ote: "💢",
  },
  {
    pose: "idea",
    line: "有新灵感点左边的 💡 就能直接飞进 Herdr 看板哦！",
    ote: "✨",
  },
];

function sendToHost(payload: Record<string, unknown>) {
  window.webkit?.messageHandlers?.lumiHost?.postMessage(payload);
}

export const PetApp: React.FC = () => {
  const [pose, setPose] = useState<ChikaPose>("wave");
  const [speech, setSpeech] = useState<string | null>(
    "Don da Yo! 我是桌面千花书记，点我互动或打开 Herdr 看板吧♪",
  );
  const [speechAction, setSpeechAction] = useState<"openHerdr" | null>(null);
  const [hovered, setHovered] = useState(false);
  const [dancing, setDancing] = useState(false);
  const [impulseTick, setImpulseTick] = useState(0);
  const [emote, setEmote] = useState<string | null>(null);

  // VPet Companion Vitals
  const [xp, setXp] = useState(120);
  const [affinity, setAffinity] = useState(65);
  const [ramenCoins, setRamenCoins] = useState(3);
  const [petScale, setPetScale] = useState(1);

  // Kanban Live Snapshot from `~/.lumi`
  const [counts, setCounts] = useState({
    idea: 0,
    todo: 0,
    verify: 0,
    done: 0,
  });
  const [blockedCount, setBlockedCount] = useState(0);
  const [topTodoTitle, setTopTodoTitle] = useState<string>("");

  // Mini Panels: Quick Idea Input / Pomodoro / RPS Mini-Game
  const [activePanel, setActivePanel] = useState<"none" | "idea" | "rps">(
    "none",
  );
  const [ideaText, setIdeaText] = useState("");

  // Pomodoro Focus State
  const [pomoLeftSec, setPomoLeftSec] = useState<number | null>(null);

  // Refs for macOS click-through hit-box calculation
  const petBoxRef = useRef<HTMLDivElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const prevDoneRef = useRef<number | null>(null);
  const prevVerifyRef = useRef<number | null>(null);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);

  const level = Math.floor(xp / 100) + 1;

  const popEmote = useCallback((glyph: string) => {
    setEmote(glyph);
    window.setTimeout(() => {
      setEmote((c) => (c === glyph ? null : c));
    }, 1050);
  }, []);

  const say = useCallback(
    (nextPose: ChikaPose, text: string, action: "openHerdr" | null = null) => {
      setPose(nextPose);
      setSpeech(text);
      setSpeechAction(action);
    },
    [],
  );

  // Pre-decode all 5 RGBA textures once
  useEffect(() => {
    for (const src of Object.values(POSE_SOURCES)) {
      const img = new Image();
      img.src = src;
      img.decode?.().catch(() => {});
    }
    sendToHost({ type: "ready" });
  }, []);

  // Auto-hide speech bubble after 6.5s (unless Pomodoro/RPS active)
  useEffect(() => {
    if (!speech) return;
    const t = window.setTimeout(() => setSpeech(null), 6500);
    return () => window.clearTimeout(t);
  }, [speech, impulseTick]);

  // Stop Chika Dance after 5.4s
  useEffect(() => {
    if (!dancing) return;
    const t = window.setTimeout(() => setDancing(false), 5400);
    return () => window.clearTimeout(t);
  }, [dancing]);

  // Pomodoro Countdown Loop
  useEffect(() => {
    if (pomoLeftSec === null) return;
    if (pomoLeftSec <= 0) {
      setPomoLeftSec(null);
      setXp((x) => x + 30);
      setRamenCoins((r) => r + 2);
      setAffinity((a) => Math.min(999, a + 10));
      sendToHost({ type: "reward", xpDelta: 30, ramenDelta: 2, affinityDelta: 10 });
      confetti({ particleCount: 35, spread: 55, origin: { x: 0.65, y: 0.65 } });
      popEmote("🍅✨");
      say(
        "ramen",
        "专注 25 分钟圆满达成！奖励 +2 碗拉面币，快起身喝口水活动下肩膀吧～",
      );
      return;
    }
    const timer = window.setInterval(() => {
      setPomoLeftSec((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pomoLeftSec, popEmote, say]);

  // Receive Live Kanban & Menu Events from Swift Host
  useEffect(() => {
    window.__onLumiHostEvent = (payload) => {
      if (payload.petState) {
        setXp(payload.petState.xp);
        setAffinity(payload.petState.affinity);
        setRamenCoins(payload.petState.ramenCoins);
        if (payload.petState.scale) setPetScale(payload.petState.scale);
      }

      if (payload.stats?.counts) {
        const nextCounts = payload.stats.counts;
        setCounts(nextCounts);
        if (payload.topTodoTitle !== undefined) {
          setTopTodoTitle(payload.topTodoTitle);
        }
        if (payload.blockedCount !== undefined) {
          setBlockedCount(payload.blockedCount);
        }

        // Detect live Kanban milestones!
        if (
          prevDoneRef.current !== null &&
          nextCounts.done > prevDoneRef.current
        ) {
          confetti({
            particleCount: 45,
            spread: 65,
            origin: { x: 0.7, y: 0.7 },
          });
          setImpulseTick((n) => n + 1);
          popEmote("🍜 +2");
          say(
            "ramen",
            "哇！！看板有任务验收通关啦！奖励 +50 XP 与 +2 拉面币♪",
            "openHerdr",
          );
          sendToHost({
            type: "reward",
            xpDelta: 50,
            ramenDelta: 2,
            affinityDelta: 8,
          });
        } else if (
          prevVerifyRef.current !== null &&
          nextCounts.verify > prevVerifyRef.current
        ) {
          setImpulseTick((n) => n + 1);
          popEmote("🔍");
          say(
            "fan",
            `报告会长！有 ${nextCounts.verify} 项任务已提交实机证据，点气泡回 Herdr 验收！`,
            "openHerdr",
          );
        }

        prevDoneRef.current = nextCounts.done;
        prevVerifyRef.current = nextCounts.verify;
      }

      if (payload.type === "hoverState" && typeof payload.hovered === "boolean") {
        setHovered(payload.hovered);
      }

      if (payload.type === "snapshotPreview") {
        setHovered(true);
        say(
          "wave",
          "Don da Yo! 桌面千花书记已连接 Herdr 看板，随时待命♪",
          "openHerdr",
        );
      }

      if (payload.type === "menuCommand") {
        if (payload.command === "dance") {
          setDancing(true);
          popEmote("♪ ♫");
          say("wave", "♪ ヨーイドン！チカっとチカ千花っ♡");
        } else if (payload.command === "idea") {
          setActivePanel("idea");
          sendToHost({ type: "focusInput", active: true });
        } else if (payload.command === "pomodoro") {
          setPomoLeftSec(25 * 60);
          say(
            "detective",
            topTodoTitle
              ? `千花伴读开启！专注攻克「${topTodoTitle.slice(0, 18)}」🔍`
              : "25 分钟深度专注开始！本书记陪你一起冲刺 🔍",
          );
        }
      }
    };
    return () => {
      window.__onLumiHostEvent = undefined;
    };
  }, [popEmote, say, topTodoTitle]);

  // Continuously report exact interactive DOM rectangles to Swift for pixel-accurate click-through!
  useEffect(() => {
    const syncRects = () => {
      const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
      for (const el of [
        petBoxRef.current,
        bubbleRef.current,
        dockRef.current,
        panelRef.current,
      ]) {
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          rects.push({
            x: Math.floor(r.left) - 6,
            y: Math.floor(r.top) - 6,
            w: Math.ceil(r.width) + 12,
            h: Math.ceil(r.height) + 12,
          });
        }
      }
      sendToHost({ type: "hitRects", rects });
    };

    syncRects();
    const id = window.setInterval(syncRects, 120);
    return () => window.clearInterval(id);
  }, [speech, hovered, activePanel, pomoLeftSec, petScale]);

  // Wellness & Idle Autonomous Soul Loop (every 45s subtle check)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (speech || activePanel !== "none" || pomoLeftSec !== null) return;
      if (blockedCount > 0) {
        say(
          "detective",
          `会长～有 ${blockedCount} 个终端正在等待确认，点我去 Herdr 看看？`,
          "openHerdr",
        );
      } else if (counts.verify > 0) {
        say(
          "fan",
          `待检验列还有 ${counts.verify} 项产物没盖章哦，点我打开看板～`,
          "openHerdr",
        );
      }
    }, 45000);
    return () => window.clearInterval(id);
  }, [speech, activePanel, pomoLeftSec, blockedCount, counts.verify, say]);

  const handlePetMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const startX = e.screenX;
    const startY = e.screenY;
    pointerDownPos.current = { x: startX, y: startY };
    let draggingStarted = false;

    const onMove = (ev: MouseEvent) => {
      const dist = Math.hypot(ev.screenX - startX, ev.screenY - startY);
      if (!draggingStarted && dist > 4) {
        draggingStarted = true;
        sendToHost({ type: "dragBegin" });
      }
      if (draggingStarted) {
        sendToHost({ type: "dragUpdate" });
      }
    };

    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      if (draggingStarted) {
        sendToHost({ type: "dragEnd" });
      }
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handlePetClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (pointerDownPos.current) {
      const dist = Math.hypot(
        e.screenX - pointerDownPos.current.x,
        e.screenY - pointerDownPos.current.y,
      );
      if (dist > 5) return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const relY = (e.clientY - rect.top) / rect.height;
    setImpulseTick((n) => n + 1);

    // Top 38% = Headpat (摸头杀)!
    if (relY < 0.38) {
      const line =
        HEADPAT_LINES[Math.floor(Math.random() * HEADPAT_LINES.length)]!;
      setAffinity((a) => a + 2);
      sendToHost({ type: "reward", xpDelta: 5, ramenDelta: 0, affinityDelta: 2 });
      popEmote("♡ +2");
      say("wave", line);
    } else {
      const pick = POKE_LINES[impulseTick % POKE_LINES.length]!;
      popEmote(pick.ote);
      say(pick.pose, pick.line);
    }
  };

  const handleFeedRamen = () => {
    if (ramenCoins <= 0) {
      popEmote("🍜?");
      say(
        "fan",
        "拉面币不够啦！在 Herdr 验收一张卡片或赢一把猜拳就能赚拉面币哦♪",
      );
      return;
    }
    setRamenCoins((r) => r - 1);
    setAffinity((a) => a + 15);
    setXp((x) => x + 20);
    setImpulseTick((n) => n + 1);
    sendToHost({ type: "reward", xpDelta: 20, ramenDelta: -1, affinityDelta: 15 });
    popEmote("🍜 ♡+15");
    say("ramen", "吸溜——！！特浓豚骨叉烧拉面太幸福啦！元气满满继续督工！");
  };

  const handlePlayRps = (userMove: "✊" | "✌️" | "✋") => {
    const moves: Array<"✊" | "✌️" | "✋"> = ["✊", "✌️", "✋"];
    const chikaMove = moves[Math.floor(Math.random() * 3)]!;
    const win =
      (userMove === "✊" && chikaMove === "✌️") ||
      (userMove === "✌️" && chikaMove === "✋") ||
      (userMove === "✋" && chikaMove === "✊");
    const draw = userMove === chikaMove;

    setActivePanel("none");
    setImpulseTick((n) => n + 1);

    if (win) {
      setRamenCoins((r) => r + 1);
      setXp((x) => x + 15);
      sendToHost({ type: "reward", xpDelta: 15, ramenDelta: 1, affinityDelta: 5 });
      popEmote("🎉 +1🍜");
      say(
        "fan",
        `我出 ${chikaMove}！呜哇居然输给会长了……愿赌服输，送你 1 枚拉面币！`,
      );
    } else if (draw) {
      popEmote("⚡");
      say("wave", `我也是 ${chikaMove}！心有灵犀平局～再来一局吗？`);
    } else {
      popEmote("♪");
      say("ramen", `哼哼～我出 ${chikaMove}！本书记大获全胜！快去写代码吧♪`);
    }
  };

  const submitIdea = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = ideaText.trim();
    if (!trimmed) return;
    sendToHost({ type: "createIdea", title: trimmed });
    setIdeaText("");
    setActivePanel("none");
    sendToHost({ type: "focusInput", active: false });
    popEmote("✨");
    say("idea", `「${trimmed.slice(0, 16)}」已秒记入 Herdr 看板第一列！`, "openHerdr");
  };

  const urgentBadge = counts.verify + blockedCount;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ transform: `scale(${petScale})`, transformOrigin: "100% 100%" }}
      className="flex h-full w-full flex-col items-end justify-end pr-4 pb-3"
    >
      {/* ─── 1. Quick Idea Input or RPS Mini-Game Popover ─── */}
      {activePanel === "idea" && (
        <form
          ref={(el) => {
            panelRef.current = el;
          }}
          onSubmit={submitIdea}
          className="pet-glass anim-pop-in mb-2 flex w-[264px] items-center gap-1.5 rounded-full px-3 py-1.5"
        >
          <input
            autoFocus
            value={ideaText}
            onChange={(e) => setIdeaText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setActivePanel("none");
                sendToHost({ type: "focusInput", active: false });
              }
            }}
            placeholder="记一条新想法进 Herdr..."
            className="flex-1 bg-transparent text-[12.5px] outline-none"
          />
          <button
            type="submit"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#007AFF] text-white"
          >
            <CornerDownLeft className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActivePanel("none");
              sendToHost({ type: "focusInput", active: false });
            }}
            className="cursor-pointer text-zinc-400 hover:text-zinc-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {activePanel === "rps" && (
        <div
          ref={(el) => {
            panelRef.current = el;
          }}
          className="pet-glass anim-pop-in mb-2 flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium"
        >
          <span>跟千花猜拳:</span>
          {(["✊", "✌️", "✋"] as const).map((m) => (
            <button
              key={m}
              onClick={() => handlePlayRps(m)}
              className="cursor-pointer rounded-full px-2 py-0.5 text-[15px] transition hover:scale-125 hover:bg-black/5"
            >
              {m}
            </button>
          ))}
        </div>
      )}

      {/* ─── 2. Speech Bubble ─── */}
      {speech && activePanel === "none" && (
        <div
          key={`bubble-${speech.slice(0, 12)}`}
          ref={bubbleRef}
          onClick={() => {
            if (speechAction === "openHerdr") {
              sendToHost({ type: "openHerdrBoard" });
            }
            setSpeech(null);
          }}
          className="pet-glass anim-pop-in mb-2.5 max-w-[252px] cursor-pointer rounded-[18px] rounded-br-[6px] px-3.5 py-2.5 text-[12.5px] leading-[1.45] font-medium"
        >
          <div>{speech}</div>
          {speechAction === "openHerdr" && (
            <div className="pet-accent mt-1 text-[11px] font-semibold">
              ↗ 点击在 Herdr 中打开看板
            </div>
          )}
        </div>
      )}

      {/* ─── 3. Main Interactive Stage: Radial Glass Dock + Chika Figure ─── */}
      <div className="flex items-end">
        {/* Hover Vitals + Radial Action Pill Dock */}
        {hovered && (
          <div
            ref={dockRef}
            className="anim-dock-slide mr-2.5 mb-1.5 flex flex-col items-end gap-1.5"
          >
            {/* VPet Vitals Pill */}
            <div className="pet-glass font-mono-num flex items-center gap-2 rounded-full px-2.5 py-1 text-[10.5px] font-semibold">
              <span className="text-pink-400">Lv.{level}</span>
              <span className="inline-flex items-center gap-0.5 text-rose-400">
                <Heart className="h-2.5 w-2.5 fill-current" />
                {affinity}
              </span>
              <span>🍜{ramenCoins}</span>
            </div>

            {/* 6 Desktop Pet Action Buttons */}
            <div className="pet-glass grid grid-cols-3 gap-1 rounded-[16px] p-1.5">
              <button
                onClick={() => sendToHost({ type: "openHerdrBoard" })}
                title={`打开 Herdr 看板 (待办 ${counts.todo} · 待检 ${counts.verify})`}
                className="relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition hover:bg-[#007AFF]/20 hover:text-[#64D2FF]"
              >
                <Kanban className="h-3.5 w-3.5" />
                {urgentBadge > 0 && (
                  <span className="font-mono-num absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#FF2D55] px-1 text-[9px] font-bold text-white">
                    {urgentBadge}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setActivePanel((p) => (p === "idea" ? "none" : "idea"));
                  sendToHost({ type: "focusInput", active: true });
                }}
                title="快速记灵感进第一列"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition hover:bg-amber-500/20 hover:text-amber-400"
              >
                <Lightbulb className="h-3.5 w-3.5" />
              </button>

              <button
                onClick={() => {
                  if (pomoLeftSec !== null) {
                    setPomoLeftSec(null);
                    say("wave", "番茄钟已暂停，随时再叫我伴读哦♪");
                  } else {
                    setPomoLeftSec(25 * 60);
                    say(
                      "detective",
                      topTodoTitle
                        ? `25 分钟伴读开始！专注攻克「${topTodoTitle.slice(0, 16)}」🔍`
                        : "25 分钟番茄钟开始！千花陪你安静写代码 🔍",
                    );
                  }
                }}
                title={pomoLeftSec !== null ? "结束番茄钟" : "开启 25 分钟番茄钟伴读"}
                className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition ${
                  pomoLeftSec !== null
                    ? "bg-[#FF2D55] text-white"
                    : "hover:bg-rose-500/20 hover:text-rose-400"
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
              </button>

              <button
                onClick={() => {
                  setDancing(true);
                  popEmote("♪ ♫");
                  say("wave", "♪ ヨーイドン！チカっとチカ千花っ♡ 书记舞应援！");
                }}
                title="跳书记舞 ♪"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition hover:bg-pink-500/20 hover:text-pink-400"
              >
                <Music className="h-3.5 w-3.5" />
              </button>

              <button
                onClick={handleFeedRamen}
                title={`投喂拉面 (剩余 ${ramenCoins} 枚)`}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition hover:bg-orange-500/20 hover:text-orange-400"
              >
                <Soup className="h-3.5 w-3.5" />
              </button>

              <button
                onClick={() =>
                  setActivePanel((p) => (p === "rps" ? "none" : "rps"))
                }
                title="猜拳赢拉面币"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition hover:bg-indigo-500/20 hover:text-indigo-400"
              >
                <Hand className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ─── Chika Animated Figure ─── */}
        <div
          ref={petBoxRef}
          onMouseDown={handlePetMouseDown}
          onClick={handlePetClick}
          className="relative flex h-[172px] w-[158px] cursor-grab flex-col items-center justify-end active:cursor-grabbing"
        >
          {/* Floating Emote Particle */}
          {emote && (
            <div
              key={`${emote}-${impulseTick}`}
              className="anim-emote pointer-events-none absolute top-0 right-2 z-30 text-[16px] font-bold text-pink-400 drop-shadow-sm"
            >
              {emote}
            </div>
          )}

          {/* Jelly Impulse + Continuous Breathing / Chika Dance */}
          <div
            key={`imp-${impulseTick}`}
            className={`relative z-10 mb-3.5 h-[146px] w-[146px] ${
              impulseTick > 0 ? "anim-jelly" : ""
            }`}
            style={{ transformOrigin: "50% 96%" }}
          >
            <div
              style={{
                transformOrigin: "50% 95%",
                clipPath: "inset(-24px -24px 0px -24px round 0 0 28px 28px)",
              }}
              className={`relative h-full w-full ${
                dancing ? "anim-chika-dance" : "anim-breathe"
              }`}
            >
              {(Object.entries(POSE_SOURCES) as Array<[ChikaPose, string]>).map(
                ([key, src]) => (
                  <img
                    key={key}
                    src={src}
                    alt={`Chika ${key}`}
                    decoding="sync"
                    loading="eager"
                    draggable={false}
                    className="pointer-events-none absolute inset-0 h-full w-full object-contain object-bottom drop-shadow-[0_10px_18px_rgba(15,23,42,0.25)] transition-opacity duration-150"
                    style={{
                      opacity: key === pose ? 1 : 0,
                      willChange: "opacity",
                    }}
                  />
                ),
              )}
            </div>
          </div>

          {/* Liquid Glass Nameplate Pedestal (z-20 cleanly in front of bust lower edge) */}
          <div className="pet-glass pointer-events-none absolute bottom-0 z-20 flex h-7 min-w-[126px] items-center justify-center gap-1.5 rounded-full px-3.5 text-[11px] font-semibold">
            {pomoLeftSec !== null ? (
              <span className="font-mono-num text-[#FF375F]">
                🍅 {Math.floor(pomoLeftSec / 60)}:
                {String(pomoLeftSec % 60).padStart(2, "0")}
              </span>
            ) : urgentBadge > 0 ? (
              <span className="pet-accent">
                待检 {counts.verify} · 施工 {counts.todo}
              </span>
            ) : (
              <span className="opacity-85">千花书记 · Lv.{level}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
