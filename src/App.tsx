import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clapperboard,
  Film,
  Image as ImageIcon,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AccountsView } from './components/AccountsView';
import { AuthGate } from './components/AuthGate';
import { BrandLogo } from './components/BrandLogo';
import { ExportModal } from './components/ExportModal';
import { Inspector } from './components/Inspector';
import { ProfileView } from './components/ProfileView';
import { SoundLibrary } from './components/SoundLibrary';
import { Timeline } from './components/Timeline';
import { TopBar } from './components/TopBar';
import { useAuth } from './contexts/AuthContext';
import { analyzeCustomAudioFile, fetchTrackLyrics, pickVariedEditWindow } from './lib/beatDetector';
import { renderEditFrame } from './lib/canvasRenderer';
import {
  buildEditPlan,
  DEFAULT_EDIT_SETTINGS,
  EDIT_ARCHETYPES,
  generateInstantDirectedPlan,
  getArchetypeById,
  getArchetypeTuning,
  getPresetById,
  resolveSecondaryArchetype,
} from './lib/editPresets';
import {
  createReverbImpulse,
  LIBRARY_TRACKS,
  synthesizeLibraryTrack,
} from './lib/phonkSynth';
import { scheduleEditSfx } from './lib/sfxEngine';
import {
  analyzeImageClip,
  analyzeVideoClip,
  extractFastThumbnailPayload,
} from './lib/videoAnalyzer';
import type {
  AspectRatio,
  CutSegment,
  EditArchetypeId,
  EditSettings,
  EditStyleId,
  LibraryTrackMeta,
  LoadedAudioTrack,
  MediaClip,
  SurpriseLockKey,
  SurpriseLocks,
  WorkspaceView,
} from './types/studio';

const DEFAULT_LOCKS: SurpriseLocks = {
  archetype: false,
  fusion: false,
  stylePreset: false,
  colorGrade: false,
  effects: false,
  toggles: false,
};

function getCanvasSize(aspect: AspectRatio) {
  if (aspect === '9:16') return { w: 540, h: 960 };
  if (aspect === '1:1') return { w: 720, h: 720 };
  return { w: 1280, h: 720 };
}

export default function App() {
  const { authReady, user, needsVerification } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen w-full bg-[#070709] flex flex-col items-center justify-center gap-4">
        <BrandLogo size="lg" />
        <Loader2 className="w-5 h-5 animate-spin text-[#00a8ff]" />
      </div>
    );
  }

  if (!user || needsVerification) {
    return <AuthGate />;
  }

  return <StudioApp />;
}

