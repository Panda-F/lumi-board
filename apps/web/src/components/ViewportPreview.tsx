import React, { useRef, useState } from "react";
import type { VerificationEvidence } from "@lumi-board/schema";
import { resolveMediaUrl } from "../lib/api";

interface ViewportPreviewProps {
  evidence: VerificationEvidence[];
  compact?: boolean;
  badgeText?: string;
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
 * Clean iOS 26 Media Frame:
 * - Zero text clutter on card thumbnails (clean visual preview + minimal glass pill).
 * - Smooth cursor horizontal scrubbing across video frames or multi-image sets.
 */
export const ViewportPreview: React.FC<ViewportPreviewProps> = ({
  evidence,
  compact = false,
  badgeText,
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
    const ratio = Math.max(
      0,
      Math.min(0.999, (e.clientX - rect.left) / rect.width),
    );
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
      className={`group/vp relative w-full overflow-hidden rounded-[14px] bg-zinc-900/90 select-none ${
        compact ? "aspect-[16/9]" : "aspect-[16/10]"
      }`}
      style={{
        boxShadow:
          "inset 0 0 0 0.5px rgba(255,255,255,0.16), 0 2px 8px rgba(0,0,0,0.08)",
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
          decoding="sync"
          loading="eager"
          draggable={false}
          className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover/vp:scale-[1.02]"
        />
      )}

      {/* Minimalist Top Glass Badge */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
        {badgeText ? (
          <span className="font-mono-code rounded-full bg-black/50 px-2.5 py-0.5 text-[10.5px] font-semibold text-white backdrop-blur-md">
            {badgeText}
          </span>
        ) : (
          <span />
        )}

        {(current.kind === "video" || evidence.length > 1) && (
          <span className="font-mono-code rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-md">
            {current.kind === "video"
              ? `▶ ${formatTimecode(videoTimeSec)}`
              : `${idx + 1}/${evidence.length}`}
          </span>
        )}
      </div>

      {/* Subtle Hover Progress Scrubber */}
      {(current.kind === "video" || evidence.length > 1) &&
        scrubPct !== null && (
          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 h-[3px] overflow-hidden rounded-full bg-white/25 backdrop-blur-xs">
            <div
              className="h-full rounded-full bg-white"
              style={{ width: `${scrubPct}%` }}
            />
          </div>
        )}
    </div>
  );
};
