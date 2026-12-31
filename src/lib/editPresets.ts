import type {
  BeatMap,
  CameraMove,
  ColorGradeId,
  CutSegment,
  DirectedEditPlan,
  EditArchetypeId,
  EditArchetypeMeta,
  EditSettings,
  EditStyleId,
  EditStylePreset,
  FxAccent,
  MediaClip,
  ShotType,
  TransitionType,
  VelocityCurve,
} from '../types/studio';
import { sampleBeatMapEnergy } from './beatDetector';

export const COLOR_GRADES: { id: ColorGradeId; name: string; swatch: string }[] = [
  { id: 'obsidian-teal', name: 'Obsidian Teal', swatch: '#0e3c45' },
  { id: 'crimson-heat', name: 'Crimson Heat', swatch: '#8f1f14' },
  { id: 'ink-mono', name: 'Ink Mono', swatch: '#35353c' },
  { id: 'vhs-fade', name: 'VHS Fade', swatch: '#4a3d52' },
  { id: 'cyan-void', name: 'Cyan Void', swatch: '#0f4c5c' },
  { id: 'film-amber', name: 'Film Amber', swatch: '#6e471a' },
];

export const EDIT_ARCHETYPES: EditArchetypeMeta[] = [
  {
    id: 'aura-edit',
    name: 'Aura Edit',
    tagline: 'Deep Glow aura halo, dark shadow CC, pre-drop hook & exposure pop',
  },
  {
    id: 'velocity-twixtor',
    name: 'Velocity',
    tagline: 'Twixtor speed ramps (fast burst -> butter slow-mo) + elastic whip cuts',
  },
  {
    id: 'freeze-frame',
    name: 'Freeze Frame',
    tagline: 'Viral funk freeze: world turns B&W while subject pops in glowing color',
  },
  {
    id: 'jedag-jedug',
    name: 'Jedag Jedug',
    tagline: 'High-energy JJ bass pump, rhythmic bounce tilt, RGB twitch & strobe',
  },
  {
    id: 'ae-flow',
    name: 'AE Flow',
    tagline: 'Seamless After Effects directional whips, S_BlurMoCurves & film burns',
  },
  {
    id: 'impact-frame',
    name: 'Impact Frame',
    tagline: 'AMV/Anime B&W negative flash frames, speed lines & halftone slams',
  },
  {
    id: '3d-parallax',
    name: '3D Zoom',
    tagline: 'CapCut 3D depth parallax: blurred receding backdrop + floating foreground',
  },
  {
    id: '1v1-rivals',
    name: '1v1 Rivals',
    tagline: '01 vs 02 showdown pre-drop into split-wipe clash & fast highlights',
  },
];

export const VIRAL_INTRO_QUOTES: string[] = [
  'AURA = ∞',
  'WHO IS THE BEST?',
  'WAIT FOR IT.',
  'MAIN CHARACTER.',
  'TOO COLD.',
  'PURE AURA.',
];

export const MANGA_IMPACT_QUOTES: string[] = [
  'NO MERCY.',
  'AWAKENED.',
  'LIMIT BROKEN.',
  'BANKAI.',
  'UNTOUCHABLE.',
];

export const EDIT_PRESETS: EditStylePreset[] = [
  {
    id: 'sigma-drift',
    name: 'Sigma Drift',
    description: 'Aggressive zoom punch, chromatic split, velocity ramps, cold teal grade.',
    settings: {
      styleId: 'sigma-drift',
      colorGrade: 'obsidian-teal',
      intensity: 88,
      shake: 72,
      zoomPunch: 88,
      rgbSplit: 78,
      flash: 54,
      gradeStrength: 82,
      grain: 30,
      vhsWarp: 8,
      velocityRamps: true,
      beatCuts: true,
      letterbox: true,
      negativeFrame: true,
      mirrorCuts: false,
      slowedReverb: false,
    },
  },
  {
    id: 'brazilian-bounce',
    name: 'Baile Bounce',
    description: 'Stomping bass pump, strobe flashes, mirror flip cuts, warm crimson grade.',
    settings: {
      styleId: 'brazilian-bounce',
      colorGrade: 'crimson-heat',
      intensity: 92,
      shake: 68,
      zoomPunch: 95,
      rgbSplit: 50,
      flash: 76,
      gradeStrength: 78,
      grain: 18,
      vhsWarp: 0,
      velocityRamps: true,
      beatCuts: true,
      letterbox: false,
      negativeFrame: false,
      mirrorCuts: true,
      slowedReverb: false,
    },
  },
  {
    id: 'hardcore-phonk',
    name: 'Hardcore Phonk',
    description: 'Stark monochrome flash frames, violent shake, rapid cuts on every kick.',
    settings: {
      styleId: 'hardcore-phonk',
      colorGrade: 'ink-mono',
      intensity: 100,
      shake: 92,
      zoomPunch: 96,
      rgbSplit: 64,
      flash: 82,
      gradeStrength: 94,
      grain: 42,
      vhsWarp: 20,
      velocityRamps: true,
      beatCuts: true,
      letterbox: true,
      negativeFrame: true,
      mirrorCuts: true,
      slowedReverb: false,
    },
  },
  {
    id: 'vhs-tape',
    name: 'VHS Tape',
    description: 'Analog tracking warp, scanlines, chroma bleed, and faded camcorder texture.',
    settings: {
      styleId: 'vhs-tape',
      colorGrade: 'vhs-fade',
      intensity: 74,
      shake: 42,
      zoomPunch: 62,
      rgbSplit: 70,
      flash: 26,
      gradeStrength: 76,
      grain: 66,
      vhsWarp: 84,
      velocityRamps: false,
      beatCuts: true,
      letterbox: false,
      negativeFrame: false,
      mirrorCuts: false,
      slowedReverb: false,
    },
  },
  {
    id: 'slowed-reverb',
    name: 'Slowed + Reverb',
    description: '0.84x pitch-dropped audio with atmospheric reverb and smooth breathing zooms.',
    settings: {
      styleId: 'slowed-reverb',
      colorGrade: 'cyan-void',
      intensity: 68,
      shake: 26,
      zoomPunch: 58,
      rgbSplit: 36,
      flash: 18,
      gradeStrength: 84,
      grain: 28,
      vhsWarp: 12,
      velocityRamps: true,
      beatCuts: true,
      letterbox: true,
      negativeFrame: false,
      mirrorCuts: false,
      slowedReverb: true,
    },
  },
  {
    id: 'clean-cinema',
    name: 'Clean Cinema',
    description: 'Restrained filmic punch, rich amber shadows, and downbeat-only cuts.',
    settings: {
      styleId: 'clean-cinema',
      colorGrade: 'film-amber',
      intensity: 58,
      shake: 22,
      zoomPunch: 52,
      rgbSplit: 18,
      flash: 18,
      gradeStrength: 70,
      grain: 22,
      vhsWarp: 0,
      velocityRamps: true,
      beatCuts: true,
      letterbox: true,
      negativeFrame: false,
      mirrorCuts: false,
      slowedReverb: false,
    },
  },
];