function StudioApp() {
  const { isAdmin, isPremium } = useAuth();
  const [activeView, setActiveView] = useState<WorkspaceView>('studio');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [settings, setSettings] = useState<EditSettings>(DEFAULT_EDIT_SETTINGS);
  const [locks, setLocks] = useState<SurpriseLocks>(DEFAULT_LOCKS);
  const [editSeed, setEditSeed] = useState<number>(101);
  const [variationIndex, setVariationIndex] = useState<number>(0);
  const [semanticSummary, setSemanticSummary] = useState<string>('');
  const [editDirectionBanner, setEditDirectionBanner] = useState<{
    content: string;
    notes: string;
  } | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);

  const handleToggleLock = useCallback((key: SurpriseLockKey) => {
    setLocks((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  // Real user-uploaded media clips
  const [clips, setClips] = useState<MediaClip[]>([]);
  const [isDraggingStage, setIsDraggingStage] = useState(false);
  const [isAnalyzingMedia, setIsAnalyzingMedia] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Audio track state
  const [activeTrack, setActiveTrack] = useState<LoadedAudioTrack | null>(null);
  const [loadingTrackId, setLoadingTrackId] = useState<string | null>(null);
  const [previewingTrackId, setPreviewingTrackId] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isAnalyzingAudio, setIsAnalyzingAudio] = useState(false);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  // Refs for zero-lag audio/video clock sync
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaFileInputRef = useRef<HTMLInputElement>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const sfxSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const gainNodeRef = useRef<GainNode | null>(null);
  const previewCtxRef = useRef<AudioContext | null>(null);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const playheadRef = useRef<number>(0);
  const startCtxTimeRef = useRef<number>(0);
  const startOffsetRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);
  const rafRef = useRef<number>(0);
  const lastSegmentIdxRef = useRef<number>(-1);
  const lastClipIdxRef = useRef<number>(-1);

  const enrichTrackWithLyrics = useCallback((loaded: LoadedAudioTrack) => {
    fetchTrackLyrics(loaded)
      .then((lyrics) => {
        if (lyrics.length === 0) return;
        setActiveTrack((prev) =>
          prev && prev.id === loaded.id
            ? { ...prev, beatMap: { ...prev.beatMap, lyrics } }
            : prev
        );
      })
      .catch(() => {});
  }, []);

  // Load default Funk/Phonk track on mount and position playhead at editStart
  useEffect(() => {
    let cancelled = false;
    setLoadingTrackId(LIBRARY_TRACKS[0].id);
    synthesizeLibraryTrack(LIBRARY_TRACKS[0])
      .then((loaded) => {
        if (!cancelled) {
          const initialT = loaded.beatMap.editStart ?? 0;
          setActiveTrack(loaded);
          playheadRef.current = initialT;
          setCurrentTime(initialT);
          setLoadingTrackId(null);
          enrichTrackWithLyrics(loaded);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingTrackId(null);
      });
    return () => {
      cancelled = true;
    };
  }, [enrichTrackWithLyrics]);

  // Build shot-by-shot edit blueprint
  const segments = useMemo(() => {
    if (!activeTrack) return [];
    return buildEditPlan(activeTrack.beatMap, clips, settings, editSeed);
  }, [activeTrack, clips, settings, editSeed]);

  // Stop library preview playback
  const stopLibraryPreview = useCallback(() => {
    if (previewSourceRef.current) {
      try {
        previewSourceRef.current.stop();
      } catch {
        // ignore
      }
      previewSourceRef.current = null;
    }
    if (previewCtxRef.current) {
      previewCtxRef.current.close().catch(() => {});
      previewCtxRef.current = null;
    }
    setPreviewingTrackId(null);
  }, []);

  // Stop main studio playback
  const stopPlayback = useCallback(() => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.onended = null;
        sourceNodeRef.current.stop();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }
    for (const sfx of sfxSourcesRef.current) {
      try {
        sfx.stop();
      } catch {
        // ignore
      }
    }
    sfxSourcesRef.current = [];
    for (const clip of clips) {
      if (clip.type === 'video' && clip.videoEl) {
        clip.videoEl.pause();
      }
    }
    isPlayingRef.current = false;
    setIsPlaying(false);
  }, [clips]);

  // Start main studio playback from offsetSec
  const startPlayback = useCallback(
    async (
      offsetSec?: number,
      windowOverride?: { editStart: number; editEnd: number },
      segmentsOverride?: CutSegment[]
    ) => {
      if (!activeTrack || clips.length === 0) return;
      stopLibraryPreview();

      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.onended = null;
          sourceNodeRef.current.stop();
        } catch {
          // ignore
        }
        sourceNodeRef.current = null;
      }
      for (const sfx of sfxSourcesRef.current) {
        try {
          sfx.stop();
        } catch {
          // ignore
        }
      }
      sfxSourcesRef.current = [];

      const editStart = windowOverride?.editStart ?? activeTrack.beatMap.editStart ?? 0;
      const editEnd = windowOverride?.editEnd ?? activeTrack.beatMap.editEnd ?? activeTrack.beatMap.duration;
      const startAt =
        offsetSec !== undefined
          ? offsetSec
          : playheadRef.current < editStart || playheadRef.current >= editEnd - 0.15
            ? editStart
            : playheadRef.current;

      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContext();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createBufferSource();
      source.buffer = activeTrack.buffer;
      const playbackRate = settings.slowedReverb ? 0.84 : 1.0;
      source.playbackRate.value = playbackRate;

      const masterGain = ctx.createGain();
      masterGain.gain.value = isMuted ? 0 : 1;
      gainNodeRef.current = masterGain;

      if (settings.slowedReverb) {
        const convolver = ctx.createConvolver();
        convolver.buffer = createReverbImpulse(ctx, 2.8, 2.4, 2400);
        const wet = ctx.createGain();
        wet.gain.value = 0.42;
        const dry = ctx.createGain();
        dry.gain.value = 0.86;
        source.connect(dry);
        dry.connect(masterGain);
        source.connect(convolver);
        convolver.connect(wet);
        wet.connect(masterGain);
      } else {
        source.connect(masterGain);
      }

      masterGain.connect(ctx.destination);

      startOffsetRef.current = Math.max(editStart, Math.min(editEnd - 0.05, startAt));
      startCtxTimeRef.current = ctx.currentTime;
      playheadRef.current = startOffsetRef.current;
      lastSegmentIdxRef.current = -1;
      lastClipIdxRef.current = -1;
      setCurrentTime(startOffsetRef.current);

      if (settings.sfxEnabled) {
        const effectiveBeatMap = windowOverride
          ? { ...activeTrack.beatMap, editStart: windowOverride.editStart, editEnd: windowOverride.editEnd }
          : activeTrack.beatMap;
        sfxSourcesRef.current = scheduleEditSfx(
          ctx,
          masterGain,
          effectiveBeatMap,
          segmentsOverride ?? segments,
          startOffsetRef.current,
          playbackRate
        );
      }

      source.onended = () => {
        if (isPlayingRef.current) {
          isPlayingRef.current = false;
          setIsPlaying(false);
          playheadRef.current = editStart;
          setCurrentTime(editStart);
        }
      };

      sourceNodeRef.current = source;
      isPlayingRef.current = true;
      setIsPlaying(true);

      for (const clip of clips) {
        if (clip.type === 'video' && clip.videoEl) {
          clip.videoEl.muted = true;
          clip.videoEl.play().catch(() => {});
        }
      }

      source.start(0, startOffsetRef.current);
    },
    [activeTrack, clips, isMuted, segments, settings.sfxEnabled, settings.slowedReverb, stopLibraryPreview]
  );

  // Sync mute immediately
  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = isMuted ? 0 : 1;
    }
  }, [isMuted]);

  // Restart playback cleanly on slowed+reverb toggle
  const prevSlowedRef = useRef(settings.slowedReverb);
  useEffect(() => {
    if (prevSlowedRef.current !== settings.slowedReverb) {
      prevSlowedRef.current = settings.slowedReverb;
      if (isPlayingRef.current) {
        startPlayback(playheadRef.current);
      }
    }
  }, [settings.slowedReverb, startPlayback]);

  const handleSeek = useCallback(
    (time: number) => {
      if (!activeTrack) return;
      const editStart = activeTrack.beatMap.editStart ?? 0;
      const editEnd = activeTrack.beatMap.editEnd ?? activeTrack.beatMap.duration;
      const clamped = Math.max(editStart, Math.min(editEnd, time));
      playheadRef.current = clamped;
      lastSegmentIdxRef.current = -1;
      lastClipIdxRef.current = -1;
      setCurrentTime(clamped);

      const seg = segments.find((s) => clamped >= s.start && clamped < s.end);
      const activeClip = clips.length > 0 && seg ? clips[seg.clipIndex % clips.length] : clips[0];
      if (activeClip && activeClip.type === 'video' && activeClip.videoEl && activeClip.duration > 0.2) {
        const segOffset = seg ? seg.sourceOffset * activeClip.duration : 0;
        const desired = (segOffset + (clamped - (seg?.start ?? editStart)) * (seg?.speed ?? 1)) % Math.max(0.2, activeClip.duration - 0.1);
        activeClip.videoEl.currentTime = desired;
      }

      if (isPlayingRef.current) {
        startPlayback(clamped);
      }
    },
    [activeTrack, clips, segments, startPlayback]
  );

  // Main 60 FPS Canvas render loop — keeps video flowing smoothly across kick cuts; only seeks when switching clips or hitting drop phrases
  useEffect(() => {
    const loop = () => {
      if (isPlayingRef.current && audioCtxRef.current && activeTrack) {
        const editStart = activeTrack.beatMap.editStart ?? 0;
        const editEnd = activeTrack.beatMap.editEnd ?? activeTrack.beatMap.duration;
        const playbackRate = settings.slowedReverb ? 0.84 : 1.0;
        const elapsed = (audioCtxRef.current.currentTime - startCtxTimeRef.current) * playbackRate;
        const rawT = startOffsetRef.current + elapsed;

        if (rawT >= editEnd) {
          stopPlayback();
          playheadRef.current = editStart;
          setCurrentTime(editStart);
        } else {
          playheadRef.current = rawT;
          setCurrentTime(rawT);

          const segIdx = segments.findIndex((s) => rawT >= s.start && rawT < s.end);
          if (segIdx !== -1) {
            const seg = segments[segIdx];
            const dur = Math.max(0.12, seg.end - seg.start);
            const clipIdx = clips.length > 0 ? seg.clipIndex % clips.length : 0;
            const activeClip = clips[clipIdx] ?? null;

            if (segIdx !== lastSegmentIdxRef.current) {
              lastSegmentIdxRef.current = segIdx;
              const clipSwitched = clipIdx !== lastClipIdxRef.current;
              lastClipIdxRef.current = clipIdx;

              if (activeClip && activeClip.type === 'video' && activeClip.videoEl && activeClip.duration > 0.2) {
                if (clipSwitched || ((seg.punchKind === 'drop' || seg.punchKind === 'redrop' || seg.punchKind === 'switch') && dur >= 0.45)) {
                  const targetTime = (seg.sourceOffset * activeClip.duration) % Math.max(0.2, activeClip.duration - 0.1);
                  if (Math.abs(activeClip.videoEl.currentTime - targetTime) > 0.6) {
                    activeClip.videoEl.currentTime = targetTime;
                  }
                }
              }
            }

            // Continuous intra-shot Twixtor velocity curve modulation (slows calmly on calm breakdowns!)
            if (activeClip && activeClip.type === 'video' && activeClip.videoEl && activeClip.duration > 0.2) {
              const rawP = Math.max(0, Math.min(1, (rawT - seg.start) / dur));
              let dynRate = seg.speed;
              if (seg.punchKind === 'calm') {
                dynRate = 0.38 + 0.16 * rawP;
              } else if (settings.velocityRamps) {
                if (seg.velocityCurve === 'snap-out') {
                  dynRate = 0.58 + 1.45 * Math.exp(-rawP * 4.2);
                } else if (seg.velocityCurve === 'slow-mo') {
                  dynRate = 0.48 + 0.65 * Math.pow(rawP, 2.4);
                } else if (seg.velocityCurve === 'fast-burst') {
                  dynRate = 1.65 - 0.45 * rawP;
                } else if (seg.velocityCurve === 'freeze-hit') {
                  dynRate = 0.22;
                }
              }
              activeClip.videoEl.playbackRate = Math.max(0.2, Math.min(2.2, dynRate * playbackRate));
            }
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas && activeTrack && clips.length > 0) {
        const { w, h } = getCanvasSize(aspectRatio);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderEditFrame(ctx, w, h, {
            currentTime: playheadRef.current,
            beatMap: activeTrack.beatMap,
            settings,
            segments,
            clips,
            isPlaying: isPlayingRef.current,
            showWatermark: !isPremium,
          });
        }
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [activeTrack, aspectRatio, clips, isPremium, segments, settings, stopPlayback]);

  // Add video/photo files -> fast analyze + cache crisp action frames -> background semantic tag
  const handleAddMedia = useCallback(async (fileList: FileList | File[]) => {
    setUploadError(null);
    const validFiles = Array.from(fileList).filter(
      (f) =>
        f.type.startsWith('video/') ||
        f.type.startsWith('image/') ||
        /\.(mp4|webm|mov|m4v|jpg|jpeg|png|webp)$/i.test(f.name)
    );
    if (!validFiles.length) {
      setUploadError('Drop a valid video (MP4, WebM, MOV) or photo (JPG, PNG, WebP).');
      return;
    }

    setIsAnalyzingMedia(true);
    const added: MediaClip[] = [];

    try {
      for (const file of validFiles.slice(0, 6)) {
        const isImg =
          file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
        const url = URL.createObjectURL(file);

        if (isImg) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = url;
          await new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
            setTimeout(resolve, 3500);
          });
          if (img.naturalWidth > 0) {
            const analysis = analyzeImageClip(img);
            added.push({
              id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              type: 'image',
              duration: 0,
              url,
              imgEl: img,
              width: img.naturalWidth,
              height: img.naturalHeight,
              thumbnail: analysis.thumbnail,
              focalPoints: analysis.focalPoints,
              subjectBox: analysis.subjectBox,
              visualProfile: analysis.visualProfile,
            });
          }
        } else {
          const video = document.createElement('video');
          video.src = url;
          video.muted = true;
          video.playsInline = true;
          video.loop = true;
          video.preload = 'auto';

          await new Promise<void>((resolve) => {
            const done = () => resolve();
            video.onloadedmetadata = done;
            video.onerror = done;
            setTimeout(done, 4000);
          });

          const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 6;
          const analysis = await analyzeVideoClip(video, dur);

          added.push({
            id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            type: 'video',
            duration: dur,
            url,
            videoEl: video,
            width: video.videoWidth || 1280,
            height: video.videoHeight || 720,
            thumbnail: analysis.thumbnail,
            hotspotOffsets: analysis.hotspotOffsets,
            peakActionOffset: analysis.peakActionOffset,
            focalPoints: analysis.focalPoints,
            subjectBox: analysis.subjectBox,
            visualProfile: analysis.visualProfile,
            cachedFrames: analysis.cachedFrames,
          });
        }
      }

      if (added.length > 0) {
        const first = added[0];
        if (first.height > first.width * 1.15) {
          setAspectRatio('9:16');
        } else if (first.width > first.height * 1.25) {
          setAspectRatio('16:9');
        }
        const nextClips = [...clips, ...added].slice(0, 6);
        setClips(nextClips);
        setEditSeed((s) => s + Math.floor(Math.random() * 900 + 37));

        // Silent non-blocking semantic vision + character/object locator in the background
        const thumbPayload = extractFastThumbnailPayload(nextClips);
        if (thumbPayload.length > 0) {
          fetch('./api/describe-media', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ frames: thumbPayload }),
          })
            .then((r) => {
              const ct = r.headers.get('content-type') || '';
              if (!r.ok || !ct.includes('application/json')) return null;
              return r.json();
            })
            .then((data) => {
              if (!data) return;
              if (data?.summary) setSemanticSummary(data.summary);
              if (Array.isArray(data?.subjects) && data.subjects.length > 0) {
                setClips((prev) =>
                  prev.map((c, idx) => {
                    const matchedIdx = thumbPayload.findIndex((p) => p.clipIndex === idx);
                    const sub = matchedIdx >= 0 ? data.subjects[matchedIdx] : null;
                    if (!sub || typeof sub.cx !== 'number' || typeof sub.cy !== 'number') {
                      return c;
                    }
                    const box = {
                      cx: Math.max(0.15, Math.min(0.85, sub.cx)),
                      cy: Math.max(0.15, Math.min(0.85, sub.cy)),
                      w: Math.max(0.22, Math.min(0.92, sub.w ?? 0.55)),
                      h: Math.max(0.22, Math.min(0.92, sub.h ?? 0.62)),
                    };
                    return {
                      ...c,
                      subjectBox: box,
                      focalPoints: [
                        { x: box.cx, y: box.cy },
                        { x: Math.max(0.2, box.cx - box.w * 0.14), y: Math.max(0.2, box.cy - box.h * 0.1) },
                        { x: Math.min(0.8, box.cx + box.w * 0.14), y: Math.min(0.8, box.cy + box.h * 0.1) },
                      ],
                    };
                  })
                );
              }
            })
            .catch(() => {});
        }
      }
    } finally {
      setIsAnalyzingMedia(false);
    }
  }, [clips]);

  const handleRemoveClip = (id: string) => {
    stopPlayback();
    setSemanticSummary('');
    setEditDirectionBanner(null);
    setClips((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target?.url) URL.revokeObjectURL(target.url);
      return prev.filter((c) => c.id !== id);
    });
  };

  // INSTANT (< 5ms) Content-Aware + Song-Aware Edit Generator (supports selected style OR "Surprise Me!")
  const runDirectedGeneration = useCallback(
    async (surpriseMe: boolean) => {
      if (!activeTrack) return;
      if (clips.length === 0) {
        mediaFileInputRef.current?.click();
        return;
      }

      stopPlayback();
      stopLibraryPreview();
      setUploadError(null);

      const prevPreDropSec =
        activeTrack.beatMap.dropTime - (activeTrack.beatMap.editStart ?? 0);
      const nextWindow = pickVariedEditWindow(activeTrack.beatMap, prevPreDropSec);
      const updatedTrack: LoadedAudioTrack = {
        ...activeTrack,
        beatMap: {
          ...activeTrack.beatMap,
          editStart: nextWindow.editStart,
          editEnd: nextWindow.editEnd,
        },
      };
      setActiveTrack(updatedTrack);

      const nextVar = variationIndex + 1;
      const plan = generateInstantDirectedPlan(
        clips,
        updatedTrack,
        settings.slowedReverb,
        settings.archetypeId,
        nextVar,
        semanticSummary,
        surpriseMe,
        settings.fusionEnabled,
        settings.secondaryArchetypeId,
        surpriseMe ? locks : undefined,
        settings.styleId,
        settings.colorGrade
      );

      const nextSeed = Math.floor(Math.random() * 1_000_000) + nextVar * 173;
      const nextSettings: EditSettings = {
        ...settings,
        ...plan.tuning,
        archetypeId: plan.archetypeId,
        fusionEnabled: plan.fusionEnabled,
        secondaryArchetypeId: plan.secondaryArchetypeId,
        styleId: plan.styleId,
        colorGrade: plan.colorGrade,
        // Keep SFX and Following Lyrics strictly under user control (off by default)
        sfxEnabled: settings.sfxEnabled,
        syncLyrics: settings.syncLyrics,
      };
      const nextSegments = buildEditPlan(updatedTrack.beatMap, clips, nextSettings, nextSeed);

      setVariationIndex(nextVar);
      setEditSeed(nextSeed);
      setSettings(nextSettings);
      setEditDirectionBanner({
        content: plan.contentSummary,
        notes: `${nextWindow.preDropSec}s pre-drop · ${plan.directorNotes}`,
      });

      const startAt = nextWindow.editStart;
      playheadRef.current = startAt;
      setCurrentTime(startAt);
      await startPlayback(startAt, nextWindow, nextSegments);
    },
    [
      activeTrack,
      clips,
      locks,
      semanticSummary,
      settings,
      startPlayback,
      stopLibraryPreview,
      stopPlayback,
      variationIndex,
    ]
  );

  const handleGenerateEdit = useCallback(() => runDirectedGeneration(false), [runDirectedGeneration]);
  const handleSurpriseMe = useCallback(() => runDirectedGeneration(true), [runDirectedGeneration]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        activeView !== 'studio' ||
        isExportOpen
      ) {
        return;
      }
      if (e.code === 'Space' && clips.length > 0) {
        e.preventDefault();
        if (isPlayingRef.current) stopPlayback();
        else startPlayback();
      } else if (e.key.toLowerCase() === 'g') {
        handleGenerateEdit();
      } else if (e.key.toLowerCase() === 'd' && activeTrack && clips.length > 0) {
        handleSeek(Math.max(0, activeTrack.beatMap.dropTime - 1.2));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTrack, activeView, clips.length, handleGenerateEdit, handleSeek, isExportOpen, startPlayback, stopPlayback]);

  // Audio upload handler
  const handleUploadAudio = useCallback(
    async (file: File) => {
      stopPlayback();
      stopLibraryPreview();
      setIsAnalyzingAudio(true);
      setUploadError(null);
      try {
        const analyzed = await analyzeCustomAudioFile(file);
        const startT = analyzed.beatMap.editStart ?? 0;
        setActiveTrack(analyzed);
        playheadRef.current = startT;
        setCurrentTime(startT);
        setActiveView('studio');
        enrichTrackWithLyrics(analyzed);
      } catch {
        setUploadError('Could not decode that audio file. Try MP3, WAV, or M4A.');
      } finally {
        setIsAnalyzingAudio(false);
      }
    },
    [enrichTrackWithLyrics, stopLibraryPreview, stopPlayback]
  );

  // Library preview handler
  const handlePreviewTrack = useCallback(
    async (meta: LibraryTrackMeta) => {
      if (previewingTrackId === meta.id) {
        stopLibraryPreview();
        return;
      }
      stopPlayback();
      stopLibraryPreview();
      setLoadingTrackId(meta.id);
      try {
        const loaded = await synthesizeLibraryTrack(meta);
        const ctx = new AudioContext();
        previewCtxRef.current = ctx;
        const src = ctx.createBufferSource();
        src.buffer = loaded.buffer;
        src.connect(ctx.destination);
        src.onended = () => setPreviewingTrackId(null);
        previewSourceRef.current = src;
        setPreviewingTrackId(meta.id);
        src.start(0, Math.max(0, loaded.beatMap.dropTime - 1.7));
      } finally {
        setLoadingTrackId(null);
      }
    },
    [previewingTrackId, stopLibraryPreview, stopPlayback]
  );

  const handleSelectLibraryTrack = useCallback(
    async (meta: LibraryTrackMeta) => {
      stopPlayback();
      stopLibraryPreview();
      setLoadingTrackId(meta.id);
      try {
        const loaded = await synthesizeLibraryTrack(meta);
        const startT = loaded.beatMap.editStart ?? 0;
        setActiveTrack(loaded);
        playheadRef.current = startT;
        setCurrentTime(startT);
        setActiveView('studio');
        enrichTrackWithLyrics(loaded);
      } finally {
        setLoadingTrackId(null);
      }
    },
    [enrichTrackWithLyrics, stopLibraryPreview, stopPlayback]
  );

  const handleSelectPreset = (id: EditStyleId) => {
    const preset = getPresetById(id);
    setSettings((prev) => ({
      ...prev,
      ...preset.settings,
      styleId: id,
    }));
  };

  const handleSelectArchetype = (id: EditArchetypeId) => {
    const tuning = getArchetypeTuning(id);
    setSettings((prev) => ({
      ...prev,
      ...tuning,
      archetypeId: id,
    }));
    setEditSeed((s) => s + Math.floor(Math.random() * 400 + 37));
  };

  const handleUpdateSettings = (patch: Partial<EditSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleJumpToDrop = () => {
    if (!activeTrack || clips.length === 0) return;
    const pre = Math.max(0, activeTrack.beatMap.dropTime - 1.4);
    handleSeek(pre);
    if (!isPlayingRef.current) startPlayback(pre);
  };

  const handleOpenExport = () => {
    if (clips.length === 0) {
      mediaFileInputRef.current?.click();
      return;
    }
    stopPlayback();
    stopLibraryPreview();
    setIsExportOpen(true);
  };

  const activeArchetype = getArchetypeById(settings.archetypeId);
  const activeSecondaryId = settings.fusionEnabled
    ? resolveSecondaryArchetype(settings.archetypeId, settings.secondaryArchetypeId, editSeed)
    : settings.archetypeId;
  const activeSecondary = getArchetypeById(activeSecondaryId);
  const activeStyleTitle =
    settings.fusionEnabled && activeSecondaryId !== settings.archetypeId
      ? `${activeArchetype.name} × ${activeSecondary.name}`
      : activeArchetype.name;

  return (
    <div className="min-h-screen lg:h-screen w-full flex flex-col bg-[#070709] text-[#f4f4f6] lg:overflow-hidden">
      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        onOpenExport={handleOpenExport}
        isAdmin={isAdmin}
      />

      {activeView === 'library' ? (
        <SoundLibrary
          tracks={LIBRARY_TRACKS}
          activeTrackId={activeTrack?.id ?? null}
          previewingTrackId={previewingTrackId}
          loadingTrackId={loadingTrackId}
          onPreviewTrack={handlePreviewTrack}
          onSelectTrack={handleSelectLibraryTrack}
          onUploadAudio={handleUploadAudio}
          customTrackName={activeTrack?.isCustom ? activeTrack.title : null}
        />
      ) : activeView === 'profile' ? (
        <ProfileView />
      ) : activeView === 'accounts' && isAdmin ? (
        <AccountsView />
      ) : (
        <main className="flex-1 flex flex-col lg:flex-row min-h-0">
          {/* Dominant Stage */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingStage(true);
              }}
              onDragLeave={() => setIsDraggingStage(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingStage(false);
                const files = Array.from(e.dataTransfer.files);
                const audioFile = files.find(
                  (f) => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg)$/i.test(f.name)
                );
                const mediaFiles = files.filter(
                  (f) =>
                    f.type.startsWith('video/') ||
                    f.type.startsWith('image/') ||
                    /\.(mp4|webm|mov|m4v|jpg|jpeg|png|webp)$/i.test(f.name)
                );
                if (mediaFiles.length > 0) handleAddMedia(mediaFiles);
                if (audioFile) handleUploadAudio(audioFile);
              }}
              className={`relative flex-1 min-h-[380px] flex flex-col items-center justify-center p-4 md:p-5 bg-[#070709] overflow-hidden transition-colors ${
                isDraggingStage ? 'bg-[#101308]' : ''
              }`}
            >
              <input
                ref={mediaFileInputRef}
                type="file"
                accept="video/*,image/*,.mp4,.webm,.mov,.jpg,.jpeg,.png,.webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleAddMedia(e.target.files);
                  e.target.value = '';
                }}
              />

              {/* Top metadata strip */}
              <div className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-3 mb-2.5 text-xs text-[#9898a6]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-semibold text-[#f4f4f6] whitespace-nowrap">
                    {clips.length > 0
                      ? `${clips.length} clip${clips.length > 1 ? 's' : ''} loaded`
                      : 'No media loaded'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[240px] text-[#c8c8d4]">
                    {activeStyleTitle}
                  </span>
                  {activeTrack && (
                    <>
                      <span aria-hidden="true" className="hidden sm:inline">·</span>
                      <span className="hidden sm:inline truncate max-w-[180px]">
                        {activeTrack.title}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => mediaFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#d4ff00] hover:text-[#f4f4f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {clips.length > 0 ? 'Add Vid / Pic' : 'Upload Vid / Pic'}
                  </button>
                </div>
              </div>

              {/* Monitor Frame OR Clean Empty Drop Zone */}
              <div className="relative flex-1 w-full flex items-center justify-center min-h-0">
                {clips.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => mediaFileInputRef.current?.click()}
                    className={`w-full max-w-xl aspect-[16/10] max-h-full flex flex-col items-center justify-center gap-4 p-8 border border-dashed rounded bg-[#0c0c10] hover:border-[#d4ff00] transition-colors cursor-pointer ${
                      isDraggingStage ? 'border-[#d4ff00] bg-[#101308]' : 'border-[#32323d]'
                    }`}
                  >
                    <div className="w-14 h-14 rounded-full bg-[#15151c] border border-[#2a2a35] flex items-center justify-center">
                      <Upload className="w-6 h-6 text-[#d4ff00]" />
                    </div>
                    <div className="text-center space-y-1.5">
                      <h1 className="font-display text-xl md:text-2xl font-bold text-[#f4f4f6] text-balance">
                        Drop your video or photos
                      </h1>
                      <p className="text-xs md:text-sm text-[#9898a6] max-w-md">
                        Upload videos or photos (MP4, WebM, MOV, JPG, PNG), pick a Funk or Phonk track, and hit <strong className="text-[#f4f4f6]">Generate Edit</strong> for an instant beat-synced cut.
                      </p>
                    </div>
                    <span className="mt-1 px-5 py-2.5 text-xs font-bold text-[#070709] bg-[#d4ff00] rounded whitespace-nowrap">
                      Choose Files
                    </span>
                  </button>
                ) : (
                  <>
                    <canvas
                      ref={canvasRef}
                      onClick={() => {
                        if (isPlayingRef.current) stopPlayback();
                        else startPlayback();
                      }}
                      className={`max-h-full max-w-full w-auto h-auto rounded-[2px] border transition-colors cursor-pointer block ${
                        isDraggingStage ? 'border-[#d4ff00] border-dashed' : 'border-[#23232b]'
                      }`}
                    />

                    {!isPlaying && !isDraggingStage && !isAnalyzingMedia && activeTrack && (
                      <button
                        type="button"
                        onClick={() => startPlayback()}
                        aria-label="Play edit"
                        className="absolute w-14 h-14 rounded-full bg-[#070709]/80 hover:bg-[#d4ff00] text-[#f4f4f6] hover:text-[#070709] border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Play className="w-6 h-6 fill-current ml-0.5" />
                      </button>
                    )}
                  </>
                )}

                {(isAnalyzingAudio || isAnalyzingMedia) && (
                  <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-2.5 text-xs text-[#f4f4f6]">
                    <Loader2 className="w-6 h-6 animate-spin text-[#d4ff00]" />
                    <span className="font-medium">
                      {isAnalyzingAudio
                        ? 'Detecting beats, kicks, and drop…'
                        : 'Preparing action frames & focal crops…'}
                    </span>
                  </div>
                )}

                {isDraggingStage && clips.length > 0 && (
                  <div className="pointer-events-none absolute inset-0 border-2 border-dashed border-[#d4ff00] bg-[#070709]/70 flex flex-col items-center justify-center gap-2">
                    <Film className="w-8 h-8 text-[#d4ff00]" />
                    <p className="text-sm font-semibold text-[#f4f4f6]">
                      Drop videos, photos, or audio to add them
                    </p>
                  </div>
                )}
              </div>

              {editDirectionBanner && clips.length > 0 && (
                <div className="w-full max-w-5xl mt-2.5 px-3 py-2 bg-[#0f0f13] border border-[#23232b] rounded text-xs text-[#c8c8d4] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <span className="truncate">
                    <strong className="text-[#d4ff00]">Matched:</strong>{' '}
                    {editDirectionBanner.content}
                  </span>
                  <span className="text-[#858594] truncate sm:max-w-[44%]">
                    {editDirectionBanner.notes}
                  </span>
                </div>
              )}

              {uploadError && (
                <p className="mt-2 text-xs text-[#ff4d2e] max-w-5xl text-center">{uploadError}</p>
              )}

              {/* Uploaded Clip Strip */}
              {clips.length > 0 && (
                <div className="w-full max-w-5xl mt-2 flex items-center gap-2 overflow-x-auto pb-1">
                  {clips.map((clip, i) => (
                    <div
                      key={clip.id}
                      className="flex items-center gap-2 pr-2.5 pl-1 py-1 bg-[#0f0f13] border border-[#23232b] rounded text-xs shrink-0"
                    >
                      <div className="w-10 h-7 rounded-[2px] overflow-hidden bg-[#1a1a22] flex items-center justify-center shrink-0">
                        {clip.thumbnail ? (
                          <img
                            src={clip.thumbnail}
                            alt={clip.name}
                            className="w-full h-full object-cover"
                          />
                        ) : clip.type === 'image' ? (
                          <ImageIcon className="w-3.5 h-3.5 text-[#9898a6]" />
                        ) : (
                          <Film className="w-3.5 h-3.5 text-[#9898a6]" />
                        )}
                      </div>
                      <span className="font-mono text-[#d4ff00]">0{i + 1}</span>
                      <span className="max-w-[110px] truncate text-[#d4d4dc]">{clip.name}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveClip(clip.id)}
                        aria-label={`Remove ${clip.name}`}
                        className="text-[#686876] hover:text-[#ff4d2e] cursor-pointer ml-0.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Edit Type Switcher Strip */}
              <div className="w-full max-w-5xl mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => handleUpdateSettings({ fusionEnabled: !settings.fusionEnabled })}
                  title="Mix multiple edit types across drop & switch-up sections"
                  className={`px-2 py-1 text-[10px] font-bold rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    settings.fusionEnabled
                      ? 'border-[#d4ff00] bg-[#d4ff00]/16 text-[#d4ff00]'
                      : 'border-[#2c2c38] bg-[#0f0f13] text-[#858594] hover:text-[#f4f4f6]'
                  }`}
                >
                  {settings.fusionEnabled ? 'Mix: ON' : 'Mix: OFF'}
                </button>
                <span className="text-[11px] font-semibold text-[#858594] pr-0.5 whitespace-nowrap shrink-0">
                  Style:
                </span>
                {EDIT_ARCHETYPES.map((arch) => {
                  const active = settings.archetypeId === arch.id;
                  const isMixed = settings.fusionEnabled && !active && activeSecondaryId === arch.id;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() => handleSelectArchetype(arch.id)}
                      title={arch.tagline}
                      className={`px-2.5 py-1.5 text-[11px] font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-[#d4ff00] bg-[#d4ff00]/12 text-[#f4f4f6]'
                          : isMixed
                            ? 'border-[#48e5c2]/65 bg-[#48e5c2]/10 text-[#d8f9f1]'
                            : 'border-[#23232b] bg-[#0f0f13] text-[#9898a6] hover:border-[#3a3a48] hover:text-[#f4f4f6]'
                      }`}
                    >
                      {arch.name}
                    </button>
                  );
                })}
              </div>

              {/* Transport & Primary "Generate Edit" / "Surprise Me!" Bar */}
              <div className="w-full max-w-5xl mt-2 flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[#1d1d24]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateEdit}
                    disabled={!activeTrack || isAnalyzingMedia}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-[#070709] bg-[#d4ff00] hover:bg-[#c2eb00] disabled:opacity-40 rounded transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Clapperboard className="w-3.5 h-3.5" />
                    {clips.length === 0 ? 'Upload & Generate' : 'Generate Edit'}
                  </button>

                  <button
                    type="button"
                    onClick={handleSurpriseMe}
                    disabled={!activeTrack || isAnalyzingMedia}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#f4f4f6] bg-[#1a1a24] hover:bg-[#252534] border border-[#3a3a4c] hover:border-[#d4ff00] disabled:opacity-40 rounded transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-[#d4ff00]" />
                    Surprise Me!
                  </button>

                  <button
                    type="button"
                    onClick={() => (isPlaying ? stopPlayback() : startPlayback())}
                    disabled={!activeTrack || clips.length === 0}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#f4f4f6] bg-[#17171f] hover:bg-[#23232f] border border-[#2c2c38] disabled:opacity-40 rounded transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5 fill-current" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Play
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSeek(activeTrack?.beatMap.editStart ?? 0)}
                    disabled={clips.length === 0}
                    aria-label="Restart"
                    className="p-2 text-[#9898a6] hover:text-[#f4f4f6] bg-[#0f0f13] border border-[#23232b] disabled:opacity-40 rounded transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    className="p-2 text-[#9898a6] hover:text-[#f4f4f6] bg-[#0f0f13] border border-[#23232b] rounded transition-colors cursor-pointer"
                  >
                    {isMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#ff4d2e]" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Aspect ratio switcher */}
                <div className="flex items-center gap-0.5 p-0.5 bg-[#0f0f13] border border-[#23232b] rounded">
                  {(['9:16', '16:9', '1:1'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setAspectRatio(ratio)}
                      className={`px-2.5 py-1 text-[11px] font-mono font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
                        aspectRatio === ratio
                          ? 'bg-[#f4f4f6] text-[#070709]'
                          : 'text-[#9898a6] hover:text-[#f4f4f6]'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <Timeline
              beatMap={activeTrack?.beatMap ?? null}
              segments={segments}
              currentTime={currentTime}
              onSeek={handleSeek}
              onJumpToDrop={handleJumpToDrop}
              slowedReverb={settings.slowedReverb}
            />
          </div>

          <Inspector
            settings={settings}
            locks={locks}
            onToggleLock={handleToggleLock}
            onUpdateSettings={handleUpdateSettings}
            onSelectPreset={handleSelectPreset}
            onSelectArchetype={handleSelectArchetype}
            onSurpriseMe={handleSurpriseMe}
            tracks={LIBRARY_TRACKS}
            activeTrack={activeTrack}
            previewingTrackId={previewingTrackId}
            loadingTrackId={loadingTrackId}
            onPreviewTrack={handlePreviewTrack}
            onSelectTrack={handleSelectLibraryTrack}
            onUploadAudio={handleUploadAudio}
            onOpenFullLibrary={() => setActiveView('library')}
            lyricsCount={activeTrack?.beatMap.lyrics?.length ?? 0}
          />
        </main>
      )}

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        track={activeTrack}
        clips={clips}
        settings={settings}
        segments={segments}
        aspectRatio={aspectRatio}
        showWatermark={!isPremium}
      />
    </div>
  );
}
