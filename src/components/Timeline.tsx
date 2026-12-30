import React, { useCallback, useEffect, useRef } from 'react';
import { Zap } from 'lucide-react';
import type { BeatMap, CutSegment } from '../types/studio';

interface TimelineProps {
  beatMap: BeatMap | null;
  segments: CutSegment[];
  currentTime: number;
  onSeek: (time: number) => void;
  onJumpToDrop: () => void;
  slowedReverb: boolean;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.floor((safe % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${ms}`;
}

export function Timeline({
  beatMap,
  segments,
  currentTime,
  onSeek,
  onJumpToDrop,
  slowedReverb,
}: TimelineProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);

  const editStart = beatMap?.editStart ?? 0;
  const editEnd = beatMap?.editEnd ?? beatMap?.duration ?? 20;
  const winDur = Math.max(0.5, editEnd - editStart);
  const clampedTime = Math.max(editStart, Math.min(editEnd, currentTime));

  const seekFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el || !beatMap) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      onSeek(editStart + ratio * winDur);
    },
    [beatMap, editStart, onSeek, winDur]
  );

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      seekFromClientX(e.clientX);
    };
    const handleUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [seekFromClientX]);

  // Draw crisp high-DPI waveform, beat markers, and drop zone inside [editStart, editEnd]
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = trackRef.current;
    if (!canvas || !container) return;

    const draw = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(100, Math.floor(rect.width));
      const h = Math.max(64, Math.floor(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (!beatMap) {
        ctx.fillStyle = '#23232b';
        ctx.fillRect(0, h / 2 - 1, w, 2);
        return;
      }

      const toX = (t: number) => Math.max(0, Math.min(w, ((t - editStart) / winDur) * w));
      const dropX = toX(beatMap.dropTime);
      const playX = toX(clampedTime);

      // Subtle shaded drop region
      ctx.fillStyle = 'rgba(255, 77, 46, 0.08)';
      ctx.fillRect(dropX, 0, w - dropX, h);

      // Cut segment lane at top (color-coded by editorial function)
      const laneH = 16;
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (seg.end <= editStart || seg.start >= editEnd) continue;
        const sx = toX(Math.max(editStart, seg.start));
        const ex = toX(Math.min(editEnd, seg.end));
        const segW = Math.max(1, ex - sx - 1);
        if (seg.punchKind === 'drop') {
          ctx.fillStyle = '#ff4d2e';
        } else if (seg.punchKind === 'redrop') {
          ctx.fillStyle = '#ff8a2e';
        } else if (seg.punchKind === 'calm') {
          ctx.fillStyle = '#1b4954';
        } else if (seg.punchKind === 'fakeout') {
          ctx.fillStyle = '#f4f4f6';
        } else if (seg.shotType === 'split-dual' || seg.shotType === 'triptych' || seg.shotType === 'film-strip') {
          ctx.fillStyle = '#536814';
        } else if (seg.punchKind === 'switch') {
          ctx.fillStyle = i % 2 === 0 ? '#3a3f1f' : '#2b2f19';
        } else if (seg.start >= beatMap.dropTime) {
          ctx.fillStyle = i % 2 === 0 ? '#2b2b36' : '#1f1f28';
        } else {
          ctx.fillStyle = '#181820';
        }
        ctx.fillRect(sx, 0, segW, laneH);
      }

      // Waveform bars sliced proportionally to [editStart, editEnd]
      const wf = beatMap.waveform;
      const startIdx = Math.max(0, Math.floor((editStart / Math.max(0.1, beatMap.duration)) * wf.length));
      const endIdx = Math.min(wf.length, Math.ceil((editEnd / Math.max(0.1, beatMap.duration)) * wf.length));
      const sliceLen = Math.max(1, endIdx - startIdx);
      const waveTop = laneH + 8;
      const waveH = h - waveTop - 8;
      const midY = waveTop + waveH / 2;
      const step = w / sliceLen;
      const barW = Math.max(1.5, step - 1.5);

      for (let i = 0; i < sliceLen; i++) {
        const x = i * step;
        const amp = Math.max(0.06, wf[startIdx + i] ?? 0.1);
        const bh = amp * waveH;
        const isPast = x <= playX;
        const isDropSide = x >= dropX;

        if (isPast) {
          ctx.fillStyle = isDropSide ? '#d4ff00' : '#f4f4f6';
        } else {
          ctx.fillStyle = isDropSide ? 'rgba(255, 77, 46, 0.35)' : 'rgba(152, 152, 166, 0.25)';
        }
        ctx.fillRect(x, midY - bh / 2, barW, bh);
      }

      // Kick tick markers along bottom edge
      ctx.fillStyle = 'rgba(212, 255, 0, 0.55)';
      for (const kt of beatMap.kickTimes) {
        if (kt < editStart || kt > editEnd) continue;
        const kx = toX(kt);
        ctx.fillRect(kx, h - 5, 1.5, 5);
      }

      // Vertical Drop line
      ctx.fillStyle = '#ff4d2e';
      ctx.fillRect(dropX - 1, 0, 2, h);

      // Playhead cursor
      ctx.fillStyle = '#f4f4f6';
      ctx.fillRect(playX - 1, 0, 2, h);
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(container);
    return () => ro.disconnect();
  }, [beatMap, clampedTime, editEnd, editStart, segments, winDur]);

  const dropPercent = beatMap ? ((beatMap.dropTime - editStart) / winDur) * 100 : 18;
  const activeSeg = segments.find((s) => clampedTime >= s.start && clampedTime < s.end) ?? segments[0];

  return (
    <section
      aria-label="Beat timeline"
      className="w-full shrink-0 border-t border-[#23232b] bg-[#0b0b0f] px-5 md:px-6 py-3"
    >
      <div className="flex items-center justify-between gap-4 mb-2 text-xs">
        <div className="flex items-center gap-3 text-[#9898a6] min-w-0">
          <span className="font-mono tabular-nums text-[#f4f4f6]">
            {formatTime(clampedTime - editStart)}
          </span>
          <span aria-hidden="true">/</span>
          <span className="font-mono tabular-nums">{formatTime(winDur)}</span>
          {beatMap && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums whitespace-nowrap">
                {Math.round(beatMap.bpm * (slowedReverb ? 0.84 : 1))} BPM
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline whitespace-nowrap">
                {segments.length} cuts
              </span>
              {activeSeg && (
                <>
                  <span aria-hidden="true" className="hidden lg:inline">·</span>
                  <span className="hidden lg:inline whitespace-nowrap font-mono text-[#c8c8d4]">
                    {activeSeg.shotType.replace('-', ' ')} / {activeSeg.transition.replace('-', ' ')}
                  </span>
                </>
              )}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onJumpToDrop}
          disabled={!beatMap}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#ff4d2e] hover:text-[#ff765c] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5" />
          Jump to Drop
        </button>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Timeline playhead"
        aria-valuemin={0}
        aria-valuemax={Number(winDur.toFixed(1))}
        aria-valuenow={Number((clampedTime - editStart).toFixed(1))}
        onKeyDown={(e) => {
          if (!beatMap) return;
          if (e.key === 'ArrowRight') onSeek(Math.min(editEnd, clampedTime + 0.4));
          if (e.key === 'ArrowLeft') onSeek(Math.max(editStart, clampedTime - 0.4));
        }}
        onPointerDown={(e) => {
          draggingRef.current = true;
          seekFromClientX(e.clientX);
        }}
        className="relative h-[74px] w-full bg-[#070709] border border-[#23232b] rounded overflow-hidden cursor-ew-resize select-none focus-visible:outline-2 focus-visible:outline-[#d4ff00]"
      >
        <canvas ref={canvasRef} className="w-full h-full block" />
        {beatMap && (
          <span
            className="pointer-events-none absolute top-[18px] px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[#070709] bg-[#ff4d2e] rounded-[2px] -translate-x-1/2"
            style={{ left: `${Math.max(5, Math.min(95, dropPercent))}%` }}
          >
            DROP
          </span>
        )}
      </div>
    </section>
  );
}
