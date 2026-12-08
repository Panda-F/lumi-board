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
type PetLocale = "en" | "zh";

const POSE_SOURCES: Record<ChikaPose, string> = {
  wave: chikaWaveUrl,
  idea: chikaIdeaUrl,
  detective: chikaTodoUrl,
  fan: chikaVerifyUrl,
  ramen: chikaDoneUrl,
};

const PET_COPY = {
  en: {
    welcome:
      "Don da Yo! Chika is synced with your Herdr Kanban — tap me or open the board♪",
    snapshot:
      "Don da Yo! Chika Desktop Pet is linked to Herdr Board & standing by♪",
    openHerdrCta: "↗ Open Lumi Board in Herdr",
    ideaPlaceholder: "Capture an idea to Herdr...",
    rpsLabel: "RPS:",
    pedestalStatus: (verify: number, todo: number) =>
      `Verify ${verify} · Active ${todo}`,
    pedestalIdle: (lv: number) => `Chika · Lv.${lv}`,
    tipBoard: (todo: number, verify: number) =>
      `Open Herdr Board (TODO ${todo} · Verify ${verify})`,
    tipIdea: "Quick-capture idea to Column 1",
    tipPomoStop: "Stop Pomodoro",
    tipPomoStart: "Start 25m focus Pomodoro",
    tipDance: "Chika Dance ♪",
    tipRamen: (coins: number) => `Feed Ramen (${coins} coins left)`,
    tipRps: "Play Rock-Paper-Scissors for Ramen Coins",
    headpats: [
      "Hehe~ headpats won't bypass the E2E screenshot gate... maybe one more pat ♡",
      "Waa~ don't mess up my hair! My black ribbon has to stay centered!",
      "You're working super hard today! Secretary Chika awards you 100 points♪",
    ],
    pokes: [
      {
        pose: "wave" as ChikaPose,
        line: "Don da Yo! Secretary Chika standing by on your desktop♪",
        emote: "♪",
      },
      {
        pose: "detective" as ChikaPose,
        line: "Detective Chika investigating... starting a shiny new side quest? 🔍",
        emote: "🔍",
      },
      {
        pose: "fan" as ChikaPose,
        line: "Submitting without real E2E screenshots gets my paper fan! Smack!",
        emote: "💢",
      },
      {
        pose: "idea" as ChikaPose,
        line: "Got a spark? Tap 💡 to beam it straight into Herdr Column 1!",
        emote: "✨",
      },
    ],
    pomoDone:
      "25m focus session complete! +2 Ramen Coins earned — stretch your shoulders~",
    pomoStopped: "Pomodoro paused. Call me anytime for focus company♪",
    pomoStarted: (title: string) =>
      title
        ? `25m focus started! Tackling "${title.slice(0, 20)}" 🔍`
        : "25m deep focus started! Chika is cheering for you 🔍",
    doneMilestone:
      "Woohoo!! A card was verified into Done! +50 XP & +2 Ramen Coins♪",
    verifyMilestone: (n: number) =>
      `${n} task(s) submitted E2E proof — tap to review in Herdr!`,
    danceLine: "♪ Yo-i Don! Chikatto Chika Chika~♡",
    blockedNudge: (n: number) =>
      `${n} agent terminal(s) need your input — check Herdr?`,
    verifyNudge: (n: number) =>
      `${n} item(s) waiting in Verify — tap to inspect in Herdr~`,
    noRamen:
      "Out of Ramen Coins! Approve a card in Herdr or win RPS to earn more♪",
    fedRamen:
      "Slurp~!! Rich tonkotsu chashu ramen is pure bliss! Full energy restored!",
    rpsWin: (m: string) =>
      `I played ${m}! Waa you beat me... fair and square, +1 Ramen Coin!`,
    rpsDraw: (m: string) => `I played ${m} too! It's a tie — rematch?`,
    rpsLose: (m: string) =>
      `Hehe~ I played ${m}! Secretary Chika wins! Back to shipping code♪`,
    ideaSaved: (t: string) =>
      `"${t.slice(0, 18)}" saved straight to Herdr Column 1!`,
  },
  zh: {
    welcome:
      "Don da Yo! 我是桌面千花书记，点我互动或打开 Herdr 看板吧♪",
    snapshot:
      "Don da Yo! 桌面千花书记已连接 Herdr 看板，随时待命♪",
    openHerdrCta: "↗ 点击在 Herdr 中打开看板",
    ideaPlaceholder: "记一条新想法进 Herdr...",
    rpsLabel: "猜拳:",
    pedestalStatus: (verify: number, todo: number) =>
      `待检 ${verify} · 施工 ${todo}`,
    pedestalIdle: (lv: number) => `千花书记 · Lv.${lv}`,
    tipBoard: (todo: number, verify: number) =>
      `打开 Herdr 看板 (待办 ${todo} · 待检 ${verify})`,
    tipIdea: "快速记灵感进第一列",
    tipPomoStop: "结束番茄钟",
    tipPomoStart: "开启 25 分钟番茄钟伴读",
    tipDance: "跳书记舞 ♪",
    tipRamen: (coins: number) => `投喂拉面 (剩余 ${coins} 枚)`,
    tipRps: "猜拳赢拉面币",
    headpats: [
      "嘿嘿～摸头也不会给你走后门哦……不过再摸一下也可以 ♡",
      "呜～发型要乱掉啦！我的黑蝴蝶结可不能歪！",
      "今天会长也很努力呢，本书记给你加 100 分♪",
    ],
    pokes: [
      {
        pose: "wave" as ChikaPose,
        line: "Don da Yo!（どんだよ！）书记千花随时待命♪",
        emote: "♪",
      },
      {
        pose: "detective" as ChikaPose,
        line: "恋爱侦探千花观察中……你是不是又想开新坑啦？🔍",
        emote: "🔍",
      },
      {
        pose: "fan" as ChikaPose,
        line: "不带实机截图提测的任务，统统吃我一记纸折扇！啪！",
        emote: "💢",
      },
      {
        pose: "idea" as ChikaPose,
        line: "有新灵感点左边的 💡 就能直接飞进 Herdr 看板哦！",
        emote: "✨",
      },
    ],
    pomoDone:
      "专注 25 分钟圆满达成！奖励 +2 碗拉面币，快起身喝口水活动下肩膀吧～",
    pomoStopped: "番茄钟已暂停，随时再叫我伴读哦♪",
    pomoStarted: (title: string) =>
      title
        ? `25 分钟伴读开始！专注攻克「${title.slice(0, 16)}」🔍`
        : "25 分钟番茄钟开始！千花陪你安静写代码 🔍",
    doneMilestone:
      "哇！！看板有任务验收通关啦！奖励 +50 XP 与 +2 拉面币♪",
    verifyMilestone: (n: number) =>
      `报告会长！有 ${n} 项任务已提交实机证据，点气泡回 Herdr 验收！`,
    danceLine: "♪ ヨーイドン！チカっとチカ千花っ♡ 书记舞应援！",
    blockedNudge: (n: number) =>
      `会长～有 ${n} 个终端正在等待确认，点我去 Herdr 看看？`,
    verifyNudge: (n: number) =>
      `待检验列还有 ${n} 项产物没盖章哦，点我打开看板～`,
    noRamen:
      "拉面币不够啦！在 Herdr 验收一张卡片或赢一把猜拳就能赚拉面币哦♪",
    fedRamen:
      "吸溜——！！特浓豚骨叉烧拉面太幸福啦！元气满满继续督工！",
    rpsWin: (m: string) =>
      `我出 ${m}！呜哇居然输给会长了……愿赌服输，送你 1 枚拉面币！`,
    rpsDraw: (m: string) => `我也是 ${m}！心有灵犀平局～再来一局吗？`,
    rpsLose: (m: string) =>
      `哼哼～我出 ${m}！本书记大获全胜！快去写代码吧♪`,
    ideaSaved: (t: string) =>
      `「${t.slice(0, 16)}」已秒记入 Herdr 看板第一列！`,
  },
};