export const DEFAULT_EDIT_SETTINGS: EditSettings = {
  styleId: 'sigma-drift',
  archetypeId: 'aura-edit',
  fusionEnabled: false,
  secondaryArchetypeId: 'auto',
  colorGrade: 'obsidian-teal',
  intensity: 88,
  shake: 28,
  zoomPunch: 42,
  rgbSplit: 32,
  flash: 52,
  gradeStrength: 86,
  grain: 20,
  vhsWarp: 0,
  velocityRamps: true,
  beatCuts: true,
  letterbox: true,
  negativeFrame: false,
  mirrorCuts: false,
  slowedReverb: false,
  syncLyrics: false,
  sfxEnabled: false,
  textBehindSubject: true,
  crispEnhance: true,
  particles: 44,
  impactText: '',
  showImpactText: false,
};

export function getPresetById(id: EditStyleId): EditStylePreset {
  return EDIT_PRESETS.find((p) => p.id === id) ?? EDIT_PRESETS[0];
}

export function getArchetypeById(id: EditArchetypeId): EditArchetypeMeta {
  return EDIT_ARCHETYPES.find((a) => a.id === id) ?? EDIT_ARCHETYPES[0];
}

/**
 * Structural tuning per trending Edit Type so each style matches real TikTok / AE / CapCut edits.
 */
export function getArchetypeTuning(id: EditArchetypeId): Partial<EditSettings> {
  switch (id) {
    case 'aura-edit':
      return {
        styleId: 'sigma-drift',
        colorGrade: 'obsidian-teal',
        intensity: 88,
        shake: 18,
        zoomPunch: 38,
        rgbSplit: 26,
        flash: 54,
        gradeStrength: 90,
        grain: 16,
        vhsWarp: 0,
        velocityRamps: true,
        beatCuts: true,
        letterbox: true,
        negativeFrame: false,
        mirrorCuts: false,
        crispEnhance: true,
        particles: 56,
      };
    case 'velocity-twixtor':
      return {
        styleId: 'clean-cinema',
        colorGrade: 'cyan-void',
        intensity: 86,
        shake: 14,
        zoomPunch: 56,
        rgbSplit: 34,
        flash: 40,
        gradeStrength: 78,
        grain: 8,
        vhsWarp: 0,
        velocityRamps: true,
        beatCuts: true,
        letterbox: false,
        negativeFrame: false,
        mirrorCuts: false,
        crispEnhance: true,
        particles: 16,
      };
    case 'freeze-frame':
      return {
        styleId: 'brazilian-bounce',
        colorGrade: 'crimson-heat',
        intensity: 96,
        shake: 52,
        zoomPunch: 68,
        rgbSplit: 44,
        flash: 74,
        gradeStrength: 86,
        grain: 18,
        vhsWarp: 0,
        velocityRamps: true,
        beatCuts: true,
        letterbox: false,
        negativeFrame: false,
        mirrorCuts: false,
        crispEnhance: true,
        particles: 12,
      };
    case 'jedag-jedug':
      return {
        styleId: 'brazilian-bounce',
        colorGrade: 'crimson-heat',
        intensity: 100,
        shake: 88,
        zoomPunch: 94,
        rgbSplit: 78,
        flash: 86,
        gradeStrength: 82,
        grain: 10,
        vhsWarp: 14,
        velocityRamps: true,
        beatCuts: true,
        letterbox: false,
        negativeFrame: false,
        mirrorCuts: true,
        crispEnhance: true,
        particles: 22,
      };
    case 'ae-flow':
      return {
        styleId: 'clean-cinema',
        colorGrade: 'film-amber',
        intensity: 76,
        shake: 10,
        zoomPunch: 30,
        rgbSplit: 18,
        flash: 26,
        gradeStrength: 88,
        grain: 26,
        vhsWarp: 0,
        velocityRamps: true,
        beatCuts: true,
        letterbox: true,
        negativeFrame: false,
        mirrorCuts: false,
        crispEnhance: true,
        particles: 62,
      };
    case 'impact-frame':
      return {
        styleId: 'hardcore-phonk',
        colorGrade: 'ink-mono',
        intensity: 100,
        shake: 76,
        zoomPunch: 58,
        rgbSplit: 22,
        flash: 94,
        gradeStrength: 100,
        grain: 48,
        vhsWarp: 0,
        velocityRamps: true,
        beatCuts: true,
        letterbox: true,
        negativeFrame: true,
        mirrorCuts: true,
        crispEnhance: true,
        particles: 0,
      };
    case '3d-parallax':
      return {
        styleId: 'slowed-reverb',
        colorGrade: 'obsidian-teal',
        intensity: 80,
        shake: 8,
        zoomPunch: 34,
        rgbSplit: 28,
        flash: 24,
        gradeStrength: 84,
        grain: 14,
        vhsWarp: 0,
        velocityRamps: true,
        beatCuts: true,
        letterbox: false,
        negativeFrame: false,
        mirrorCuts: false,
        crispEnhance: true,
        particles: 72,
      };
    case '1v1-rivals':
      return {
        styleId: 'sigma-drift',
        colorGrade: 'crimson-heat',
        intensity: 94,
        shake: 56,
        zoomPunch: 50,
        rgbSplit: 60,
        flash: 64,
        gradeStrength: 86,
        grain: 12,
        vhsWarp: 0,
        velocityRamps: true,
        beatCuts: true,
        letterbox: true,
        negativeFrame: false,
        mirrorCuts: false,
        crispEnhance: true,
        particles: 28,
      };
  }
}

