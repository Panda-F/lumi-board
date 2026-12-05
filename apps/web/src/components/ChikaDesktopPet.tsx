import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Minimize2, Music, Search, Soup } from "lucide-react";

/**
 * Static bundled RGBA assets -> decoded ONCE into GPU memory,
 * NEVER refetched over network, ZERO white-flash / flicker forever!
 */
import chikaWaveUrl from "../assets/pet/chika-wave.png";
import chikaIdeaUrl from "../assets/pet/chika-idea.png";
import chikaTodoUrl from "../assets/pet/chika-todo.png";
import chikaVerifyUrl from "../assets/pet/chika-verify.png";
import chikaDoneUrl from "../assets/pet/chika-done.png";

export type ChikaPose = "wave" | "idea" | "detective" | "fan" | "ramen";

const POSE_SOURCES: Record<ChikaPose, string> = {
  wave: chikaWaveUrl,
  idea: chikaIdeaUrl,
  detective: chikaTodoUrl,
  fan: chikaVerifyUrl,
  ramen: chikaDoneUrl,
};

const POKE_LINES: Array<{ pose: ChikaPose; text: string; particle: string }> = [
  {
    pose: "wave",
    text: "Don da Yo!（どんだよ！）书记千花随时待命♪",
    particle: "♪",
  },
  {
    pose: "detective",
    text: "哼哼～恋爱侦探千花发现你摸鱼三秒钟咯！",
    particle: "🔍",
  },
  {
    pose: "fan",
    text: "不传实机截图就想混进待检验？吃我一记纸折扇！啪！",
    particle: "💢",
  },
  {
    pose: "ramen",
    text: "清完这列就去吃家系浓汤大蒜叉烧拉面吧～",
    particle: "🍜",
  },
  {
    pose: "idea",
    text: "チカっとチカ千花っ♡ 有新脑洞直接按 N 丢给我！",
    particle: "✨",
  },
];

interface ChikaDesktopPetProps {
  pose: ChikaPose;
  speech: string | null;
  bonkTrigger: number;
  celebrateTrigger: number;
  blockedCount: number;
  verifyCount: number;
  onPoseSelect: (pose: ChikaPose, line: string) => void;
}

/**
 * Interactive Chika Fujiwara Desktop Pet (`千花书记桌宠`):
 * - Freely draggable anywhere on the Kanban canvas with elastic settle.
 * - Multi-layer pre-mounted RGBA sprites -> 100% zero flicker on state transitions.
 * - Features idle breathing sway, rhythmic "Chika Dance" (`书记舞`), poke jelly physics,
 *   harisen slap-fan lunge on PoW gate violation, and floating iOS Liquid Glass speech bubble.
 */
