export type AspectRatio = '9:16' | '16:9' | '1:1';

export type WorkspaceView = 'studio' | 'library' | 'profile' | 'accounts';

export type SurpriseLockKey =
  | 'archetype'
  | 'fusion'
  | 'stylePreset'
  | 'colorGrade'
  | 'effects'
  | 'toggles';

export type SurpriseLocks = Record<SurpriseLockKey, boolean>;

export type EditStyleId =
  | 'sigma-drift'
  | 'brazilian-bounce'
  | 'vhs-tape'
  | 'hardcore-phonk'
  | 'slowed-reverb'
  | 'clean-cinema';

export type EditArchetypeId =
  | 'aura-edit'
  | 'velocity-twixtor'
  | 'freeze-frame'
  | 'jedag-jedug'
  | 'ae-flow'
  | 'impact-frame'
  | '3d-parallax'
  | '1v1-rivals';

export type ColorGradeId =
  | 'obsidian-teal'
  | 'crimson-heat'
  | 'vhs-fade'
  | 'ink-mono'
  | 'cyan-void'
  | 'film-amber';

export type ShotType =
  | 'wide'
  | 'closeup-center'
  | 'closeup-left'
  | 'closeup-right'
  | 'macro'
  | 'dutch-left'
  | 'dutch-right'
  | 'split-dual'
  | 'triptych'
  | 'quad-grid'
  | 'kaleido'
  | 'pip-inset'
  | 'film-strip'
  | 'freeze-pop'
  | 'parallax-3d';

export type TransitionType =
  | 'hard-cut'
  | 'cross-dissolve'
  | 'slide-reveal'
  | 'wipe-split'
  | 'film-burn'
  | 'whip-left'
  | 'whip-right'
  | 'whip-up'
  | 'zoom-in'
  | 'zoom-out'
  | 'flash-white'
  | 'shutter-blink'
  | 'glitch-slice'
  | 'spin-snap'
  | 'impact-invert'
  | 'perspective-flip'
  | 'cross-zoom'
  | 'diagonal-slice';

export type CameraMove =
  | 'steady'
  | 'orbit-sway'
  | 'tilt-swing'
  | 'step-pan'
  | 'push-in'
  | 'pull-out'
  | 'pan-left'
  | 'pan-right'
  | 'bounce'
  | 'slam-hold'
  | 'slow-drift';

export type VelocityCurve =
  | 'smooth-ramp'
  | 'snap-out'
  | 'slow-mo'
  | 'fast-burst'
  | 'freeze-hit';

export type FxAccent =
  | 'none'
  | 'echo-ghost'
  | 'halftone'
  | 'speed-lines'
  | 'chromatic-burst'
  | 'bw-punch'
  | 'warm-flare'
  | 'film-burn'
  | 'neon-rim'
  | 'vhs-osd'
  | 'subject-freeze'
  | 'aura-halo';

export interface LyricLine {
  start: number; // absolute seconds in track
  end: number;   // absolute seconds in track
  text: string;
}

export interface BeatMap {
  duration: number;
  editStart: number; // ~2.4s before drop
  editEnd: number;   // ~11.5s after drop (tight TikTok/Shorts window)
  bpm: number;
  dropTime: number;
  dropEndTime: number;
  kickTimes: number[];
  snareTimes: number[];
  accentTimes: number[];
  beatTimes: number[];
  waveform: number[];
  energyCurve?: number[]; // 10Hz full-mix RMS curve (0..1)
  bassCurve?: number[];   // 10Hz low-band sub/kick curve (0..1)
  lyrics?: LyricLine[];
}

export interface LibraryTrackMeta {
  id: string;
  title: string;
  artist: string;
  genre: string;
  bpm: number;
  musicalKey: string;
  duration: number;
  bars: number;
  dropBar: number;
  mood: string;
  license: string;
  hasVocals: boolean;
  artwork?: string;
  seedColor: string;
  variant:
    | 'drift-cowbell'
    | 'baile-tamborzao'
    | 'memphis-dark'
    | 'automotivo-bounce'
    | 'overdrive-150'
    | 'wave-suburb';
}

export interface LoadedAudioTrack {
  id: string;
  title: string;
  subtitle: string;
  bpm: number;
  isCustom: boolean;
  buffer: AudioBuffer;
  beatMap: BeatMap;
}