export const HYBRID_PAIRINGS: Record<EditArchetypeId, EditArchetypeId[]> = {
  'aura-edit': ['freeze-frame', 'velocity-twixtor', 'impact-frame', '3d-parallax'],
  'velocity-twixtor': ['impact-frame', 'jedag-jedug', 'aura-edit', 'ae-flow'],
  'freeze-frame': ['jedag-jedug', 'impact-frame', 'velocity-twixtor', 'aura-edit'],
  'jedag-jedug': ['freeze-frame', 'impact-frame', 'velocity-twixtor', '3d-parallax'],
  'ae-flow': ['3d-parallax', 'velocity-twixtor', 'aura-edit', 'freeze-frame'],
  'impact-frame': ['freeze-frame', 'jedag-jedug', 'velocity-twixtor', 'aura-edit'],
  '3d-parallax': ['ae-flow', 'aura-edit', 'freeze-frame', 'velocity-twixtor'],
  '1v1-rivals': ['impact-frame', 'jedag-jedug', 'freeze-frame', 'velocity-twixtor'],
};

export function resolveSecondaryArchetype(
  primary: EditArchetypeId,
  secondaryPref: EditArchetypeId | 'auto',
  seed: number
): EditArchetypeId {
  if (secondaryPref !== 'auto' && secondaryPref !== primary) {
    return secondaryPref;
  }
  const pool = HYBRID_PAIRINGS[primary] ?? EDIT_ARCHETYPES.map((a) => a.id).filter((id) => id !== primary);
  return pool[Math.abs(seed) % pool.length] ?? primary;
}

/**
 * Instant (< 5ms) Content + Song Director:
 * - "Generate Edit" builds a fresh remix in the currently selected Edit Type (and mixes styles if Fusion is on).
 * - "Surprise Me!" rolls a truly random Edit Type + hybrid style pairing + color grade + pacing!
 */
export function generateInstantDirectedPlan(
  clips: MediaClip[],
  track: { title: string; subtitle: string; bpm: number; isCustom: boolean; beatMap: BeatMap },
  slowedReverb: boolean,
  currentArchetype: EditArchetypeId,
  variationIndex: number,
  semanticSummary?: string,
  surpriseMe = false,
  fusionEnabled = true,
  secondaryPref: EditArchetypeId | 'auto' = 'auto',
  locks?: Partial<Record<'archetype' | 'fusion' | 'stylePreset' | 'colorGrade' | 'effects' | 'toggles', boolean>>,
  currentStyleId: EditStyleId = 'sigma-drift',
  currentColorGrade: ColorGradeId = 'obsidian-teal'
): {
  archetypeId: EditArchetypeId;
  secondaryArchetypeId: EditArchetypeId | 'auto';
  resolvedSecondary: EditArchetypeId;
  fusionEnabled: boolean;
  styleId: EditStyleId;
  colorGrade: ColorGradeId;
  tuning: Partial<EditSettings>;
  contentSummary: string;
  directorNotes: string;
} {
  const profiles = clips.map((c) => c.visualProfile).filter(Boolean);
  const avgBright = profiles.length
    ? profiles.reduce((s, p) => s + p!.brightness, 0) / profiles.length
    : 0.45;
  const avgWarmth = profiles.length
    ? profiles.reduce((s, p) => s + p!.warmth, 0) / profiles.length
    : 0;
  const avgContrast = profiles.length
    ? profiles.reduce((s, p) => s + p!.contrast, 0) / profiles.length
    : 0.55;
  const avgMotion = profiles.length
    ? profiles.reduce((s, p) => s + p!.motionLevel, 0) / profiles.length
    : 0.4;

  const isAllPhotos = clips.length > 0 && clips.every((c) => c.type === 'image');
  const isDark = avgBright < 0.36;
  const isWarm = avgWarmth > 0.12;
  const isCool = avgWarmth < -0.08;

  // Respect locks strictly!
  let archetypeId: EditArchetypeId = currentArchetype;
  if (surpriseMe && !locks?.archetype) {
    const allIds = EDIT_ARCHETYPES.map((a) => a.id).filter((id) => id !== currentArchetype);
    archetypeId = allIds[Math.floor(Math.random() * allIds.length)];
  }

  let nextFusionEnabled = fusionEnabled;
  let nextSecondaryPref: EditArchetypeId | 'auto' = secondaryPref;
  if (surpriseMe && !locks?.fusion) {
    nextFusionEnabled = Math.random() < 0.6;
    if (nextFusionEnabled) {
      const others = EDIT_ARCHETYPES.map((a) => a.id).filter((id) => id !== archetypeId);
      nextSecondaryPref = others[Math.floor(Math.random() * others.length)];
    } else {
      nextSecondaryPref = 'auto';
    }
  }

  const resolvedSecondary = resolveSecondaryArchetype(
    archetypeId,
    nextSecondaryPref,
    variationIndex + (surpriseMe ? Math.floor(Math.random() * 11) : 0)
  );

  // Randomize Color & Look Preset on Surprise Me (unless locked!)
  let nextStyleId: EditStyleId = currentStyleId;
  let chosenPreset: EditStylePreset | undefined;
  if (surpriseMe && !locks?.stylePreset) {
    const presetPool = EDIT_PRESETS.filter((p) => p.id !== currentStyleId);
    chosenPreset = presetPool[Math.floor(Math.random() * presetPool.length)] ?? EDIT_PRESETS[0];
    nextStyleId = chosenPreset.id;
  }

  const baseTuning = getArchetypeTuning(archetypeId);
  const secTuning = nextFusionEnabled ? getArchetypeTuning(resolvedSecondary) : baseTuning;

  const allGrades: ColorGradeId[] = ['obsidian-teal', 'crimson-heat', 'ink-mono', 'vhs-fade', 'cyan-void', 'film-amber'];
  let colorGrade: ColorGradeId = currentColorGrade;
  if (locks?.colorGrade) {
    colorGrade = currentColorGrade;
  } else if (surpriseMe) {
    if (chosenPreset?.settings.colorGrade && Math.random() < 0.65) {
      colorGrade = chosenPreset.settings.colorGrade;
    } else {
      const gradePool = allGrades.filter((g) => g !== currentColorGrade);
      colorGrade = gradePool[Math.floor(Math.random() * gradePool.length)];
    }
  } else {
    const gradePool: ColorGradeId[] = [];
    if (archetypeId === 'impact-frame') gradePool.push('ink-mono', 'obsidian-teal');
    else if (archetypeId === 'ae-flow') gradePool.push('film-amber', 'obsidian-teal', 'cyan-void');
    else if (archetypeId === 'aura-edit') gradePool.push('obsidian-teal', 'cyan-void', 'ink-mono');
    else if (isDark && isCool) gradePool.push('obsidian-teal', 'cyan-void', 'ink-mono');
    else if (isDark && isWarm) gradePool.push('crimson-heat', 'film-amber', 'obsidian-teal');
    else gradePool.push('obsidian-teal', 'crimson-heat', 'cyan-void', 'film-amber');
    colorGrade = gradePool[variationIndex % gradePool.length];
  }

  const effectiveBpm = Math.round(track.bpm * (slowedReverb ? 0.84 : 1));
  const blendedShake = nextFusionEnabled
    ? Math.round(((baseTuning.shake ?? 40) * 0.68 + (secTuning.shake ?? 40) * 0.32))
    : (baseTuning.shake ?? 40);
  const blendedRgb = nextFusionEnabled
    ? Math.round(((baseTuning.rgbSplit ?? 45) * 0.65 + (secTuning.rgbSplit ?? 45) * 0.35))
    : (baseTuning.rgbSplit ?? 45);

  // Merge preset look values (if not locked) + archetype tuning without touching sfxEnabled or syncLyrics
  const tuning: Partial<EditSettings> = {};
  if (!locks?.effects) {
    Object.assign(tuning, {
      intensity: baseTuning.intensity,
      zoomPunch: chosenPreset?.settings.zoomPunch ?? baseTuning.zoomPunch,
      shake: slowedReverb ? Math.min(20, blendedShake) : (chosenPreset?.settings.shake ?? blendedShake),
      rgbSplit: chosenPreset?.settings.rgbSplit ?? blendedRgb,
      flash: chosenPreset?.settings.flash ?? baseTuning.flash,
      gradeStrength: avgContrast > 0.68 ? Math.min(84, baseTuning.gradeStrength ?? 78) : (chosenPreset?.settings.gradeStrength ?? baseTuning.gradeStrength),
      grain: chosenPreset?.settings.grain ?? baseTuning.grain,
      vhsWarp: chosenPreset?.settings.vhsWarp ?? baseTuning.vhsWarp,
      particles: baseTuning.particles,
    });
  }
  if (!locks?.toggles) {
    Object.assign(tuning, {
      letterbox: chosenPreset?.settings.letterbox ?? baseTuning.letterbox,
      negativeFrame: Boolean(chosenPreset?.settings.negativeFrame ?? baseTuning.negativeFrame),
      mirrorCuts: Boolean(chosenPreset?.settings.mirrorCuts ?? baseTuning.mirrorCuts),
      velocityRamps: Boolean(baseTuning.velocityRamps ?? true),
      beatCuts: Boolean(baseTuning.beatCuts ?? true),
      crispEnhance: Boolean(baseTuning.crispEnhance ?? true),
    });
  }

  const lightingDesc = isDark ? 'low-light' : avgBright > 0.62 ? 'bright daylight' : 'balanced exposure';
  const toneDesc = isWarm ? 'warm tones' : isCool ? 'cool tones' : 'neutral palette';
  const mediaDesc = isAllPhotos
    ? `${clips.length} photo${clips.length > 1 ? 's' : ''}`
    : `${clips.length} clip${clips.length > 1 ? 's' : ''} (${avgMotion > 0.45 ? 'high motion' : 'steady framing'})`;

  const contentSummary = semanticSummary
    ? semanticSummary
    : `${mediaDesc} · ${lightingDesc}, ${toneDesc}`;

  const archMeta = getArchetypeById(archetypeId);
  const secMeta = getArchetypeById(resolvedSecondary);
  const styleLabel = nextFusionEnabled && resolvedSecondary !== archetypeId
    ? `${archMeta.name} × ${secMeta.name}`
    : archMeta.name;
  const presetLabel = getPresetById(nextStyleId).name;
  const directorNotes = `${surpriseMe ? 'Surprise ' : ''}${styleLabel} · ${presetLabel} · ${effectiveBpm} BPM`;

  return {
    archetypeId,
    secondaryArchetypeId: nextSecondaryPref,
    resolvedSecondary,
    fusionEnabled: nextFusionEnabled,
    styleId: nextStyleId,
    colorGrade,
    tuning,
    contentSummary,
    directorNotes,
  };
}

