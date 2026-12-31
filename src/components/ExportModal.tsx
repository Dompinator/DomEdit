import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, X } from 'lucide-react';
import { renderEditFrame } from '../lib/canvasRenderer';
import { createReverbImpulse } from '../lib/phonkSynth';
import { scheduleEditSfx } from '../lib/sfxEngine';
import type {
  AspectRatio,
  CutSegment,
  EditSettings,
  ExportOptions,
  LoadedAudioTrack,
  MediaClip,
} from '../types/studio';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  track: LoadedAudioTrack | null;
  clips: MediaClip[];
  settings: EditSettings;
  segments: CutSegment[];
  aspectRatio: AspectRatio;
  showWatermark?: boolean;
}

function getExportDimensions(aspectRatio: AspectRatio, resolution: '720p' | '1080p') {
  const shortSide = resolution === '1080p' ? 1080 : 720;
  if (aspectRatio === '9:16') return { w: shortSide, h: Math.round((shortSide * 16) / 9) };
  if (aspectRatio === '1:1') return { w: shortSide, h: shortSide };
  return { w: Math.round((shortSide * 16) / 9), h: shortSide };
}

function pickSupportedMimeType(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

export function ExportModal({
  isOpen,
  onClose,
  track,
  clips,
  settings,
  segments,
  aspectRatio,
  showWatermark = false,
}: ExportModalProps) {
  const [options, setOptions] = useState<ExportOptions>({
    resolution: '720p',
    fps: 30,
    includeAudio: true,
  });
  const [status, setStatus] = useState<'idle' | 'rendering' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [fileExt, setFileExt] = useState('webm');

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const cancelRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    setStatus('idle');
    setProgress(0);
    setErrorMsg('');
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }
    // Paint poster frame onto preview canvas
    const c = previewCanvasRef.current;
    if (c && track) {
      const dims = getExportDimensions(aspectRatio, '720p');
      c.width = dims.w;
      c.height = dims.h;
      const ctx = c.getContext('2d');
      if (ctx) {
        renderEditFrame(ctx, dims.w, dims.h, {
          currentTime: track.beatMap.dropTime + 0.08,
          beatMap: track.beatMap,
          settings,
          segments,
          clips,
          isPlaying: false,
          isExporting: true,
          showWatermark,
        });
      }
    }
    return () => {
      cancelRef.current = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [isOpen]);

  const handleCancel = () => {
    cancelRef.current = true;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setStatus('idle');
    setProgress(0);
  };

  const handleStartExport = async () => {
    if (!track) return;
    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg('Your browser does not support client-side video recording.');
      setStatus('error');
      return;
    }

    cancelRef.current = false;
    setErrorMsg('');
    setProgress(0);
    setStatus('rendering');
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    const { w, h } = getExportDimensions(aspectRatio, options.resolution);
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const playbackRate = settings.slowedReverb ? 0.84 : 1.0;
    const editStart = track.beatMap.editStart ?? 0;
    const editEnd = track.beatMap.editEnd ?? track.beatMap.duration;
    const windowDuration = Math.max(0.5, editEnd - editStart);
    const realDurationSec = windowDuration / playbackRate;

    try {
      const videoStream = canvas.captureStream(options.fps);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

      let audioCtx: AudioContext | null = null;
      let audioSource: AudioBufferSourceNode | null = null;
      let sfxSources: AudioBufferSourceNode[] = [];

      if (options.includeAudio) {
        audioCtx = new AudioContext();
        audioCtxRef.current = audioCtx;
        const dest = audioCtx.createMediaStreamDestination();
        audioSource = audioCtx.createBufferSource();
        audioSource.buffer = track.buffer;
        audioSource.playbackRate.value = playbackRate;

        if (settings.slowedReverb) {
          const convolver = audioCtx.createConvolver();
          convolver.buffer = createReverbImpulse(audioCtx, 2.8, 2.4, 2400);
          const wet = audioCtx.createGain();
          wet.gain.value = 0.42;
          const dry = audioCtx.createGain();
          dry.gain.value = 0.86;
          audioSource.connect(dry);
          dry.connect(dest);
          audioSource.connect(convolver);
          convolver.connect(wet);
          wet.connect(dest);
        } else {
          audioSource.connect(dest);
        }

        if (settings.sfxEnabled) {
          sfxSources = scheduleEditSfx(audioCtx, dest, track.beatMap, segments, editStart, playbackRate);
        }
        tracks.push(...dest.stream.getAudioTracks());
      }

      const combinedStream = new MediaStream(tracks);
      const { mimeType, ext } = pickSupportedMimeType();
      setFileExt(ext);

      const recorder = new MediaRecorder(
        combinedStream,
        mimeType
          ? { mimeType, videoBitsPerSecond: options.resolution === '1080p' ? 8_000_000 : 4_500_000 }
          : { videoBitsPerSecond: options.resolution === '1080p' ? 8_000_000 : 4_500_000 }
      );
      recorderRef.current = recorder;

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
        };
        recorder.onerror = () => {
          reject(new Error('Recording failed during export.'));
        };
      });

      // Reset all user video elements cleanly so fluid playback is ready
      for (const clip of clips) {
        if (clip.type === 'video' && clip.videoEl) {
          clip.videoEl.muted = true;
          clip.videoEl.currentTime = 0;
          await clip.videoEl.play().catch(() => {});
        }
      }

      recorder.start(150);
      const startedAt = performance.now();
      if (audioSource && audioCtx) {
        audioSource.start(audioCtx.currentTime, editStart);
      }

      let lastSegIdx = -1;
      let lastClipIdx = -1;
      const tick = () => {
        if (cancelRef.current) return;
        const elapsedReal = (performance.now() - startedAt) / 1000;
        const editTime = Math.min(editEnd, editStart + elapsedReal * playbackRate);

        const segIdx = segments.findIndex((s) => editTime >= s.start && editTime < s.end);
        if (segIdx !== -1) {
          const seg = segments[segIdx];
          const dur = Math.max(0.12, seg.end - seg.start);
          const clipIdx = clips.length > 0 ? seg.clipIndex % clips.length : 0;
          const activeClip = clips[clipIdx] ?? null;

          if (segIdx !== lastSegIdx) {
            lastSegIdx = segIdx;
            const clipSwitched = clipIdx !== lastClipIdx;
            lastClipIdx = clipIdx;

            if (activeClip && activeClip.type === 'video' && activeClip.videoEl && activeClip.duration > 0.2) {
              if (clipSwitched || ((seg.punchKind === 'drop' || seg.punchKind === 'redrop' || seg.punchKind === 'switch') && dur >= 0.45)) {
                const desired = (seg.sourceOffset * activeClip.duration) % Math.max(0.2, activeClip.duration - 0.1);
                if (Math.abs(activeClip.videoEl.currentTime - desired) > 0.6) {
                  activeClip.videoEl.currentTime = desired;
                }
              }
            }
          }

          if (activeClip && activeClip.type === 'video' && activeClip.videoEl && activeClip.duration > 0.2) {
            const rawP = Math.max(0, Math.min(1, (editTime - seg.start) / dur));
            let dynRate = seg.speed;
            if (seg.punchKind === 'calm') {
              dynRate = 0.38 + 0.16 * rawP;
            } else if (settings.velocityRamps) {
              if (seg.velocityCurve === 'snap-out') dynRate = 0.58 + 1.45 * Math.exp(-rawP * 4.2);
              else if (seg.velocityCurve === 'slow-mo') dynRate = 0.48 + 0.65 * Math.pow(rawP, 2.4);
              else if (seg.velocityCurve === 'fast-burst') dynRate = 1.65 - 0.45 * rawP;
              else if (seg.velocityCurve === 'freeze-hit') dynRate = 0.22;
            }
            activeClip.videoEl.playbackRate = Math.max(0.2, Math.min(2.2, dynRate * playbackRate));
          }
        }

        renderEditFrame(ctx, w, h, {
          currentTime: editTime,
          beatMap: track.beatMap,
          settings,
          segments,
          clips,
          isPlaying: true,
          isExporting: true,
          showWatermark,
        });

        setProgress(Math.min(99, Math.round((elapsedReal / realDurationSec) * 100)));

        if (elapsedReal < realDurationSec) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
          if (audioSource) {
            try {
              audioSource.stop();
            } catch {
              // ignore
            }
          }
          for (const sfx of sfxSources) {
            try {
              sfx.stop();
            } catch {
              // ignore
            }
          }
          for (const clip of clips) {
            if (clip.type === 'video' && clip.videoEl) {
              clip.videoEl.pause();
            }
          }
        }
      };

      rafRef.current = requestAnimationFrame(tick);
      const blob = await donePromise;

      if (audioCtx) {
        await audioCtx.close().catch(() => {});
        audioCtxRef.current = null;
      }

      if (cancelRef.current) return;
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setProgress(100);
      setStatus('done');
    } catch (err) {
      if (cancelRef.current) return;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to export video.');
      setStatus('error');
    }
  };

  if (!isOpen) return null;

  const dims = getExportDimensions(aspectRatio, options.resolution);
  const safeFilename = `${(track?.title || 'domedit-edit').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${aspectRatio.replace(':', 'x')}.${fileExt}`;
  const exportDurationLabel = track
    ? Math.round(((track.beatMap.editEnd ?? track.beatMap.duration) - (track.beatMap.editStart ?? 0)) / (settings.slowedReverb ? 0.84 : 1))
    : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export Edit"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-2xl bg-[#0f0f13] border border-[#282832] rounded overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#23232b]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f4f4f6]">
              Export Edit
            </h2>
            <p className="text-xs text-[#9898a6] mt-0.5 font-mono tabular-nums">
              {aspectRatio} · {dims.w}×{dims.h} · {options.fps} FPS
              {track ? ` · ${exportDurationLabel}s` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              handleCancel();
              onClose();
            }}
            aria-label="Close export modal"
            className="p-2 text-[#9898a6] hover:text-[#f4f4f6] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Live render canvas monitor */}
          <div className="flex justify-center bg-[#070709] border border-[#23232b] rounded p-3">
            <canvas
              ref={previewCanvasRef}
              className="max-h-[260px] w-auto h-auto rounded-[2px] block"
            />
          </div>

          {status === 'idle' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <span className="block text-xs font-medium text-[#9898a6] mb-2">
                  Resolution
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#070709] border border-[#23232b] rounded">
                  {(['720p', '1080p'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setOptions((o) => ({ ...o, resolution: r }))}
                      className={`py-1.5 text-xs font-semibold rounded-[2px] cursor-pointer ${
                        options.resolution === r
                          ? 'bg-[#f4f4f6] text-[#070709]'
                          : 'text-[#9898a6] hover:text-[#f4f4f6]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#9898a6] mb-2">
                  Frame Rate
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#070709] border border-[#23232b] rounded">
                  {([30, 60] as const).map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => setOptions((o) => ({ ...o, fps }))}
                      className={`py-1.5 text-xs font-semibold rounded-[2px] cursor-pointer ${
                        options.fps === fps
                          ? 'bg-[#f4f4f6] text-[#070709]'
                          : 'text-[#9898a6] hover:text-[#f4f4f6]'
                      }`}
                    >
                      {fps} FPS
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#9898a6] mb-2">
                  Soundtrack
                </span>
                <button
                  type="button"
                  onClick={() => setOptions((o) => ({ ...o, includeAudio: !o.includeAudio }))}
                  className={`w-full py-2 text-xs font-semibold rounded border cursor-pointer transition-colors ${
                    options.includeAudio
                      ? 'border-[#d4ff00] bg-[#d4ff00]/10 text-[#d4ff00]'
                      : 'border-[#23232b] bg-[#070709] text-[#9898a6]'
                  }`}
                >
                  {options.includeAudio ? 'Include Audio' : 'Video Only'}
                </button>
              </div>
            </div>
          )}

          {status === 'rendering' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-[#f4f4f6] font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#d4ff00]" />
                  Rendering beat-synced edit in real time…
                </span>
                <span className="font-mono tabular-nums text-[#d4ff00]">{progress}%</span>
              </div>
              <div className="h-2 w-full bg-[#1b1b22] rounded overflow-hidden">
                <div
                  className="h-full bg-[#d4ff00] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-[11px] text-[#858594]">
                Keep this tab open until export finishes. Audio and visual FX are recorded frame-by-frame.
              </p>
            </div>
          )}

          {status === 'done' && downloadUrl && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[#141910] border border-[#d4ff00]/40 rounded">
              <div>
                <p className="text-sm font-semibold text-[#f4f4f6]">
                  Edit ready to download
                </p>
                <p className="text-xs text-[#9898a6] mt-0.5 font-mono">
                  {safeFilename}
                </p>
              </div>
              <a
                href={downloadUrl}
                download={safeFilename}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold text-[#070709] bg-[#d4ff00] hover:bg-[#c2eb00] rounded whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                Download Video
              </a>
            </div>
          )}

          {status === 'error' && (
            <p className="text-xs text-[#ff4d2e] bg-[#ff4d2e]/10 border border-[#ff4d2e]/30 rounded px-3 py-2.5">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[#23232b] bg-[#0b0b0f]">
          <span className="text-[11px] text-[#858594]">
            {showWatermark
              ? 'Free plan · DOMEDIT watermark included'
              : 'PREMIUM · No watermark'}
          </span>
          <div className="flex items-center gap-3">
          {status === 'rendering' ? (
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 text-xs font-semibold text-[#f4f4f6] bg-[#1b1b22] hover:bg-[#2a2a35] rounded cursor-pointer"
            >
              Cancel Export
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-[#9898a6] hover:text-[#f4f4f6] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!track}
                onClick={handleStartExport}
                className="px-5 py-2 text-xs font-bold text-[#070709] bg-[#d4ff00] hover:bg-[#c2eb00] disabled:opacity-40 rounded cursor-pointer"
              >
                {status === 'done' ? 'Export Again' : 'Render & Download'}
              </button>
            </>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
