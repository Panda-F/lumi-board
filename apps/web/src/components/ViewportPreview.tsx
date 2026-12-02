import React, { useState } from "react";
import type { PreviewFrame } from "../data/seedBoard";

interface ViewportPreviewProps {
  frames: PreviewFrame[];
  durationLabel?: string;
  compact?: boolean;
  activeIdx?: number;
  onFrameChange?: (idx: number) => void;
}

/**
 * High-craft deterministic E2E UI capture viewport with horizontal hover-scrubbing.
 * Avoids cheesy stock photos — renders authentic dark studio terminal/UI telemetry
 * frames with hairline macOS chrome and frame-accurate timecode overlays.
 */
export const ViewportPreview: React.FC<ViewportPreviewProps> = ({
  frames,
  durationLabel,
  compact = false,
  activeIdx: controlledIdx,
  onFrameChange,
}) => {
  const [internalIdx, setInternalIdx] = useState(0);
  const [scrubProgress, setScrubProgress] = useState<number | null>(null);

  const idx = controlledIdx ?? internalIdx;
  const current = frames[idx] ?? frames[0];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (frames.length <= 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
    const nextIdx = Math.floor(ratio * frames.length);
    setScrubProgress(ratio * 100);
    if (nextIdx !== idx) {
      setInternalIdx(nextIdx);
      onFrameChange?.(nextIdx);
    }
  };

  if (!current) return null;

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setScrubProgress(null)}
      className={`group/vp relative w-full overflow-hidden rounded-[6px] bg-[#0D0F14] select-none ${
        compact ? "aspect-[2.25/1]" : "aspect-[16/10]"
      }`}
      style={{
        boxShadow:
          "inset 0 0 0 0.5px rgba(255,255,255,0.1), 0 1px 2px rgba(0,0,0,0.18)",
      }}
    >
      {/* Subtle Ambient Studio Glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-65 transition-all duration-300"
        style={{
          background:
            current.scene === "herdr-gpui"
              ? "radial-gradient(120% 90% at 15% 10%, rgba(59,130,246,0.20), transparent 60%), radial-gradient(90% 80% at 85% 90%, rgba(16,185,129,0.14), transparent 55%)"
              : current.scene === "mcp-gate"
                ? "radial-gradient(120% 90% at 80% 15%, rgba(245,158,11,0.18), transparent 60%), radial-gradient(90% 80% at 20% 85%, rgba(139,92,246,0.16), transparent 55%)"
                : current.scene === "multica-sync"
                  ? "radial-gradient(110% 90% at 50% 0%, rgba(99,102,241,0.22), transparent 65%)"
                  : "radial-gradient(110% 90% at 75% 20%, rgba(236,72,153,0.18), transparent 60%), radial-gradient(90% 80% at 20% 85%, rgba(16,185,129,0.15), transparent 55%)",
        }}
      />

      {/* Simulated Real macOS Window / Terminal Telemetry Capture */}
      <div className="relative flex h-full flex-col justify-between p-2.5">
        {/* Top Window Chrome Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
            <span className="font-mono-code ml-1 text-[10px] tracking-tight text-white/55">
              {current.label}
            </span>
          </div>

          {durationLabel && (
            <span className="font-mono-code rounded bg-black/55 px-1.5 py-0.5 text-[9.5px] font-medium text-white/80 backdrop-blur-md">
              {scrubProgress !== null ? current.timecode : durationLabel}
            </span>
          )}
        </div>

        {/* Middle Precision Wireframe / Code Telemetry */}
        {!compact && (
          <div className="my-auto grid grid-cols-12 gap-1.5 px-0.5 py-1">
            {current.scene === "herdr-gpui" && (
              <>
                <div className="col-span-7 flex flex-col gap-1 rounded border border-white/10 bg-white/[0.03] p-1.5">
                  <div className="flex items-center justify-between text-[9px] text-white/45">
                    <span>GPUI · 4 Lanes</span>
                    <span className="text-emerald-400">120fps</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 pt-0.5">
                    <div className="h-7 rounded-[3px] bg-white/[0.06]" />
                    <div className="h-7 rounded-[3px] border border-blue-400/50 bg-blue-500/15" />
                    <div className="h-7 rounded-[3px] bg-white/[0.08]" />
                    <div className="h-7 rounded-[3px] bg-emerald-500/15" />
                  </div>
                </div>
                <div className="font-mono-code col-span-5 flex flex-col justify-between rounded border border-emerald-400/30 bg-black/45 p-1.5 text-[8.5px] text-white/70">
                  <span className="text-emerald-400">$ hc focus t2</span>
                  <span className="truncate text-white/50">status: working</span>
                  <span className="text-sky-300">focused in 0.4ms</span>
                </div>
              </>
            )}

            {current.scene === "mcp-gate" && (
              <div className="font-mono-code col-span-12 flex flex-col gap-1 rounded border border-amber-400/25 bg-black/45 p-2 text-[9px]">
                <div className="flex items-center justify-between text-amber-300">
                  <span>lumi_submit_verification</span>
                  <span>PoW Gate</span>
                </div>
                <div className="truncate text-white/55">
                  evidence: [&quot;e2e-flow.mp4&quot;, &quot;diff-check.webp&quot;]
                </div>
                <div className="text-emerald-400">✓ schema guard verified</div>
              </div>
            )}

            {(current.scene === "multica-sync" ||
              current.scene === "bento-trophy") && (
              <div className="font-mono-code col-span-12 grid grid-cols-3 gap-1.5">
                <div className="rounded border border-white/10 bg-white/[0.04] p-1.5 text-[8.5px]">
                  <div className="text-white/40">SQLite WAL</div>
                  <div className="mt-1 text-[11px] font-semibold text-white/90">
                    0.8ms
                  </div>
                </div>
                <div className="rounded border border-white/10 bg-white/[0.04] p-1.5 text-[8.5px]">
                  <div className="text-white/40">Agents</div>
                  <div className="mt-1 text-[11px] font-semibold text-sky-300">
                    4 Synced
                  </div>
                </div>
                <div className="rounded border border-white/10 bg-white/[0.04] p-1.5 text-[8.5px]">
                  <div className="text-white/40">Assertions</div>
                  <div className="mt-1 text-[11px] font-semibold text-emerald-400">
                    100%
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom Assertion Caption & Hover Scrubber */}
        <div className="space-y-1">
          <div className="truncate text-[10px] font-medium text-white/80">
            {current.assertion}
          </div>
          {frames.length > 1 && (
            <div className="flex items-center gap-1 pt-0.5">
              {frames.map((f, i) => (
                <div
                  key={f.timecode}
                  className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/15"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      i === idx ? "w-full bg-white/90" : i < idx ? "w-full bg-white/40" : "w-0"
                    }`}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