function sendToHost(payload: Record<string, unknown>) {
  window.webkit?.messageHandlers?.lumiHost?.postMessage(payload);
}

interface SpringRigState {
  // Vertical hop spring (px)
  y: number;
  vy: number;
  // Squash & stretch spring (dimensionless delta: + means wider/shorter)
  sq: number;
  vSq: number;
  // Rotational tilt spring (deg) + target from cursor/drag
  rot: number;
  vRot: number;
  targetRot: number;
  // Horizontal parallax spring (px) + target
  px: number;
  vPx: number;
  targetPx: number;
  // Smooth Chika Dance weight (0..1) so start/stop never snaps
  danceWeight: number;
  dancingTarget: number;
  // Bubble micro-pulse spring when text updates while already open
  bScale: number;
  vbScale: number;
}

export const PetApp: React.FC = () => {
  const [locale, setLocale] = useState<PetLocale>("en");
  const copy = PET_COPY[locale];
  const [pose, setPose] = useState<ChikaPose>("wave");
  const [speechOpen, setSpeechOpen] = useState(true);
  const [displaySpeech, setDisplaySpeech] = useState<string>(
    PET_COPY.en.welcome,
  );
  const [speechAction, setSpeechAction] = useState<"openHerdr" | null>(null);
  const [hovered, setHovered] = useState(false);
  const [dancing, setDancing] = useState(false);
  const [emoteItem, setEmoteItem] = useState<{ id: number; glyph: string } | null>(
    null,
  );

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

  // Mini Panels: Quick Idea Input / RPS Mini-Game
  const [activePanel, setActivePanel] = useState<"none" | "idea" | "rps">(
    "none",
  );
  const [ideaText, setIdeaText] = useState("");
  const [pomoLeftSec, setPomoLeftSec] = useState<number | null>(null);

  // Refs for macOS click-through hit-box calculation & 120Hz physics rig
  const petBoxRef = useRef<HTMLDivElement | null>(null);
  const stageMotionRef = useRef<HTMLDivElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const bubbleInnerRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const ideaFormRef = useRef<HTMLFormElement | null>(null);
  const rpsBoxRef = useRef<HTMLDivElement | null>(null);
  const ideaInputRef = useRef<HTMLInputElement | null>(null);

  const prevDoneRef = useRef<number | null>(null);
  const prevVerifyRef = useRef<number | null>(null);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const pokeCounterRef = useRef(0);
  const speechTimerRef = useRef<number | null>(null);

  const rigRef = useRef<SpringRigState>({
    y: 0,
    vy: 0,
    sq: 0,
    vSq: 0,
    rot: 0,
    vRot: 0,
    targetRot: 0,
    px: 0,
    vPx: 0,
    targetPx: 0,
    danceWeight: 0,
    dancingTarget: 0,
    bScale: 0,
    vbScale: 0,
  });

  const level = Math.floor(xp / 100) + 1;

  const injectImpulse = useCallback(
    (opts: { vy?: number; vSq?: number; vRot?: number }) => {
      const r = rigRef.current;
      if (opts.vy !== undefined) r.vy = Math.max(-280, Math.min(220, r.vy + opts.vy));
      if (opts.vSq !== undefined) r.vSq = Math.max(-3.4, Math.min(3.4, r.vSq + opts.vSq));
      if (opts.vRot !== undefined) r.vRot = Math.max(-90, Math.min(90, r.vRot + opts.vRot));
    },
    [],
  );

  const popEmote = useCallback((glyph: string) => {
    const id = Date.now() + Math.random();
    setEmoteItem({ id, glyph });
    window.setTimeout(() => {
      setEmoteItem((cur) => (cur?.id === id ? null : cur));
    }, 1050);
  }, []);

  const say = useCallback(
    (nextPose: ChikaPose, text: string, action: "openHerdr" | null = null) => {
      setPose(nextPose);
      setDisplaySpeech(text);
      setSpeechAction(action);
      setSpeechOpen((wasOpen) => {
        if (wasOpen) {
          rigRef.current.vbScale = 1.35;
        }
        return true;
      });

      if (speechTimerRef.current !== null) {
        window.clearTimeout(speechTimerRef.current);
      }
      speechTimerRef.current = window.setTimeout(() => {
        setSpeechOpen(false);
      }, 6800);
    },
    [],
  );

  // Sync dancing target into physics rig so transitions are 100% continuous
  useEffect(() => {
    rigRef.current.dancingTarget = dancing ? 1 : 0;
  }, [dancing]);

  // 120Hz ProMotion Damped Harmonic Spring Physics Loop (Zero React Re-renders!)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    const startTs = lastTs;

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const elapsed = (now - startTs) / 1000;
      const r = rigRef.current;

      // 1. Smoothly blend Chika Dance weight (0 <-> 1) with exponential damper
      const blendRate = r.dancingTarget > r.danceWeight ? 5.8 : 4.2;
      r.danceWeight += (r.dancingTarget - r.danceWeight) * (1 - Math.exp(-blendRate * dt));

      // 2. Vertical Hop Hooke's Law Spring (stiffness 260, damping 17.5)
      const ay = -260 * r.y - 17.5 * r.vy;
      r.vy += ay * dt;
      r.y += r.vy * dt;

      // 3. Jelly Squash & Stretch Spring (stiffness 310, damping 18.5)
      const aSq = -310 * r.sq - 18.5 * r.vSq;
      r.vSq += aSq * dt;
      r.sq += r.vSq * dt;

      // 4. Cursor Lean + Drag Pendulum Tilt Spring (stiffness 175, damping 15.5)
      const aRot = 175 * (r.targetRot - r.rot) - 15.5 * r.vRot;
      r.vRot += aRot * dt;
      r.rot += r.vRot * dt;

      // 5. Horizontal Parallax Spring (stiffness 160, damping 16)
      const aPx = 160 * (r.targetPx - r.px) - 16 * r.vPx;
      r.vPx += aPx * dt;
      r.px += r.vPx * dt;

      // 6. Dual-harmonic organic breathing + blended Chika Dance sway
      const w = r.danceWeight;
      const breathY =
        (Math.sin(elapsed * 1.72) * -3.8 + Math.sin(elapsed * 3.44) * -0.55) *
        (1 - w * 0.75);
      const breathRot = Math.sin(elapsed * 1.72 - 0.55) * 1.12 * (1 - w * 0.75);

      const dancePhase = elapsed * 5.6;
      const danceX = Math.sin(dancePhase) * 9.5 * w;
      const danceY = -Math.abs(Math.sin(dancePhase)) * 11.5 * w;
      const danceRot = Math.sin(dancePhase) * 5.8 * w;
      const danceSq = Math.cos(dancePhase * 2) * 0.028 * w;

      const tx = r.px + danceX;
      const ty = breathY + danceY + r.y;
      const rot = breathRot + danceRot + r.rot;
      const sx = Math.max(0.86, Math.min(1.16, 1 + r.sq + danceSq));
      const sy = Math.max(0.86, Math.min(1.16, 1 - r.sq * 0.92 - danceSq * 0.85));

      if (stageMotionRef.current) {
        stageMotionRef.current.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      }

      // 7. Subtle elastic pulse on speech bubble content swap
      if (Math.abs(r.bScale) > 0.0005 || Math.abs(r.vbScale) > 0.0005) {
        const ab = -340 * r.bScale - 21 * r.vbScale;
        r.vbScale += ab * dt;
        r.bScale += r.vbScale * dt;
        if (bubbleInnerRef.current) {
          const bs = 1 + r.bScale;
          bubbleInnerRef.current.style.transform = `scale(${bs.toFixed(4)})`;
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Pre-decode all 5 RGBA textures once
  useEffect(() => {
    for (const src of Object.values(POSE_SOURCES)) {
      const img = new Image();
      img.src = src;
      img.decode?.().catch(() => {});
    }
    sendToHost({ type: "ready" });
    speechTimerRef.current = window.setTimeout(() => {
      setSpeechOpen(false);
    }, 6800);
    return () => {
      if (speechTimerRef.current !== null) {
        window.clearTimeout(speechTimerRef.current);
      }
    };
  }, []);

  // Auto-focus input smoothly when Idea bubble opens
  useEffect(() => {
    if (activePanel === "idea") {
      const id = window.setTimeout(() => ideaInputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [activePanel]);

  // Stop Chika Dance smoothly after 5.6s
  useEffect(() => {
    if (!dancing) return;
    const t = window.setTimeout(() => setDancing(false), 5600);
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
      injectImpulse({ vy: -180, vSq: -2.2 });
      popEmote("🍅✨");
      say("ramen", copy.pomoDone);
      return;
    }
    const timer = window.setInterval(() => {
      setPomoLeftSec((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pomoLeftSec, copy.pomoDone, injectImpulse, popEmote, say]);

  // Receive Live Kanban, Pointer & Menu Events from Swift Host
  useEffect(() => {
    window.__onLumiHostEvent = (payload) => {
      if (payload.locale === "en" || payload.locale === "zh") {
        setLocale((prev) => {
          if (prev !== payload.locale) {
            setDisplaySpeech((cur) =>
              cur === PET_COPY[prev].welcome
                ? PET_COPY[payload.locale!].welcome
                : cur,
            );
          }
          return payload.locale!;
        });
      }
      const activeCopy =
        payload.locale === "zh"
          ? PET_COPY.zh
          : payload.locale === "en"
            ? PET_COPY.en
            : PET_COPY[locale];

      if (payload.type === "pointer") {
        const r = rigRef.current;
        if (payload.dragging) {
          const vx = payload.dragVx ?? 0;
          r.targetRot = Math.max(-9.5, Math.min(9.5, -vx * 0.012));
          r.targetPx = Math.max(-4, Math.min(4, vx * 0.004));
        } else {
          const rx = payload.rx ?? 0;
          r.targetRot = rx * 2.4;
          r.targetPx = rx * 3.0;
        }
        return;
      }

      if (payload.type === "dragLanded") {
        const r = rigRef.current;
        r.targetRot = 0;
        r.targetPx = 0;
        injectImpulse({ vy: 95, vSq: 1.85 });
        return;
      }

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

        if (
          prevDoneRef.current !== null &&
          nextCounts.done > prevDoneRef.current
        ) {
          confetti({
            particleCount: 45,
            spread: 65,
            origin: { x: 0.7, y: 0.7 },
          });
          injectImpulse({ vy: -210, vSq: -2.4, vRot: 28 });
          popEmote("🍜 +2");
          say("ramen", activeCopy.doneMilestone, "openHerdr");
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
          injectImpulse({ vy: -165, vSq: -1.9 });
          popEmote("🔍");
          say(
            "fan",
            activeCopy.verifyMilestone(nextCounts.verify),
            "openHerdr",
          );
        }

        prevDoneRef.current = nextCounts.done;
        prevVerifyRef.current = nextCounts.verify;
      }

      if (payload.type === "hoverState" && typeof payload.hovered === "boolean") {
        setHovered(payload.hovered);
        if (!payload.hovered) {
          rigRef.current.targetRot = 0;
          rigRef.current.targetPx = 0;
        }
      }

      if (payload.type === "snapshotPreview") {
        setHovered(true);
        say("wave", activeCopy.snapshot, "openHerdr");
      }

      if (payload.type === "menuCommand") {
        if (payload.command === "dance") {
          setDancing(true);
          injectImpulse({ vy: -140, vSq: -1.6 });
          popEmote("♪ ♫");
          say("wave", activeCopy.danceLine);
        } else if (payload.command === "idea") {
          setActivePanel("idea");
          sendToHost({ type: "focusInput", active: true });
        } else if (payload.command === "pomodoro") {
          setPomoLeftSec(25 * 60);
          injectImpulse({ vy: -120, vSq: -1.4 });
          say("detective", activeCopy.pomoStarted(topTodoTitle));
        }
      }
    };
    return () => {
      window.__onLumiHostEvent = undefined;
    };
  }, [injectImpulse, locale, popEmote, say, topTodoTitle]);

  // Continuously report exact interactive DOM rectangles (only open surfaces!) to Swift
  useEffect(() => {
    const syncRects = () => {
      const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
      const candidates: Array<HTMLElement | null> = [
        petBoxRef.current,
        speechOpen && activePanel === "none" ? bubbleRef.current : null,
        hovered ? dockRef.current : null,
        activePanel === "idea" ? ideaFormRef.current : null,
        activePanel === "rps" ? rpsBoxRef.current : null,
      ];
      for (const el of candidates) {
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          rects.push({
            x: Math.floor(r.left) - 8,
            y: Math.floor(r.top) - 8,
            w: Math.ceil(r.width) + 16,
            h: Math.ceil(r.height) + 16,
          });
        }
      }
      sendToHost({ type: "hitRects", rects });
    };

    syncRects();
    const id = window.setInterval(syncRects, 110);
    return () => window.clearInterval(id);
  }, [speechOpen, hovered, activePanel, pomoLeftSec, petScale]);

  // Wellness & Idle Autonomous Soul Loop (every 45s subtle check)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (speechOpen || activePanel !== "none" || pomoLeftSec !== null) return;
      if (blockedCount > 0) {
        injectImpulse({ vy: -120, vSq: -1.5 });
        say("detective", copy.blockedNudge(blockedCount), "openHerdr");
      } else if (counts.verify > 0) {
        injectImpulse({ vy: -110, vSq: -1.4 });
        say("fan", copy.verifyNudge(counts.verify), "openHerdr");
      }
    }, 45000);
    return () => window.clearInterval(id);
  }, [speechOpen, activePanel, pomoLeftSec, blockedCount, counts.verify, copy, injectImpulse, say]);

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
        injectImpulse({ vy: -85, vSq: -1.3 });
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
    const relX = (e.clientX - rect.left) / rect.width - 0.5;

    // Top 38% = Affectionate Headpat squish + sway!
    if (relY < 0.38) {
      const line =
        copy.headpats[Math.floor(Math.random() * copy.headpats.length)]!;
      setAffinity((a) => a + 2);
      sendToHost({ type: "reward", xpDelta: 5, ramenDelta: 0, affinityDelta: 2 });
      injectImpulse({ vy: 95, vSq: 2.15, vRot: relX >= 0 ? 38 : -38 });
      popEmote("♡ +2");
      say("wave", line);
    } else {
      const idx = pokeCounterRef.current++;
      const pick = copy.pokes[idx % copy.pokes.length]!;
      injectImpulse({ vy: -185, vSq: -2.2, vRot: relX >= 0 ? -32 : 32 });
      popEmote(pick.emote);
      say(pick.pose, pick.line);
    }
  };

  const handleFeedRamen = () => {
    if (ramenCoins <= 0) {
      injectImpulse({ vy: -95, vRot: -35 });
      popEmote("🍜?");
      say("fan", copy.noRamen);
      return;
    }
    setRamenCoins((r) => r - 1);
    setAffinity((a) => a + 15);
    setXp((x) => x + 20);
    injectImpulse({ vy: -195, vSq: -2.35, vRot: 26 });
    sendToHost({ type: "reward", xpDelta: 20, ramenDelta: -1, affinityDelta: 15 });
    popEmote("🍜 ♡+15");
    say("ramen", copy.fedRamen);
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

    if (win) {
      setRamenCoins((r) => r + 1);
      setXp((x) => x + 15);
      injectImpulse({ vy: -180, vSq: -2.1, vRot: -34 });
      sendToHost({ type: "reward", xpDelta: 15, ramenDelta: 1, affinityDelta: 5 });
      popEmote("🎉 +1🍜");
      say("fan", copy.rpsWin(chikaMove));
    } else if (draw) {
      injectImpulse({ vy: 75, vSq: 1.6 });
      popEmote("⚡");
      say("wave", copy.rpsDraw(chikaMove));
    } else {
      injectImpulse({ vy: -150, vSq: -1.8, vRot: 30 });
      popEmote("♪");
      say("ramen", copy.rpsLose(chikaMove));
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
    injectImpulse({ vy: -165, vSq: -1.9 });
    popEmote("✨");
    say("idea", copy.ideaSaved(trimmed), "openHerdr");
  };

  const urgentBadge = counts.verify + blockedCount;
  const showBubble = speechOpen && activePanel === "none";

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        transform: `scale(${petScale})`,
        transformOrigin: "100% 100%",
        transition: "transform 380ms cubic-bezier(0.16, 1, 0.3, 1)",
      }}
      className="relative flex h-full w-full flex-col items-end justify-end pr-4 pb-3"
    >
      {/* ─── 1. Top Floating Bubble Slot (Speech / Quick Idea / RPS — All Smoothly Mounted!) ─── */}
      <div className="relative mb-2.5 flex w-full flex-col items-end justify-end">
        {/* Quick Idea Input Pill */}
        <form
          ref={ideaFormRef}
          data-open={activePanel === "idea" ? "true" : "false"}
          onSubmit={submitIdea}
          className="pet-glass fluid-bubble absolute right-0 bottom-0 flex w-[264px] items-center gap-1.5 rounded-full px-3 py-1.5"
        >
          <input
            ref={ideaInputRef}
            value={ideaText}
            onChange={(e) => setIdeaText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setActivePanel("none");
                sendToHost({ type: "focusInput", active: false });
              }
            }}
            placeholder={copy.ideaPlaceholder}
            className="flex-1 bg-transparent text-[12.5px] outline-none"
          />
          <button
            type="submit"
            className="pet-dock-btn flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#007AFF] text-white"
          >
            <CornerDownLeft className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActivePanel("none");
              sendToHost({ type: "focusInput", active: false });
            }}
            className="pet-dock-btn cursor-pointer text-zinc-400 hover:text-zinc-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>

        {/* RPS Mini-Game Pill */}
        <div
          ref={rpsBoxRef}
          data-open={activePanel === "rps" ? "true" : "false"}
          className="pet-glass fluid-bubble absolute right-0 bottom-0 flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium"
        >
          <span>{copy.rpsLabel}</span>
          {(["✊", "✌️", "✋"] as const).map((m) => (
            <button
              key={m}
              onClick={() => handlePlayRps(m)}
              className="pet-dock-btn cursor-pointer rounded-full px-2 py-0.5 text-[15px]"
            >
              {m}
            </button>
          ))}
        </div>

        {/* Speech Bubble (Retains last text during silky fade-out!) */}
        <div
          ref={bubbleRef}
          data-open={showBubble ? "true" : "false"}
          onClick={() => {
            if (speechAction === "openHerdr") {
              sendToHost({ type: "openHerdrBoard" });
            }
            setSpeechOpen(false);
          }}
          className="fluid-bubble cursor-pointer"
        >
          <div
            ref={bubbleInnerRef}
            className="pet-glass max-w-[252px] rounded-[18px] rounded-br-[6px] px-3.5 py-2.5 text-[12.5px] leading-[1.45] font-medium"
          >
            <div>{displaySpeech}</div>
            {speechAction === "openHerdr" && (
              <div className="pet-accent mt-1 text-[11px] font-semibold">
                {copy.openHerdrCta}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ─── 2. Main Interactive Stage: Staggered Radial Glass Dock + Chika 120Hz Rig ─── */}
      <div className="flex items-end">
        {/* Bidirectional Staggered Hover Vitals + 6-Icon Radial Dock */}
        <div
          ref={dockRef}
          data-open={hovered ? "true" : "false"}
          className="mr-2.5 mb-1.5 flex flex-col items-end gap-1.5"
        >
          {/* VPet Vitals Pill */}
          <div
            data-open={hovered ? "true" : "false"}
            style={{ transitionDelay: hovered ? "0ms" : "24ms" }}
            className="pet-glass fluid-dock-item font-mono-num flex items-center gap-2 rounded-full px-2.5 py-1 text-[10.5px] font-semibold"
          >
            <span className="text-pink-400">Lv.{level}</span>
            <span className="inline-flex items-center gap-0.5 text-rose-400">
              <Heart className="h-2.5 w-2.5 fill-current" />
              {affinity}
            </span>
            <span>🍜{ramenCoins}</span>
          </div>

          {/* 6 Desktop Pet Action Buttons */}
          <div
            data-open={hovered ? "true" : "false"}
            style={{ transitionDelay: hovered ? "28ms" : "0ms" }}
            className="pet-glass fluid-dock-item grid grid-cols-3 gap-1 rounded-[16px] p-1.5"
          >
            <button
              onClick={() => sendToHost({ type: "openHerdrBoard" })}
              title={copy.tipBoard(counts.todo, counts.verify)}
              className="pet-dock-btn relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-[#007AFF]/20 hover:text-[#64D2FF]"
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
                const next = activePanel === "idea" ? "none" : "idea";
                setActivePanel(next);
                sendToHost({ type: "focusInput", active: next === "idea" });
              }}
              title={copy.tipIdea}
              className="pet-dock-btn flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-amber-500/20 hover:text-amber-400"
            >
              <Lightbulb className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => {
                if (pomoLeftSec !== null) {
                  setPomoLeftSec(null);
                  injectImpulse({ vy: 65, vSq: 1.3 });
                  say("wave", copy.pomoStopped);
                } else {
                  setPomoLeftSec(25 * 60);
                  injectImpulse({ vy: -135, vSq: -1.6 });
                  say("detective", copy.pomoStarted(topTodoTitle));
                }
              }}
              title={pomoLeftSec !== null ? copy.tipPomoStop : copy.tipPomoStart}
              className={`pet-dock-btn flex h-7 w-7 cursor-pointer items-center justify-center rounded-full ${
                pomoLeftSec !== null
                  ? "bg-[#FF2D55] text-white"
                  : "hover:bg-rose-500/20 hover:text-rose-400"
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => {
                setDancing((d) => !d);
                injectImpulse({ vy: -150, vSq: -1.8 });
                popEmote("♪ ♫");
                say("wave", copy.danceLine);
              }}
              title={copy.tipDance}
              className="pet-dock-btn flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-pink-500/20 hover:text-pink-400"
            >
              <Music className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={handleFeedRamen}
              title={copy.tipRamen(ramenCoins)}
              className="pet-dock-btn flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-orange-500/20 hover:text-orange-400"
            >
              <Soup className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() =>
                setActivePanel((p) => (p === "rps" ? "none" : "rps"))
              }
              title={copy.tipRps}
              className="pet-dock-btn flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-indigo-500/20 hover:text-indigo-400"
            >
              <Hand className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* ─── Chika Continuous 120Hz Physics Figure ─── */}
        <div
          ref={petBoxRef}
          onMouseDown={handlePetMouseDown}
          onClick={handlePetClick}
          className="relative flex h-[172px] w-[158px] cursor-grab flex-col items-center justify-end active:cursor-grabbing"
        >
          {/* Floating Emote Particle */}
          {emoteItem && (
            <div
              key={emoteItem.id}
              className="anim-emote pointer-events-none absolute top-0 right-2 z-30 text-[16px] font-bold text-pink-400 drop-shadow-sm"
            >
              {emoteItem.glyph}
            </div>
          )}

          {/* Persistent Stage Driven by 120Hz Hooke's Law Spring Loop (Never Remounted!) */}
          <div
            ref={stageMotionRef}
            style={{
              transformOrigin: "50% 95%",
              clipPath: "inset(-28px -28px 0px -28px round 0 0 28px 28px)",
              willChange: "transform",
            }}
            className="relative z-10 mb-3.5 h-[146px] w-[146px]"
          >
            {(Object.entries(POSE_SOURCES) as Array<[ChikaPose, string]>).map(
              ([key, src]) => (
                <img
                  key={key}
                  src={src}
                  alt={`Chika ${key}`}
                  data-active={key === pose ? "true" : "false"}
                  decoding="sync"
                  loading="eager"
                  draggable={false}
                  className="chika-pose-layer pointer-events-none absolute inset-0 h-full w-full object-contain object-bottom drop-shadow-[0_10px_18px_rgba(15,23,42,0.25)]"
                />
              ),
            )}
          </div>

          {/* Liquid Glass Nameplate Pedestal */}
          <div className="pet-glass pointer-events-none absolute bottom-0 z-20 flex h-7 min-w-[126px] items-center justify-center gap-1.5 rounded-full px-3.5 text-[11px] font-semibold transition-all duration-300">
            {pomoLeftSec !== null ? (
              <span className="font-mono-num text-[#FF375F]">
                🍅 {Math.floor(pomoLeftSec / 60)}:
                {String(pomoLeftSec % 60).padStart(2, "0")}
              </span>
            ) : urgentBadge > 0 ? (
              <span className="pet-accent">
                {copy.pedestalStatus(counts.verify, counts.todo)}
              </span>
            ) : (
              <span className="opacity-85">{copy.pedestalIdle(level)}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