export const ChikaDesktopPet: React.FC<ChikaDesktopPetProps> = ({
  pose,
  speech,
  bonkTrigger,
  celebrateTrigger,
  blockedCount,
  verifyCount,
  onPoseSelect,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [dancing, setDancing] = useState(false);
  const [pokeIndex, setPokeIndex] = useState(0);
  const [pokeTick, setPokeTick] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [bubbleVisible, setBubbleVisible] = useState(true);
  const [floatingParticle, setFloatingParticle] = useState<string | null>(null);

  // Pre-decode all 5 RGBA textures into browser bitmap cache once at mount
  useEffect(() => {
    for (const src of Object.values(POSE_SOURCES)) {
      const img = new Image();
      img.src = src;
      img.decode?.().catch(() => {});
    }
  }, []);

  // Re-show speech bubble whenever speech text changes
  useEffect(() => {
    if (!speech) return;
    setBubbleVisible(true);
    const t = window.setTimeout(() => setBubbleVisible(false), 5600);
    return () => window.clearTimeout(t);
  }, [speech, pokeTick, bonkTrigger, celebrateTrigger]);

  // Stop Chika Dance after 5.2s
  useEffect(() => {
    if (!dancing) return;
    const t = window.setTimeout(() => setDancing(false), 5200);
    return () => window.clearTimeout(t);
  }, [dancing]);

  const spawnParticle = (glyph: string) => {
    setFloatingParticle(glyph);
    window.setTimeout(() => {
      setFloatingParticle((curr) => (curr === glyph ? null : curr));
    }, 1100);
  };

  const handlePoke = () => {
    if (dragging) return;
    const nextIdx = (pokeIndex + 1) % POKE_LINES.length;
    const item = POKE_LINES[nextIdx]!;
    setPokeIndex(nextIdx);
    setPokeTick((n) => n + 1);
    spawnParticle(item.particle);
    onPoseSelect(item.pose, item.text);
  };

  const handleDance = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDancing(true);
    spawnParticle("♪ ♫");
    onPoseSelect("wave", "♪ ヨーイドン！チカっとチカ千花っ♡ 书记舞应援中～");
  };

  const handleInspect = (e: React.MouseEvent) => {
    e.stopPropagation();
    spawnParticle("🔍");
    if (blockedCount > 0) {
      onPoseSelect(
        "detective",
        `千花侦探报告：有 ${blockedCount} 项任务卡住等你拍板哦！`,
      );
    } else if (verifyCount > 0) {
      onPoseSelect(
        "fan",
        `报告会长！待检验区有 ${verifyCount} 项实机产物等你验收盖章～`,
      );
    } else {
      onPoseSelect("detective", "千花侦探巡逻完毕！全线畅通无阻～");
    }
  };

  const handleRamen = (e: React.MouseEvent) => {
    e.stopPropagation();
    spawnParticle("🍜");
    onPoseSelect("ramen", "哇——是特浓豚骨叉烧拉面！好感度 +100 ♡");
  };

  if (minimized) {
    return (
      <motion.button
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => {
          setMinimized(false);
          setBubbleVisible(true);
        }}
        className="liquid-glass fixed right-5 bottom-5 z-40 flex h-13 w-13 cursor-pointer items-center justify-center overflow-hidden rounded-full p-1"
        title="召唤千花书记桌宠"
      >
        <img
          src={chikaWaveUrl}
          alt="Chika Pet"
          draggable={false}
          className="h-full w-full rounded-full object-cover object-top"
        />
      </motion.button>
    );
  }

  return (
    <motion.div
      drag
      dragMomentum={false}
      onDragStart={() => {
        setDragging(true);
        onPoseSelect("fan", "呜哇！别揪我的黑蝴蝶结呀～！＞＜");
      }}
      onDragEnd={() => {
        window.setTimeout(() => setDragging(false), 80);
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="fixed right-6 bottom-5 z-40 flex cursor-grab flex-col items-end select-none active:cursor-grabbing"
    >
      {/* ─── Floating iOS 26 Liquid Glass Speech Bubble ─── */}
      <AnimatePresence>
        {bubbleVisible && speech && (
          <motion.div
            key="chika-speech"
            initial={{ opacity: 0, y: 8, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 460, damping: 30 }}
            onClick={() => setBubbleVisible(false)}
            className="liquid-glass mb-2 max-w-[236px] cursor-pointer rounded-[18px] rounded-br-[6px] px-3.5 py-2 text-[12.5px] leading-[1.45] font-medium text-[var(--ink-primary)]"
          >
            {speech}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Pet Stage + Hover Radial Action Pills ─── */}
      <div className="relative flex items-end">
        {/* Left Hover Quick-Action Dock */}
        <AnimatePresence>
          {hovered && !dragging && (
            <motion.div
              initial={{ opacity: 0, x: 10, scale: 0.92 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 8, scale: 0.92 }}
              transition={{ type: "spring", stiffness: 500, damping: 32 }}
              className="liquid-glass mr-2 mb-3 flex flex-col gap-1 rounded-full p-1"
            >
              <button
                onClick={handleDance}
                title="跳书记舞 ♪"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--ink-secondary)] transition hover:bg-pink-500/15 hover:text-pink-600 dark:hover:text-pink-300"
              >
                <Music className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={handleInspect}
                title="千花侦探巡检"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--ink-secondary)] transition hover:bg-blue-500/15 hover:text-blue-600 dark:hover:text-blue-300"
              >
                <Search className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={handleRamen}
                title="投喂拉面"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--ink-secondary)] transition hover:bg-amber-500/15 hover:text-amber-600 dark:hover:text-amber-300"
              >
                <Soup className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setMinimized(true);
                }}
                title="收起为迷你球"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--ink-tertiary)] transition hover:bg-black/5 hover:text-[var(--ink-primary)] dark:hover:bg-white/10"
              >
                <Minimize2 className="h-3 w-3" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ─── Chika Animated Puppet Body ─── */}
        <div
          onClick={handlePoke}
          className="relative flex h-[152px] w-[144px] flex-col items-center justify-end"
        >
          {/* Floating Emote Particle */}
          <AnimatePresence>
            {floatingParticle && (
              <motion.div
                key={`${floatingParticle}-${pokeTick}`}
                initial={{ opacity: 0, y: 6, scale: 0.7 }}
                animate={{ opacity: 1, y: -26, scale: 1.15 }}
                exit={{ opacity: 0, y: -42, scale: 0.9 }}
                transition={{ duration: 0.85, ease: "easeOut" }}
                className="pointer-events-none absolute top-0 right-2 z-20 text-[18px] font-semibold text-pink-500 drop-shadow-xs"
              >
                {floatingParticle}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subtle Liquid Glass Pedestal Dish */}
          <div className="liquid-glass pointer-events-none absolute bottom-1 h-7 w-[112px] rounded-full opacity-90" />

          {/* Reactive Contact Shadow */}
          <motion.div
            animate={
              dancing
                ? { scaleX: [1, 0.82, 1, 0.8, 1], opacity: [0.22, 0.12, 0.22] }
                : { scaleX: [1, 0.92, 1], opacity: [0.2, 0.14, 0.2] }
            }
            transition={{
              duration: dancing ? 0.9 : 3.2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="pointer-events-none absolute bottom-2.5 h-2.5 w-20 rounded-full bg-black/30 blur-[3px] dark:bg-black/60"
          />

          {/* Impulse Wrapper (Poke Jelly / Harisen Bonk / Celebrate Jump) */}
          <motion.div
            key={`impulse-${pokeTick}-${bonkTrigger}-${celebrateTrigger}`}
            animate={
              bonkTrigger > 0 && pokeTick === 0
                ? {
                    x: [0, -22, 6, -8, 0],
                    rotate: [0, -9, 5, -3, 0],
                    scale: [1, 1.06, 1],
                  }
                : celebrateTrigger > 0 && pokeTick === 0
                  ? {
                      y: [0, -20, 0, -10, 0],
                      scaleX: [1, 0.94, 1.05, 1],
                      scaleY: [1, 1.08, 0.95, 1],
                    }
                  : pokeTick > 0
                    ? {
                        scaleX: [1, 1.1, 0.94, 1.03, 1],
                        scaleY: [1, 0.9, 1.07, 0.98, 1],
                        y: [0, 3, -8, 0],
                      }
                    : {}
            }
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 h-[142px] w-[142px]"
            style={{ transformOrigin: "50% 94%" }}
          >
            {/* Continuous Idle Breathing / Chika Dance Loop */}
            <motion.div
              animate={
                dragging
                  ? { y: -8, rotate: -5, scale: 1.05 }
                  : dancing
                    ? {
                        x: [0, -9, 9, -7, 7, 0],
                        y: [0, -11, 0, -13, 0, -8, 0],
                        rotate: [0, -6, 6, -5, 5, 0],
                      }
                    : {
                        y: [0, -4.5, 0],
                        rotate: [-1.1, 1.1, -1.1],
                      }
              }
              transition={
                dragging
                  ? { type: "spring", stiffness: 400, damping: 25 }
                  : {
                      duration: dancing ? 1.15 : 3.4,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }
              }
              style={{
                transformOrigin: "50% 95%",
                clipPath: "inset(-20px -20px 0px -20px round 0 0 38px 38px)",
              }}
              className="relative h-full w-full"
            >
              {/* Pre-mounted Stacked RGBA Sprite Layers -> ZERO FLICKER! */}
              {(Object.entries(POSE_SOURCES) as Array<[ChikaPose, string]>).map(
                ([key, src]) => {
                  const isActive = key === pose;
                  return (
                    <img
                      key={key}
                      src={src}
                      alt={`Chika ${key}`}
                      decoding="sync"
                      loading="eager"
                      draggable={false}
                      className="pointer-events-none absolute inset-0 h-full w-full object-contain object-bottom drop-shadow-[0_8px_16px_rgba(15,23,42,0.16)] transition-opacity duration-150"
                      style={{
                        opacity: isActive ? 1 : 0,
                        willChange: "opacity",
                      }}
                    />
                  );
                },
              )}
            </motion.div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
};