// Fast seeded PRNG
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickDifferent<T>(pool: T[], avoid: T | undefined, rand: () => number): T {
  if (pool.length === 1) return pool[0];
  const filtered = pool.filter((x) => x !== avoid);
  return filtered[Math.floor(rand() * filtered.length)] ?? pool[0];
}

interface ArchetypePalette {
  shots: ShotType[];
  transitions: TransitionType[];
  moves: CameraMove[];
  accents: FxAccent[];
  minCutGap: number;
  stutterChance: number;
  nonZoomBias: boolean;
}

const ARCHETYPE_PALETTES: Record<EditArchetypeId, ArchetypePalette> = {
  'aura-edit': {
    shots: ['wide', 'closeup-center', 'wide', 'closeup-left'],
    transitions: ['flash-white', 'shutter-blink', 'cross-dissolve', 'zoom-in'],
    moves: ['slow-drift', 'push-in', 'slam-hold'],
    accents: ['aura-halo', 'aura-halo', 'echo-ghost'],
    minCutGap: 0.48,
    stutterChance: 0.0,
    nonZoomBias: false,
  },
  'velocity-twixtor': {
    shots: ['wide', 'closeup-center', 'closeup-right', 'closeup-left'],
    transitions: ['cross-zoom', 'whip-left', 'whip-right', 'whip-up'],
    moves: ['pull-out', 'pan-left', 'pan-right', 'slam-hold'],
    accents: ['echo-ghost', 'none', 'chromatic-burst'],
    minCutGap: 0.44,
    stutterChance: 0.05,
    nonZoomBias: false,
  },
  'freeze-frame': {
    shots: ['freeze-pop', 'freeze-pop', 'closeup-center', 'freeze-pop', 'wide'],
    transitions: ['flash-white', 'shutter-blink', 'impact-invert', 'zoom-in'],
    moves: ['slam-hold', 'steady', 'push-in'],
    accents: ['subject-freeze', 'subject-freeze', 'neon-rim'],
    minCutGap: 0.42,
    stutterChance: 0.08,
    nonZoomBias: false,
  },
  'jedag-jedug': {
    shots: ['dutch-left', 'dutch-right', 'kaleido', 'wide', 'closeup-center'],
    transitions: ['spin-snap', 'perspective-flip', 'cross-zoom', 'glitch-slice', 'zoom-out'],
    moves: ['bounce', 'tilt-swing', 'step-pan'],
    accents: ['chromatic-burst', 'neon-rim', 'speed-lines'],
    minCutGap: 0.24,
    stutterChance: 0.34,
    nonZoomBias: false,
  },
  'ae-flow': {
    shots: ['wide', 'film-strip', 'closeup-left', 'closeup-right', 'triptych'],
    transitions: ['film-burn', 'whip-left', 'whip-right', 'slide-reveal', 'cross-dissolve'],
    moves: ['orbit-sway', 'slow-drift', 'pan-left', 'pan-right'],
    accents: ['film-burn', 'warm-flare', 'film-burn'],
    minCutGap: 0.52,
    stutterChance: 0.0,
    nonZoomBias: true,
  },
  'impact-frame': {
    shots: ['closeup-center', 'dutch-left', 'dutch-right', 'wide', 'macro'],
    transitions: ['impact-invert', 'diagonal-slice', 'shutter-blink', 'hard-cut'],
    moves: ['slam-hold', 'steady', 'tilt-swing'],
    accents: ['bw-punch', 'speed-lines', 'halftone', 'bw-punch'],
    minCutGap: 0.26,
    stutterChance: 0.42,
    nonZoomBias: false,
  },
  '3d-parallax': {
    shots: ['parallax-3d', 'parallax-3d', 'pip-inset', 'parallax-3d'],
    transitions: ['perspective-flip', 'slide-reveal', 'cross-zoom', 'diagonal-slice'],
    moves: ['orbit-sway', 'slow-drift', 'pull-out'],
    accents: ['aura-halo', 'none', 'warm-flare'],
    minCutGap: 0.5,
    stutterChance: 0.0,
    nonZoomBias: true,
  },
  '1v1-rivals': {
    shots: ['split-dual', 'wide', 'split-dual', 'closeup-center', 'dutch-left', 'dutch-right'],
    transitions: ['wipe-split', 'diagonal-slice', 'whip-left', 'whip-right', 'hard-cut'],
    moves: ['step-pan', 'slam-hold', 'pan-left', 'pan-right'],
    accents: ['speed-lines', 'chromatic-burst', 'none'],
    minCutGap: 0.34,
    stutterChance: 0.14,
    nonZoomBias: true,
  },
};