export interface EditSettings {
  styleId: EditStyleId;
  archetypeId: EditArchetypeId;
  fusionEnabled: boolean;
  secondaryArchetypeId: EditArchetypeId | 'auto';
  colorGrade: ColorGradeId;
  intensity: number;
  shake: number;
  zoomPunch: number;
  rgbSplit: number;
  flash: number;
  gradeStrength: number;
  grain: number;
  vhsWarp: number;
  velocityRamps: boolean;
  beatCuts: boolean;
  letterbox: boolean;
  negativeFrame: boolean;
  mirrorCuts: boolean;
  slowedReverb: boolean;
  syncLyrics: boolean;
  sfxEnabled: boolean;
  textBehindSubject: boolean;
  crispEnhance: boolean;
  particles: number;
  impactText: string;
  showImpactText: boolean;
}

export interface EditStylePreset {
  id: EditStyleId;
  name: string;
  description: string;
  settings: Partial<EditSettings>;
}

export interface EditArchetypeMeta {
  id: EditArchetypeId;
  name: string;
  tagline: string;
}

export interface CutSegment {
  index: number;
  start: number;
  end: number;
  clipIndex: number;
  altClipIndex: number; // secondary clip for split/triptych montage
  sourceOffset: number; // normalized 0..0.85 into source video duration
  speed: number;
  mirror: boolean;
  zoomBase: number;
  punchKind: 'none' | 'kick' | 'drop' | 'snare' | 'build' | 'fakeout' | 'switch' | 'calm' | 'redrop';
  energyLevel?: number; // 0..1 normalized musical energy during this shot
  shotType: ShotType;
  transition: TransitionType;
  transitionDuration: number;
  cameraMove: CameraMove;
  velocityCurve: VelocityCurve;
  fxAccent: FxAccent;
  cropX: number; // normalized 0..1 focal point X
  cropY: number; // normalized 0..1 focal point Y
  stutterCount: number; // 1 = normal, 2-3 = rapid snare-roll stutter
  archetypeId?: EditArchetypeId; // effective style for this segment when mixing styles
  overlayText?: string; // choreographed intro quote / beat word / VS label
  overlayStyle?: 'quote-stack' | 'word-pop' | 'vs-badge' | 'manga-card' | 'cinema-title' | 'vhs-boot';
}

export interface FocalPoint {
  x: number;
  y: number;
}

export interface SubjectBox {
  cx: number; // normalized 0..1 horizontal center of character/main object
  cy: number; // normalized 0..1 vertical center of character/main object
  w: number;  // normalized 0.15..1 width of subject
  h: number;  // normalized 0.15..1 height of subject
}

export interface VisualProfile {
  brightness: number; // 0..1
  saturation: number; // 0..1
  warmth: number; // -1..+1
  contrast: number; // 0..1
  motionLevel: number; // 0..1
}

export interface CachedFrame {
  offset: number;
  canvas: HTMLCanvasElement;
}

export interface MediaClip {
  id: string;
  name: string;
  type: 'video' | 'image' | 'demo';
  duration: number;
  url?: string;
  videoEl?: HTMLVideoElement;
  imgEl?: HTMLImageElement;
  width: number;
  height: number;
  thumbnail?: string;
  hotspotOffsets?: number[]; // normalized 0..0.88 best action timestamps for video
  peakActionOffset?: number; // exact peak motion frame offset aligned to dropTime
  focalPoints?: FocalPoint[]; // high-detail subject crops for virtual multi-cam
  subjectBox?: SubjectBox; // detected character / main object bounding box
  visualProfile?: VisualProfile;
  cachedFrames?: CachedFrame[]; // 0ms frames for stutters, splits & posters
}

export interface DirectedShot {
  clipIndex: number;
  sourceOffset: number;
  focusX: number;
  focusY: number;
  shotType: ShotType;
  transition: TransitionType;
  cameraMove: CameraMove;
  velocityCurve: VelocityCurve;
  fxAccent: FxAccent;
  stutterCount: number;
}

export interface DirectedEditPlan {
  contentSummary: string;
  directorNotes: string;
  recommendedArchetype: EditArchetypeId;
  recommendedGrade: ColorGradeId;
  styleTuning: {
    intensity: number;
    shake: number;
    zoomPunch: number;
    rgbSplit: number;
    flash: number;
    gradeStrength: number;
    grain: number;
    vhsWarp: number;
    letterbox: boolean;
    negativeFrame: boolean;
    mirrorCuts: boolean;
    velocityRamps: boolean;
  };
  shots: DirectedShot[];
}

export interface ExportOptions {
  resolution: '720p' | '1080p';
  fps: 30 | 60;
  includeAudio: boolean;
}
