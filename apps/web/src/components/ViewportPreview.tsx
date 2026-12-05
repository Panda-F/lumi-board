import React, { useRef, useState } from "react";
import type { VerificationEvidence } from "@lumi-board/schema";
import { resolveMediaUrl } from "../lib/api";

interface ViewportPreviewProps {
  evidence: VerificationEvidence[];
  compact?: boolean;
  activeIdx?: number;
  onIndexChange?: (idx: number) => void;
  onTimeUpdateSec?: (sec: number) => void;
}

export function formatTimecode(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, "0");
  return `${String(m).padStart(2, "0")}:${s}`;
}

/**
 * Production E2E Media Viewport:
 * - Renders real uploaded/archived screenshots (`<img>`) and E2E recordings (`<video>`).
 * - Supports horizontal cursor scrubbing across `<video>` duration (via HTTP 206 Range requests)
 *   AND across multi-screenshot sequences!
 */
export const ViewportPreview: React.FC<ViewportPreviewProps> = ({
  evidence,
  compact = false,
  activeIdx: controlledIdx,
  onIndexChange,
  onTimeUpdateSec,
}) => {
  const [internalIdx, setInternalIdx] = useState(0);
  const [scrubPct, setScrubPct] = useState<number | null>(null);
  const [videoTimeSec, setVideoTimeSec] = useState<number>(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const idx = controlledIdx ?? internalIdx;
  const current = evidence[idx] ?? evidence[0];
  if (!current) return null;

  const mediaUrl = resolveMediaUrl(current.uri);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
    setScrubPct(ratio * 100);

    if (current.kind === "video" && videoRef.current?.duration) {
      const targetSec = ratio * videoRef.current.duration;
      if (Number.isFinite(targetSec)) {
        videoRef.current.currentTime = targetSec;
        setVideoTimeSec(targetSec);
        onTimeUpdateSec?.(targetSec);
      }
      return;
    }

    if (evidence.length > 1) {
      const nextIdx = Math.floor(ratio * evidence.length);
      if (nextIdx !== idx) {
        setInternalIdx(nextIdx);
        onIndexChange?.(nextIdx);
      }
    }
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setScrubPct(null)}
      className={`group/vp relative w-full overflow-hidden rounded-[7px] bg-[#0B0D12] select-none ${
        compact ? "aspect-[2.25/1]" : "aspect-[16/10]"
      }`}
      style={{
        boxShadow:
          "inset 0 0 0 0.5px rgba(255,255,255,0.12), 0 1px 2px rgba(0,0,0,0.16)",
      }}
    >
      {current.kind === "video" ? (
        <video
          ref={videoRef}
          src={mediaUrl}
          muted
          playsInline
          preload="metadata"
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            setVideoTimeSec(t);
            onTimeUpdateSec?.(t);
          }}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <img
          src={mediaUrl}
          alt={current.caption}
          loading="lazy"
          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover/vp:scale-[1.012]"
        />
      )}

      {/* Subtle Bottom Legibility Gradient */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-14"
        style={{
          background:
            "linear-gradient(to top, rgba(9,11,16,0.82) 0%, rgba(9,11,16,0.28) 58%, transparent 100%)",
        }}
      />

      {/* Top Right Pill: Kind / Live Timecode */}
      <div className="pointer-events-none absolute top-2 right-2 flex items-center gap-1">
        <span className="font-mono-code rounded bg-black/65 px-1.5 py-0.5 text-[9.5px] font-medium text-white/90 backdrop-blur-md">
          {current.kind === "video"
            ? `▶ ${formatTimecode(videoTimeSec)}`
            : evidence.length > 1
              ? `${idx + 1}/${evidence.length} · E2E`
              : "E2E Proof"}
        </span>
      </div>

      {/* Bottom Caption & Interactive Hover Scrubber Bar */}
      <div className="pointer-events-none absolute inset-x-2.5 bottom-2 space-y-1">
        <div className="truncate text-[10.5px] font-medium text-white/92 drop-shadow-xs">
          {current.caption}
        </div>
        {(current.kind === "video" || evidence.length > 1) && (
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full rounded-full bg-white/90 transition-[width] duration-75"
              style={{
                width:
                  scrubPct !== null
                    ? `${scrubPct}%`
                    : evidence.length > 1
                      ? `${((idx + 1) / evidence.length) * 100}%`
                      : "0%",
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