/**
 * Directs a complete, non-repetitive Funk/Phonk edit timeline synchronized
 * to the exact beat map, drop moment, snare rolls, and analyzed clip hotspots.
 * Supports Hybrid Multi-Type Fusion so edits evolve smoothly across phrases!
 */
export function buildEditPlan(
  beatMap: BeatMap,
  clips: MediaClip[],
  settings: EditSettings,
  seed: number,
  directedPlan?: DirectedEditPlan | null
): CutSegment[] {
  const rand = mulberry32(seed);
  const clipPoolSize = Math.max(1, clips.length);
  const primaryId = settings.archetypeId;
  const secondaryId = settings.fusionEnabled
    ? resolveSecondaryArchetype(primaryId, settings.secondaryArchetypeId, seed)
    : primaryId;
  const hasHybrid = settings.fusionEnabled && secondaryId !== primaryId;

  const primaryPalette = ARCHETYPE_PALETTES[primaryId] ?? ARCHETYPE_PALETTES['aura-edit'];
  const secondaryPalette = ARCHETYPE_PALETTES[secondaryId] ?? primaryPalette;
  const editStart = beatMap.editStart ?? Math.max(0, beatMap.dropTime - 2.4);
  const editEnd = beatMap.editEnd ?? Math.min(beatMap.duration, beatMap.dropTime + 11.5);
  const dropTime = beatMap.dropTime;
  const switchStart = dropTime + (editEnd - dropTime) * 0.52;

  // Pick a distinct viral cut-rhythm blueprint per seed so every edit has a different cadence!
  const rhythmBlueprints = [
    'velocity-breathe', // dramatic slow-mo holds followed by triple burst cuts
    'downbeat-slams',   // heavy wide-spaced impacts on primary kicks only
    'staccato-snare',   // aggressive rapid cuts on every snare & kick
    'stutter-combo',    // rhythmic micro-stutters leading into bass switches
    'switch-ups',       // calm opening drop followed by double-speed second half
  ] as const;
  const blueprint = rhythmBlueprints[Math.floor(rand() * rhythmBlueprints.length)];

  // Step 1: Collect choreographed cut boundaries inside [editStart, editEnd]
  const boundaries: { time: number; kind: CutSegment['punchKind'] }[] = [
    { time: editStart, kind: 'build' },
  ];

  const pushCut = (t: number, kind: CutSegment['punchKind'], minGap: number) => {
    if (t <= editStart + 0.16 || t >= editEnd - 0.14) return;
    const prev = boundaries[boundaries.length - 1];
    if (t - prev.time < minGap) {
      if (kind === 'drop' || kind === 'fakeout') prev.kind = kind;
      return;
    }
    boundaries.push({ time: Number(t.toFixed(3)), kind });
  };

  // Phase 1: Pre-drop phrasing synced to beats (adapts to short 0.9s vs long 4.5s pre-drops)
  const preDropSpan = dropTime - editStart;
  const preGap =
    blueprint === 'downbeat-slams'
      ? Math.max(0.55, preDropSpan * 0.36)
      : preDropSpan > 2.8
        ? 0.48
        : 0.28;
  for (let i = 0; i < beatMap.beatTimes.length; i++) {
    const bt = beatMap.beatTimes[i];
    if (bt > editStart + 0.2 && bt < dropTime - 0.58) {
      pushCut(bt, 'build', preGap);
    }
  }

  // Keep the final quote hook brisk (~0.85s - 1.2s) even on long 4s pre-drops
  if (
    (settings.archetypeId === 'aura-edit' || settings.archetypeId === 'velocity-twixtor') &&
    preDropSpan > 1.7
  ) {
    pushCut(dropTime - 1.1, 'build', 0.22);
    pushCut(dropTime - 0.8, 'build', 0.22);
  }

  // Phase 2: Signature pre-drop pause / Freeze / VS slam right before bass hits
  if (preDropSpan > 0.8) {
    pushCut(dropTime - (blueprint === 'staccato-snare' ? 0.36 : 0.5), 'fakeout', 0.22);
  }

  // Phase 3: THE DROP
  pushCut(dropTime, 'drop', 0.16);

  // Compute post-drop reference energy/bass so we can detect calm breakdowns / vocal pauses / beat cutouts
  const dropSamples: { energy: number; bass: number }[] = [];
  for (let t = dropTime; t < editEnd; t += 0.1) {
    dropSamples.push(sampleBeatMapEnergy(beatMap, t));
  }
  const sortedE = dropSamples.map((s) => s.energy).sort((a, b) => a - b);
  const sortedB = dropSamples.map((s) => s.bass).sort((a, b) => a - b);
  const refEnergy = sortedE.length ? sortedE[Math.floor(sortedE.length * 0.72)] : 0.7;
  const refBass = sortedB.length ? sortedB[Math.floor(sortedB.length * 0.72)] : 0.7;

  const hasKickNearby = (t: number, radius = 0.45): boolean =>
    beatMap.kickTimes.some((k) => Math.abs(k - t) <= radius);

  const isCalmMoment = (t: number): boolean => {
    if (t <= dropTime + 0.55 || t >= editEnd - 0.3) return false;
    const s = sampleBeatMapEnergy(beatMap, t);
    const sNext = sampleBeatMapEnergy(beatMap, Math.min(editEnd, t + 0.2));
    const avgE = (s.energy + sNext.energy) * 0.5;
    const avgB = (s.bass + sNext.bass) * 0.5;
    const eRatio = avgE / Math.max(0.12, refEnergy);
    const bRatio = avgB / Math.max(0.12, refBass);
    const noKick = !hasKickNearby(t, 0.52);
    return (bRatio < 0.42 && eRatio < 0.76) || (noKick && bRatio < 0.56 && eRatio < 0.84);
  };

  if (settings.beatCuts) {
    const hits = [
      ...beatMap.kickTimes.map((t) => ({ t, isSnare: false })),
      ...beatMap.snareTimes.map((t) => ({ t, isSnare: true })),
    ].sort((a, b) => a.t - b.t);

    // Scan energy grid at 0.15s steps to catch calm breakdowns & exact re-drop hits even when kicks vanish!
    const calmWindows: { start: number; end: number }[] = [];
    let calmStart: number | null = null;
    for (let t = dropTime + 0.6; t < editEnd - 0.2; t += 0.15) {
      const calmNow = isCalmMoment(t);
      if (calmNow && calmStart === null) {
        calmStart = t;
      } else if (!calmNow && calmStart !== null) {
        if (t - calmStart >= 0.65) {
          calmWindows.push({ start: Number(calmStart.toFixed(2)), end: Number(t.toFixed(2)) });
        }
        calmStart = null;
      }
    }
    if (calmStart !== null && editEnd - calmStart >= 0.65) {
      calmWindows.push({ start: Number(calmStart.toFixed(2)), end: Number(editEnd.toFixed(2)) });
    }

    const inCalmWindow = (t: number) => calmWindows.find((cw) => t >= cw.start - 0.08 && t < cw.end - 0.12);

    // Push explicit calm slowdown & explosive re-drop boundaries
    for (const cw of calmWindows) {
      pushCut(cw.start, 'calm', 0.28);
      if (cw.end < editEnd - 0.35) {
        // Snap re-drop to nearest kick right after the calm breakdown ends
        const nextKick = beatMap.kickTimes.find((k) => k >= cw.end - 0.12 && k <= cw.end + 0.55);
        pushCut(nextKick ?? cw.end, 'redrop', 0.35);
      }
    }

    const baseGap = hasHybrid
      ? primaryPalette.minCutGap * 0.55 + secondaryPalette.minCutGap * 0.45
      : primaryPalette.minCutGap;
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (h.t <= dropTime + 0.16 || h.t >= editEnd - 0.14) continue;
      if (inCalmWindow(h.t)) continue; // Let calm/laughing breakdowns linger in slow-mo without spamming beat cuts!
      const isSwitch = h.t >= switchStart;

      // Apply the chosen viral rhythm blueprint
      if (primaryId === 'ae-flow' && !hasHybrid && i % 2 !== 0 && !isSwitch) continue;
      if (blueprint === 'downbeat-slams' && (h.isSnare || i % 2 === 1)) continue;
      if (blueprint === 'velocity-breathe' && i % 4 === 1 && !isSwitch) continue;
      if (blueprint === 'switch-ups' && !isSwitch && h.isSnare) continue;

      const gap =
        blueprint === 'downbeat-slams'
          ? baseGap * 1.65
          : blueprint === 'staccato-snare'
            ? baseGap * 0.78
            : blueprint === 'switch-ups' && isSwitch
              ? baseGap * 0.72
              : isSwitch
                ? baseGap * 0.86
                : baseGap;
      pushCut(h.t, isSwitch ? 'switch' : h.isSnare ? 'snare' : 'kick', gap);
    }
  } else {
    for (let i = 0; i < beatMap.beatTimes.length; i += 2) {
      const bt = beatMap.beatTimes[i];
      if (bt > dropTime + 0.25 && bt < editEnd - 0.14) {
        pushCut(bt, isCalmMoment(bt) ? 'calm' : 'kick', 0.52);
      }
    }
  }

  boundaries.push({ time: editEnd, kind: 'none' });
  boundaries.sort((a, b) => a.time - b.time);

  // Prepare brisk pre-drop intro quotes (only across final ~1.25s pre-drop so text never drags)
  const customHook = settings.impactText.trim();
  const chosenQuote =
    customHook || VIRAL_INTRO_QUOTES[Math.floor(rand() * VIRAL_INTRO_QUOTES.length)];
  const quoteWords = chosenQuote.toUpperCase().split(/\s+/).filter(Boolean);
  const hookWindowStart = Math.max(editStart, dropTime - 1.35);
  const hookSegIndices: number[] = [];
  for (let b = 0; b < boundaries.length - 1; b++) {
    if (boundaries[b].time < dropTime - 0.05 && boundaries[b + 1].time > hookWindowStart) {
      hookSegIndices.push(b);
    }
  }
  const hookCount = Math.max(1, hookSegIndices.length);
  const quoteChunks = new Map<number, string>();
  for (let c = 0; c < hookCount; c++) {
    const segIdx = hookSegIndices[c];
    const sIdx = Math.floor((c / hookCount) * quoteWords.length);
    const eIdx = Math.max(sIdx + 1, Math.floor(((c + 1) / hookCount) * quoteWords.length));
    quoteChunks.set(segIdx, quoteWords.slice(sIdx, eIdx).join(' '));
  }
  const mangaQuote =
    customHook || MANGA_IMPACT_QUOTES[Math.floor(rand() * MANGA_IMPACT_QUOTES.length)];
  const lyricPool =
    customHook
      ? quoteWords
      : ['WAIT', 'FOR', 'THIS', 'PURE', 'FOCUS', 'NOW'];

  // Step 2: Assign shots, transitions, and intro overlays
  const segments: CutSegment[] = [];
  let prevShot: ShotType | undefined;
  let prevTrans: TransitionType | undefined;
  let prevMove: CameraMove | undefined;
  let prevAccent: FxAccent | undefined;
  let prevClip = -1;
  const directedShots = directedPlan?.shots ?? [];

  let postDropCount = 0;
  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i].time;
    const end = boundaries[i + 1].time;
    const kind = boundaries[i].kind;
    const isIntro = kind === 'none' || kind === 'build';
    const isFakeout = kind === 'fakeout';
    const isCalm = kind === 'calm';
    const isRedrop = kind === 'redrop';
    const isDrop = kind === 'drop' || isRedrop;
    const isSwitch = kind === 'switch';
    if (!isIntro && !isFakeout && !isCalm) postDropCount++;

    const midSample = sampleBeatMapEnergy(beatMap, (start + end) * 0.5);
    const energyLevel = Number(
      Math.max(0.08, Math.min(1, midSample.energy / Math.max(0.15, refEnergy))).toFixed(2)
    );

    // Choreographed musical-phrase hybrid mixing:
    // - Pre-drop intro stays anchored in primary style
    // - Post-drop alternates cleanly every 3-beat phrase, then escalates in the Switch-Up climax
    const isSecondaryPhrase =
      hasHybrid &&
      !isIntro &&
      !isCalm &&
      kind !== 'drop' &&
      (isFakeout
        ? secondaryId === 'freeze-frame' || secondaryId === 'impact-frame'
        : isSwitch || isRedrop
          ? postDropCount % 3 !== 0 // Switch-up & re-drop spotlight secondary archetype
          : Math.floor(postDropCount / 3) % 2 === 1);

    const segArch: EditArchetypeId = isSecondaryPhrase ? secondaryId : primaryId;
    const segPalette = isSecondaryPhrase ? secondaryPalette : primaryPalette;

    const dirShot = directedShots.length > 0 ? directedShots[i % directedShots.length] : null;

    let clipIndex = 0;
    if (clipPoolSize > 1) {
      if (segArch === '1v1-rivals') {
        clipIndex = i % 2;
      } else if (dirShot && dirShot.clipIndex >= 0 && dirShot.clipIndex < clipPoolSize && dirShot.clipIndex !== prevClip) {
        clipIndex = dirShot.clipIndex;
      } else {
        const candidates = Array.from({ length: clipPoolSize }, (_, k) => k).filter((k) => k !== prevClip);
        clipIndex = candidates[Math.floor(rand() * candidates.length)];
      }
    }
    const altClipIndex =
      clipPoolSize > 1
        ? (clipIndex + 1 + Math.floor(rand() * (clipPoolSize - 1))) % clipPoolSize
        : clipIndex;
    prevClip = clipIndex;

    const activeClip = clips[clipIndex];
    const sBox = activeClip?.subjectBox ?? { cx: 0.5, cy: 0.44, w: 0.55, h: 0.6 };
    const safeOffsetX = (rand() - 0.5) * 0.04;
    const safeOffsetY = (rand() - 0.5) * 0.03;
    const cropX = dirShot
      ? Math.max(0.18, Math.min(0.82, dirShot.focusX))
      : Math.max(0.2, Math.min(0.8, sBox.cx + safeOffsetX));
    const cropY = dirShot
      ? Math.max(0.18, Math.min(0.82, dirShot.focusY))
      : Math.max(0.2, Math.min(0.78, sBox.cy + safeOffsetY));

    const hotspotPool = activeClip?.hotspotOffsets?.length
      ? activeClip.hotspotOffsets
      : [0.05, 0.22, 0.38, 0.55, 0.72, 0.8];
    // Lock the main DROP / RE-DROP directly to the detected action peak of the clip!
    const sourceOffset = dirShot
      ? Math.max(0, Math.min(0.88, dirShot.sourceOffset))
      : isDrop && typeof activeClip?.peakActionOffset === 'number'
        ? activeClip.peakActionOffset
        : (isFakeout || isCalm) && typeof activeClip?.peakActionOffset === 'number'
          ? Math.max(0.02, activeClip.peakActionOffset - 0.08)
          : hotspotPool[(i + Math.floor(rand() * hotspotPool.length)) % hotspotPool.length];

    // Shot type selection — respects song energy (calm breakdowns hold smooth cinematic framing!)
    let shotType: ShotType;
    if (isCalm) {
      shotType = pickDifferent(['wide', 'closeup-center', 'film-strip'], prevShot, rand);
    } else if (segArch === 'freeze-frame') {
      shotType =
        isFakeout || isDrop || (isSwitch && postDropCount % 2 === 0) || isSecondaryPhrase
          ? 'freeze-pop'
          : pickDifferent(['wide', 'closeup-center', 'dutch-right'], prevShot, rand);
    } else if (segArch === '3d-parallax') {
      shotType = isIntro || isSecondaryPhrase ? 'parallax-3d' : pickDifferent(['parallax-3d', 'pip-inset', 'film-strip'], prevShot, rand);
    } else if (segArch === '1v1-rivals') {
      shotType = isFakeout ? 'split-dual' : isIntro ? 'wide' : pickDifferent(['wide', 'dutch-left', 'dutch-right', 'split-dual', 'closeup-center'], prevShot, rand);
    } else if (segArch === 'aura-edit' || segArch === 'velocity-twixtor') {
      shotType = isIntro || isFakeout
        ? 'wide'
        : pickDifferent(segPalette.shots, prevShot, rand);
    } else if (segArch === 'ae-flow') {
      shotType = isIntro ? 'wide' : pickDifferent(segPalette.shots, prevShot, rand);
    } else {
      shotType = pickDifferent(segPalette.shots, prevShot, rand);
    }
    prevShot = shotType;

    // Transition selection (silky dissolve into calm breakdowns, explosive flash/zoom on re-drops!)
    let transition: TransitionType;
    let transitionDuration = 0.2;
    if (i === 0) {
      transition = segPalette.transitions.includes('cross-dissolve') ? 'cross-dissolve' : 'shutter-blink';
      transitionDuration = 0.24;
    } else if (isCalm) {
      transition = i % 2 === 0 ? 'cross-dissolve' : 'film-burn';
      transitionDuration = 0.36;
    } else if (isFakeout) {
      transition = segArch === '1v1-rivals' ? 'wipe-split' : segArch === 'impact-frame' ? 'diagonal-slice' : 'shutter-blink';
      transitionDuration = 0.2;
    } else if (isDrop) {
      transition =
        segArch === 'impact-frame'
          ? 'impact-invert'
          : isRedrop
            ? 'cross-zoom'
            : segArch === 'ae-flow'
              ? 'cross-zoom'
              : segArch === 'jedag-jedug'
                ? 'zoom-out'
                : segArch === '3d-parallax'
                  ? 'diagonal-slice'
                  : hasHybrid && secondaryId === 'impact-frame'
                    ? 'impact-invert'
                    : 'flash-white';
      transitionDuration = 0.26;
    } else {
      transition = pickDifferent(segPalette.transitions, prevTrans, rand);
      transitionDuration =
        transition === 'cross-dissolve' || transition === 'film-burn'
          ? 0.3
          : transition === 'cross-zoom' || transition === 'diagonal-slice'
            ? 0.24
            : 0.2;
    }
    prevTrans = transition;

    // Camera move
    const cameraMove: CameraMove = isCalm
      ? (i % 2 === 0 ? 'slow-drift' : 'push-in')
      : shotType === 'freeze-pop'
        ? 'push-in'
        : isFakeout
          ? 'steady'
          : pickDifferent(segPalette.moves, prevMove, rand);
    prevMove = cameraMove;

    // FX accent
    let fxAccent: FxAccent = 'none';
    if (isCalm) {
      fxAccent = i % 2 === 0 ? 'aura-halo' : 'film-burn';
    } else if (shotType === 'freeze-pop') {
      fxAccent = 'subject-freeze';
    } else if (segArch === 'aura-edit') {
      fxAccent = isDrop ? 'aura-halo' : pickDifferent(segPalette.accents, prevAccent, rand);
    } else if (segPalette.accents.length > 0 && segPalette.accents[0] !== 'none') {
      fxAccent = isDrop
        ? segPalette.accents[0]
        : pickDifferent(segPalette.accents, prevAccent, rand);
    }
    prevAccent = fxAccent;

    // Velocity curve & speed — dramatically slows down during calm breakdowns & snaps hard on drops/re-drops!
    let velocityCurve: VelocityCurve = 'smooth-ramp';
    let speed = 1.0;
    if (isCalm) {
      velocityCurve = 'slow-mo';
      speed = 0.44;
    } else if (settings.velocityRamps) {
      if (shotType === 'freeze-pop' || isFakeout) {
        velocityCurve = 'freeze-hit';
        speed = 0.2;
      } else if (isIntro) {
        velocityCurve = 'slow-mo';
        speed = segArch === 'ae-flow' ? 0.54 : 0.68;
      } else if (isDrop) {
        velocityCurve = 'snap-out';
        speed = segArch === 'velocity-twixtor' || isRedrop ? 1.82 : 1.58;
      } else if (segArch === 'velocity-twixtor') {
        velocityCurve = i % 2 === 0 ? 'slow-mo' : 'fast-burst';
        speed = i % 2 === 0 ? 0.48 : 1.65;
      } else if (blueprint === 'velocity-breathe' && i % 3 === 0) {
        velocityCurve = 'slow-mo';
        speed = 0.6;
      } else if (kind === 'snare' || isSwitch) {
        velocityCurve = rand() > 0.45 ? 'snap-out' : 'fast-burst';
        speed = 1.15 + rand() * 0.4;
      }
    }

    const effectiveStutterChance =
      blueprint === 'stutter-combo'
        ? Math.max(0.38, segPalette.stutterChance * 2.2)
        : segPalette.stutterChance;
    const stutterCount =
      !isIntro && !isFakeout && !isCalm && shotType !== 'freeze-pop' && (kind === 'snare' || isSwitch) && rand() < effectiveStutterChance
        ? 2
        : 1;

    const mirror =
      settings.mirrorCuts && !isIntro && !isCalm && shotType !== 'freeze-pop' && i % 2 === 1;

    const safeMaxZoom = Math.max(1.04, Math.min(1.26, 0.86 / Math.max(sBox.w, sBox.h)));
    const zoomBase =
      segArch === 'ae-flow' || isCalm
        ? 1.02
        : shotType === 'closeup-center' || shotType === 'closeup-left' || shotType === 'closeup-right'
          ? Math.min(safeMaxZoom, 1.14)
          : 1.02;

    // Choreographed pre-drop intro & beat text overlays per Edit Type.
    // STRICT RULE: Lyric text / subtitles / intro hooks NEVER appear during or after the drop!
    const isPreDropSeg = start < dropTime - 0.05;
    const songLyrics = beatMap.lyrics ?? [];
    const hasLyricsInSeg =
      isPreDropSeg &&
      settings.syncLyrics &&
      songLyrics.some((l) => l.end >= start && l.start <= end);
    const hasAnyPreDropLyrics = settings.syncLyrics && songLyrics.some((l) => l.start < dropTime - 0.05);

    let overlayText: string | undefined;
    let overlayStyle: CutSegment['overlayStyle'];
    if (isPreDropSeg) {
      if (segArch === 'aura-edit') {
        const chunk = quoteChunks.get(i);
        if (chunk && !hasLyricsInSeg) {
          overlayText = chunk;
          overlayStyle = 'quote-stack';
        }
      } else if (segArch === '1v1-rivals') {
        if (isFakeout) {
          overlayText = 'VS';
          overlayStyle = 'vs-badge';
        } else if (isIntro && !hasLyricsInSeg) {
          overlayText = i === 0 ? '01' : '02';
          overlayStyle = 'vs-badge';
        }
      } else if (segArch === 'impact-frame') {
        if ((isFakeout || (isIntro && start >= hookWindowStart)) && !hasLyricsInSeg) {
          overlayText = mangaQuote.toUpperCase();
          overlayStyle = 'manga-card';
        }
      } else if (segArch === 'velocity-twixtor' || segArch === 'jedag-jedug') {
        if (!hasAnyPreDropLyrics && (start >= hookWindowStart || isFakeout)) {
          overlayText = lyricPool[i % lyricPool.length].toUpperCase();
          overlayStyle = 'word-pop';
        }
      }
    }

    segments.push({
      index: i,
      start,
      end,
      clipIndex,
      altClipIndex,
      sourceOffset,
      speed,
      mirror,
      zoomBase,
      punchKind: kind,
      energyLevel,
      shotType,
      transition,
      transitionDuration,
      cameraMove,
      velocityCurve,
      fxAccent,
      cropX,
      cropY,
      stutterCount,
      archetypeId: segArch,
      overlayText,
      overlayStyle,
    });
  }

  return segments;
}
