import { analyzeDecodedAudioBuffer, computeAudioEnergyCurves } from './beatDetector';
import type { BeatMap, LibraryTrackMeta, LoadedAudioTrack } from '../types/studio';

export const LIBRARY_TRACKS: LibraryTrackMeta[] = [
  {
    id: 'montagem-solar',
    title: 'MONTAGEM SOLAR TROPICANA',
    artist: 'neon¡x',
    genre: 'Brazilian Funk · Vocals',
    bpm: 132,
    musicalKey: 'F minor',
    duration: 96,
    bars: 12,
    dropBar: 4,
    mood: 'Viral Brazilian montagem bass with vocal chops',
    license: 'CC BY-NC-ND 3.0',
    hasVocals: true,
    artwork: './src/assets/images/track_art_baile_1798663810780.jpg',
    seedColor: '#FF4D2E',
    variant: 'baile-tamborzao',
  },
  {
    id: 'mc-lixo-phonk',
    title: 'MC Lixo (Phonk Killer)',
    artist: 'Speedsound',
    genre: 'Brazilian Funk · Vocals',
    bpm: 134,
    musicalKey: 'G minor',
    duration: 124,
    bars: 12,
    dropBar: 4,
    mood: 'Brazilian phonk MC vocal hooks & heavy 808 bounce',
    license: 'CC BY-NC-ND 3.0',
    hasVocals: true,
    seedColor: '#FF3B6B',
    variant: 'automotivo-bounce',
  },
  {
    id: 'devil-whisper',
    title: 'Devil Whisper (feat. SICC SE7EN)',
    artist: 'Sickz',
    genre: 'Phonk Rap · Vocals',
    bpm: 138,
    musicalKey: 'C minor',
    duration: 189,
    bars: 12,
    dropBar: 4,
    mood: 'Dark Memphis rap vocals & gritty underground drums',
    license: 'CC BY-ND 3.0',
    hasVocals: true,
    seedColor: '#E4E4EA',
    variant: 'memphis-dark',
  },
  {
    id: 'watch-me-funk',
    title: 'Watch Me',
    artist: 'Funk Loop',
    genre: 'Funk Groove · Vocals',
    bpm: 122,
    musicalKey: 'A minor',
    duration: 171,
    bars: 12,
    dropBar: 4,
    mood: 'Punchy vocal funk groove with crisp slap bass',
    license: 'CC BY-NC-ND 3.0',
    hasVocals: true,
    seedColor: '#48E5C2',
    variant: 'wave-suburb',
  },
  {
    id: 'festa-na-favela',
    title: 'Festa na Favela',
    artist: 'Mr. Omni',
    genre: 'Brazilian Funk',
    bpm: 130,
    musicalKey: 'F minor',
    duration: 94,
    bars: 12,
    dropBar: 4,
    mood: 'Baile funk tamborzão percussion & hard sub drops',
    license: 'CC BY-NC-ND 3.0',
    hasVocals: false,
    artwork: './src/assets/images/track_art_baile_1798663810780.jpg',
    seedColor: '#FFB800',
    variant: 'baile-tamborzao',
  },
  {
    id: 'favela-bass',
    title: 'Favela Bass',
    artist: 'Jack Jack',
    genre: 'Brazilian Funk',
    bpm: 136,
    musicalKey: 'D minor',
    duration: 124,
    bars: 12,
    dropBar: 4,
    mood: 'Aggressive Brazilian phonk drift & distorted kicks',
    license: 'CC BY-NC-ND 3.0',
    hasVocals: false,
    seedColor: '#D4FF00',
    variant: 'automotivo-bounce',
  },
  {
    id: 'neon-phonk',
    title: 'NEON PHONK',
    artist: 'Phonk Mango',
    genre: 'Drift Phonk',
    bpm: 142,
    musicalKey: 'E minor',
    duration: 96,
    bars: 12,
    dropBar: 4,
    mood: 'High-speed drift cowbells & clean sub-bass punch',
    license: 'CC BY-NC-ND 3.0',
    hasVocals: false,
    artwork: './src/assets/images/track_art_tokyo_1798663810729.jpg',
    seedColor: '#48E5C2',
    variant: 'drift-cowbell',
  },
  {
    id: 'endless-drift',
    title: 'ENDLESS (Drift Phonk)',
    artist: 'Kontraa',
    genre: 'Drift Phonk',
    bpm: 144,
    musicalKey: 'F minor',
    duration: 81,
    bars: 12,
    dropBar: 4,
    mood: 'Hard-punching drift kicks, distorted 808s & aggressive cowbells',
    license: 'CC BY-ND 3.0',
    hasVocals: false,
    artwork: './src/assets/images/track_art_tokyo_1798663810729.jpg',
    seedColor: '#D4FF00',
    variant: 'drift-cowbell',
  },
  {
    id: 'krushfunk-drift',
    title: 'DRIFT KRUSHFUNK PHONK',
    artist: 'Phonk Gymgirl',
    genre: 'Drift Phonk',
    bpm: 146,
    musicalKey: 'E minor',
    duration: 81,
    bars: 12,
    dropBar: 4,
    mood: 'Slamming kick punch, krushfunk bass overdrive & razor leads',
    license: 'CC BY-NC-ND 3.0',
    hasVocals: false,
    artwork: './src/assets/images/track_art_tokyo_1798663810729.jpg',
    seedColor: '#FF4D2E',
    variant: 'overdrive-150',
  },
  {
    id: 'tokio-drift',
    title: 'Tokio Drift',
    artist: 'Moonwalk',
    genre: 'Drift Phonk',
    bpm: 140,
    musicalKey: 'D minor',
    duration: 81,
    bars: 12,
    dropBar: 4,
    mood: 'Classic drift phonk hip-hop beat (CC-BY 3.0)',
    license: 'CC BY 3.0',
    hasVocals: false,
    artwork: './src/assets/images/track_art_tokyo_1798663810729.jpg',
    seedColor: '#D4FF00',
    variant: 'overdrive-150',
  },
  {
    id: 'escape-this-world',
    title: 'Escape This World',
    artist: 'Dompinator',
    genre: 'Hardstyle',
    bpm: 176,
    musicalKey: 'F minor',
    duration: 91,
    bars: 12,
    dropBar: 4,
    mood: 'High-energy hardstyle kick drive & energetic melodic drop',
    license: 'Creator Release',
    hasVocals: false,
    artwork: './src/assets/images/track_art_tokyo_1798663810729.jpg',
    seedColor: '#FF4D2E',
    variant: 'overdrive-150',
  },
  {
    id: 'summer-paradise',
    title: 'Summer Paradise',
    artist: 'MVM',
    genre: 'Summer Dance · Vocals',
    bpm: 130,
    musicalKey: 'A minor',
    duration: 152,
    bars: 12,
    dropBar: 4,
    mood: 'Uplifting summer vocal dance groove with melodic bounce',
    license: 'Creator Release',
    hasVocals: true,
    artwork: './src/assets/images/track_art_baile_1798663810780.jpg',
    seedColor: '#48E5C2',
    variant: 'wave-suburb',
  },
];

const DIRECT_ARCHIVE_SOURCES: Record<string, string> = {
  'montagem-solar':
    'https://archive.org/download/jamendo-603848/05-2254963-neon%26iexcl%3Bx-MONTAGEM%20SOLAR%20TROPICANA.mp3',
  'mc-lixo-phonk':
    'https://archive.org/download/jamendo-632132/05-2315871-Speedsound-Mc%20Lixo%20_Phonk%20Killer%20Mix_.mp3',
  'festa-na-favela':
    'https://archive.org/download/jamendo-591541/01-2228312-Mr.%20Omni-Festa%20na%20Favela.mp3',
  'favela-bass':
    'https://archive.org/download/jamendo-639589/01-2329304-Jack%20Jack-Favela%20Bass%20_Brazilian%20Phonk%20Drift_.mp3',
  'devil-whisper':
    'https://archive.org/download/jamendo-275591/01-1198486-Sickz-Sickz%20-%20Devil%20Whisper%20feat.%20SICC%20SE7EN.mp3',
  'watch-me-funk':
    'https://archive.org/download/jamendo-179558/02-1578678-Funk%20Loop-Funk%20Loop%20-%20Watch%20Me.mp3',
  'neon-phonk':
    'https://archive.org/download/jamendo-613347/01-2275287-Phonk%20Mango-NEON%20PHONK.mp3',
  'endless-drift':
    'https://archive.org/download/jamendo-596616/01-2238846-Kontraa-Endless%20_%20Aggressive%20Drift%20Phonk%20Music.mp3',
  'krushfunk-drift':
    'https://archive.org/download/jamendo-612740/01-2274277-Phonk%20Gymgirl-Drift%20Krushfunk%20Phonk.mp3',
  'tokio-drift':
    'https://archive.org/download/jamendo-525524/01-2037726-Moonwalk-Tokio%20Drift%20_Phonk%20Hip-Hop%20Beat_.mp3',
  'escape-this-world': './assets/aistudio/Escape_This_World__2__5a815b8c.mp3',
  'summer-paradise': './assets/aistudio/Summer_Paradise_7c7efbbe.mp3',
};

// Cache synthesized tracks in memory so switching is instantaneous
const synthCache = new Map<string, LoadedAudioTrack>();

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 44100;
  const buffer = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buffer);
  const k = Math.max(1, amount);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

function createNoiseBuffer(ctx: BaseAudioContext, seconds = 1.2): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Create an algorithmic dark reverb impulse for slowed+reverb and wave phonk
export function createReverbImpulse(
  ctx: BaseAudioContext,
  duration = 2.6,
  decay = 2.8,
  darkness = 2600
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * duration);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    const alpha = Math.min(1, (2 * Math.PI * darkness) / ctx.sampleRate);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      const raw = (Math.random() * 2 - 1) * env;
      lp += alpha * (raw - lp);
      data[i] = lp;
    }
  }
  return impulse;
}

function computeWaveformPeaks(buffer: AudioBuffer, bars = 180): number[] {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const blockSize = Math.max(1, Math.floor(buffer.length / bars));
  const peaks: number[] = [];
  let maxVal = 0.001;
  for (let i = 0; i < bars; i++) {
    const start = i * blockSize;
    const end = Math.min(buffer.length, start + blockSize);
    let sum = 0;
    const stride = Math.max(1, Math.floor(blockSize / 256));
    let count = 0;
    for (let j = start; j < end; j += stride) {
      const s = 0.5 * (Math.abs(ch0[j]) + Math.abs(ch1[j]));
      sum += s * s;
      count++;
    }
    const rms = Math.sqrt(sum / Math.max(1, count));
    peaks.push(rms);
    if (rms > maxVal) maxVal = rms;
  }
  return peaks.map((p) => Math.min(1, Math.pow(p / maxVal, 0.85)));
}

function triggerKick(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  gainAmount = 1.0,
  punchFreq = 165,
  tailFreq = 44,
  tailDur = 0.24
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(punchFreq, time);
  osc.frequency.exponentialRampToValueAtTime(tailFreq, time + 0.065);
  osc.frequency.exponentialRampToValueAtTime(32, time + tailDur);

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(gainAmount, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.001, time + tailDur);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + tailDur + 0.02);

  // Crisp transient beater click
  const clickOsc = ctx.createOscillator();
  const clickGain = ctx.createGain();
  clickOsc.type = 'triangle';
  clickOsc.frequency.setValueAtTime(820, time);
  clickOsc.frequency.exponentialRampToValueAtTime(110, time + 0.018);
  clickGain.gain.setValueAtTime(gainAmount * 0.35, time);
  clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.022);
  clickOsc.connect(clickGain);
  clickGain.connect(dest);
  clickOsc.start(time);
  clickOsc.stop(time + 0.025);
}

function trigger808(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  midiNote: number,
  duration: number,
  gainAmount = 0.7,
  glideFrom?: number
) {
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  sub.type = 'sine';

  const targetFreq = midiToFreq(midiNote);
  if (glideFrom !== undefined) {
    const startFreq = midiToFreq(glideFrom);
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(targetFreq, time + 0.09);
    sub.frequency.setValueAtTime(startFreq * 0.5, time);
    sub.frequency.exponentialRampToValueAtTime(targetFreq * 0.5, time + 0.09);
  } else {
    osc.frequency.setValueAtTime(targetFreq, time);
    sub.frequency.setValueAtTime(targetFreq * 0.5, time);
  }

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(gainAmount, time + 0.012);
  gain.gain.setValueAtTime(gainAmount * 0.85, time + Math.max(0.04, duration * 0.65));
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

  const subGain = ctx.createGain();
  subGain.gain.value = 0.55;

  osc.connect(gain);
  sub.connect(subGain);
  subGain.connect(gain);
  gain.connect(dest);

  osc.start(time);
  sub.start(time);
  osc.stop(time + duration + 0.04);
  sub.stop(time + duration + 0.04);
}

// Iconic TR-808 metallic dual-square cowbell tuned melodically for drift phonk
function triggerCowbell(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  midiNote: number,
  duration = 0.24,
  gainAmount = 0.36
) {
  const baseFreq = midiToFreq(midiNote);
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = 'square';
  osc2.type = 'square';
  osc1.frequency.setValueAtTime(baseFreq, time);
  osc2.frequency.setValueAtTime(baseFreq * 1.498, time); // classic TR-808 metallic ratio

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(baseFreq * 1.85, time);
  bp.Q.setValueAtTime(2.6, time);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(gainAmount, time + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

  osc1.connect(bp);
  osc2.connect(bp);
  bp.connect(gain);
  gain.connect(dest);

  osc1.start(time);
  osc2.start(time);
  osc1.stop(time + duration + 0.02);
  osc2.stop(time + duration + 0.02);
}

function triggerSnare(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  time: number,
  gainAmount = 0.5,
  bright = 2400
) {
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.setValueAtTime(bright, time);
  hp.Q.setValueAtTime(0.9, time);

  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.0001, time);
  ng.gain.linearRampToValueAtTime(gainAmount, time + 0.003);
  ng.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

  noise.connect(hp);
  hp.connect(ng);
  ng.connect(dest);
  noise.start(time);
  noise.stop(time + 0.18);

  const body = ctx.createOscillator();
  const bg = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(210, time);
  body.frequency.exponentialRampToValueAtTime(120, time + 0.08);
  bg.gain.setValueAtTime(gainAmount * 0.48, time);
  bg.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
  body.connect(bg);
  bg.connect(dest);
  body.start(time);
  body.stop(time + 0.1);
}

function triggerHat(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  time: number,
  gainAmount = 0.18,
  decay = 0.045
) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(7200, time);

  const g = ctx.createGain();
  g.gain.setValueAtTime(gainAmount, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + decay);

  src.connect(hp);
  hp.connect(g);
  g.connect(dest);
  src.start(time);
  src.stop(time + decay + 0.01);
}

// Brazilian Funk brass / horn stab or dark synth stab
function triggerBrassStab(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  midiNotes: number[],
  duration = 0.28,
  gainAmount = 0.24
) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(4200, time);
  filter.frequency.exponentialRampToValueAtTime(700, time + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(gainAmount, time + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

  filter.connect(gain);
  gain.connect(dest);

  for (const n of midiNotes) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(midiToFreq(n), time);
    osc.detune.setValueAtTime((Math.random() - 0.5) * 14, time);
    osc.connect(filter);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }
}

// Rising pre-drop noise + pitch sweep
function triggerRiser(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  startTime: number,
  duration: number
) {
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(280, startTime);
  bp.frequency.exponentialRampToValueAtTime(5200, startTime + duration);
  bp.Q.setValueAtTime(2.5, startTime);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, startTime);
  g.gain.exponentialRampToValueAtTime(0.32, startTime + duration * 0.96);
  g.gain.linearRampToValueAtTime(0.001, startTime + duration);

  noise.connect(bp);
  bp.connect(g);
  g.connect(dest);
  noise.start(startTime);
  noise.stop(startTime + duration + 0.05);

  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(140, startTime);
  osc.frequency.exponentialRampToValueAtTime(880, startTime + duration);
  og.gain.setValueAtTime(0.001, startTime);
  og.gain.exponentialRampToValueAtTime(0.11, startTime + duration * 0.95);
  og.gain.linearRampToValueAtTime(0.001, startTime + duration);
  osc.connect(og);
  og.connect(dest);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.05);
}

async function decodeAndAnalyzeUrl(
  url: string,
  meta: LibraryTrackMeta
): Promise<LoadedAudioTrack | null> {
  try {
    const resp = await fetch(url);
    const ct = resp.headers.get('content-type') || '';
    if (!resp.ok || (!ct.includes('audio/') && !ct.includes('octet-stream'))) {
      return null;
    }
    const arrayBuffer = await resp.arrayBuffer();
    if (arrayBuffer.byteLength < 8192) return null;
    const tempCtx = new AudioContext();
    let decoded: AudioBuffer;
    try {
      decoded = await tempCtx.decodeAudioData(arrayBuffer);
    } finally {
      await tempCtx.close();
    }
    const analyzed = analyzeDecodedAudioBuffer(decoded, {
      id: meta.id,
      title: meta.title,
      subtitle: `${meta.artist} · ${meta.genre} · ${meta.license}`,
      isCustom: false,
    });
    synthCache.set(meta.id, analyzed);
    return analyzed;
  } catch {
    return null;
  }
}

export async function synthesizeLibraryTrack(
  meta: LibraryTrackMeta
): Promise<LoadedAudioTrack> {
  const cached = synthCache.get(meta.id);
  if (cached) return cached;

  // 1. Try local server proxy first (when running with Express backend)
  const localTrack = await decodeAndAnalyzeUrl(
    `./api/library-audio/${encodeURIComponent(meta.id)}`,
    meta
  );
  if (localTrack) return localTrack;

  // 2. Static hosting (GitHub Pages): stream directly from CORS-enabled Archive.org Jamendo CC mirror
  const directUrl = DIRECT_ARCHIVE_SOURCES[meta.id];
  if (directUrl) {
    const directTrack = await decodeAndAnalyzeUrl(directUrl, meta);
    if (directTrack) return directTrack;
  }

  // 3. Offline fallback: local high-punch Web Audio synthesizer
  return synthesizeOfflineFallback(meta);
}

async function synthesizeOfflineFallback(
  meta: LibraryTrackMeta
): Promise<LoadedAudioTrack> {
  const cached = synthCache.get(meta.id);
  if (cached) return cached;

  const sampleRate = 44100;
  const beatDur = 60 / meta.bpm;
  const stepDur = beatDur / 4; // 16th note
  const barDur = beatDur * 4;
  const totalDuration = barDur * meta.bars;
  const totalFrames = Math.ceil((totalDuration + 0.4) * sampleRate);

  const ctx = new OfflineAudioContext(2, totalFrames, sampleRate);
  const noiseBuffer = createNoiseBuffer(ctx, 1.5);

  // Master signal chain: compressor + soft clip limiter
  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.88;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 8;
  comp.ratio.value = 5;
  comp.attack.value = 0.004;
  comp.release.value = 0.14;

  const bassShaper = ctx.createWaveShaper();
  bassShaper.curve = makeDistortionCurve(
    meta.variant === 'overdrive-150' ? 42 : meta.variant === 'drift-cowbell' ? 30 : 22
  );
  bassShaper.oversample = '2x';

  const bassBus = ctx.createGain();
  bassBus.gain.value = 0.85;
  bassBus.connect(bassShaper);
  bassShaper.connect(comp);

  const drumBus = ctx.createGain();
  drumBus.gain.value = 0.92;
  drumBus.connect(comp);

  const leadBus = ctx.createGain();
  leadBus.gain.value = 0.72;
  leadBus.connect(comp);

  // Subtle dark reverb send for lead space
  const reverb = ctx.createConvolver();
  reverb.buffer = createReverbImpulse(
    ctx,
    meta.variant === 'wave-suburb' ? 3.2 : 1.5,
    meta.variant === 'wave-suburb' ? 2.2 : 3.4,
    meta.variant === 'wave-suburb' ? 2900 : 2200
  );
  const revGain = ctx.createGain();
  revGain.gain.value = meta.variant === 'wave-suburb' ? 0.45 : 0.16;
  leadBus.connect(reverb);
  reverb.connect(revGain);
  revGain.connect(comp);

  comp.connect(masterGain);
  masterGain.connect(ctx.destination);

  const kickTimes: number[] = [];
  const snareTimes: number[] = [];
  const accentTimes: number[] = [];
  const beatTimes: number[] = [];

  const dropTime = meta.dropBar * barDur;
  const dropEndTime = totalDuration;

  // Riser leading directly into drop
  triggerRiser(ctx, leadBus, noiseBuffer, Math.max(0, dropTime - barDur * 1.5), barDur * 1.48);

  // Pattern presets per track variant
  const rootMidi =
    meta.variant === 'drift-cowbell'
      ? 50 // D
      : meta.variant === 'baile-tamborzao'
        ? 41 // F
        : meta.variant === 'memphis-dark'
          ? 48 // C
          : meta.variant === 'automotivo-bounce'
            ? 43 // G
            : meta.variant === 'overdrive-150'
              ? 52 // E
              : 45; // A

  // Minor Phonk cowbell motifs (in semitone offsets from root+24)
  const melodyPatterns: Record<LibraryTrackMeta['variant'], (number | null)[]> = {
    'drift-cowbell': [0, null, 3, 0, 7, null, 5, 3, 0, null, 3, 7, 10, null, 7, 5],
    'baile-tamborzao': [0, null, null, 0, null, null, 3, null, 5, null, 3, null, 0, null, -2, null],
    'memphis-dark': [0, 3, 7, null, 0, 3, 8, null, 0, 3, 7, null, 10, 7, 3, null],
    'automotivo-bounce': [0, null, 0, null, 3, null, 5, 3, 0, null, 7, null, 5, 3, -2, null],
    'overdrive-150': [0, 0, 3, 7, 0, 7, 10, 7, 0, 3, 7, 12, 10, 7, 5, 3],
    'wave-suburb': [0, null, null, 7, null, 5, null, 3, 0, null, null, 10, null, 7, 5, null],
  };

  const kickPatterns: Record<LibraryTrackMeta['variant'], number[]> = {
    'drift-cowbell': [0, 3, 6, 8, 11, 14],
    'baile-tamborzao': [0, 3, 6, 10, 12],
    'memphis-dark': [0, 4, 7, 10, 12],
    'automotivo-bounce': [0, 2, 4, 6, 8, 10, 12, 14],
    'overdrive-150': [0, 4, 6, 8, 10, 12, 14],
    'wave-suburb': [0, 6, 8, 14],
  };

  const snarePatterns: Record<LibraryTrackMeta['variant'], number[]> = {
    'drift-cowbell': [4, 12],
    'baile-tamborzao': [4, 8, 12, 14],
    'memphis-dark': [4, 12, 15],
    'automotivo-bounce': [4, 12],
    'overdrive-150': [4, 12, 14],
    'wave-suburb': [4, 12],
  };

  const melody = melodyPatterns[meta.variant];
  const kickSteps = kickPatterns[meta.variant];
  const snareSteps = snarePatterns[meta.variant];

  for (let bar = 0; bar < meta.bars; bar++) {
    const barStart = bar * barDur;
    const isIntro = bar < meta.dropBar;
    const isPreDropCut = bar === meta.dropBar - 1;
    const isSwitch = bar >= meta.dropBar + 4 && bar < meta.dropBar + 6;
    const isOutroHit = bar === meta.bars - 1;

    for (let b = 0; b < 4; b++) {
      beatTimes.push(barStart + b * beatDur);
    }

    for (let step = 0; step < 16; step++) {
      const t = barStart + step * stepDur;

      // Silence last 2 steps before drop for dramatic impact
      if (isPreDropCut && step >= 14) continue;

      // Kicks
      const isKickStep = kickSteps.includes(step);
      if (isKickStep) {
        if (!isIntro) {
          triggerKick(
            ctx,
            drumBus,
            t,
            step === 0 ? 1.05 : 0.88,
            meta.variant === 'baile-tamborzao' ? 190 : 165,
            meta.variant === 'wave-suburb' ? 40 : 45,
            meta.variant === 'baile-tamborzao' ? 0.28 : 0.22
          );
          kickTimes.push(t);
        } else if (bar === 2 && step % 8 === 0) {
          // Subtle muffled intro thump
          triggerKick(ctx, drumBus, t, 0.45, 110, 42, 0.16);
        }
      }

      // 808 Bass glides on drop
      if (!isIntro) {
        if (step === 0 || (meta.variant === 'automotivo-bounce' && step === 8)) {
          const bassNote =
            isSwitch && step === 0 ? rootMidi - 17 : rootMidi - 12;
          trigger808(
            ctx,
            bassBus,
            t,
            bassNote,
            beatDur * 1.45,
            0.78,
            step === 0 && bar > meta.dropBar ? bassNote + 5 : undefined
          );
        } else if (step === 6 && !isOutroHit) {
          trigger808(ctx, bassBus, t, rootMidi - 12 + (bar % 2 === 0 ? 3 : -2), beatDur * 0.9, 0.65);
        } else if (step === 12 && meta.variant !== 'wave-suburb') {
          trigger808(ctx, bassBus, t, rootMidi - 12 + (isSwitch ? -4 : 0), beatDur * 0.85, 0.72);
        }
      } else if (bar >= 1 && step === 0) {
        // Low ominous intro sub drone
        trigger808(ctx, bassBus, t, rootMidi - 12, barDur * 0.92, 0.34);
      }

      // Snares / Funk Claps
      if (!isIntro && snareSteps.includes(step)) {
        triggerSnare(
          ctx,
          drumBus,
          noiseBuffer,
          t,
          meta.variant === 'baile-tamborzao' ? 0.56 : 0.46,
          meta.variant === 'baile-tamborzao' ? 1850 : 2600
        );
        snareTimes.push(t);
      } else if (isPreDropCut && step >= 8 && step < 14 && step % 2 === 0) {
        // Build snare roll
        triggerSnare(ctx, drumBus, noiseBuffer, t, 0.25 + (step - 8) * 0.05, 2900);
        snareTimes.push(t);
      }

      // Hi-hats + Phonk triple rolls
      if (!isIntro || bar >= 2) {
        const hatGain = isIntro ? 0.09 : step % 2 === 0 ? 0.17 : 0.12;
        if (step % 2 === 0 || (!isIntro && meta.variant !== 'baile-tamborzao')) {
          triggerHat(ctx, drumBus, noiseBuffer, t, hatGain, step === 10 ? 0.09 : 0.038);
        }
        if (!isIntro && (step === 14 || (isSwitch && step === 6))) {
          triggerHat(ctx, drumBus, noiseBuffer, t + stepDur / 3, 0.12, 0.03);
          triggerHat(ctx, drumBus, noiseBuffer, t + (stepDur * 2) / 3, 0.14, 0.03);
        }
      }

      // Melodic Cowbell / Brazilian Funk Brass Hook
      const noteOffset = melody[step];
      if (noteOffset !== null) {
        const shift = isSwitch ? (step < 8 ? 3 : -2) : 0;
        if (meta.variant === 'baile-tamborzao' || meta.variant === 'automotivo-bounce') {
          if (!isIntro || bar >= 2) {
            const octave = isIntro ? rootMidi + 12 : rootMidi + 12;
            const chord = [octave + noteOffset + shift, octave + noteOffset + shift + 3, octave + noteOffset + shift + 7];
            triggerBrassStab(
              ctx,
              leadBus,
              t,
              chord,
              isIntro ? 0.2 : 0.26,
              isIntro ? 0.14 : 0.28
            );
            if (!isIntro) accentTimes.push(t);
          }
        } else {
          // Iconic Phonk Cowbell
          const cowGain = isIntro ? 0.19 : 0.38;
          const cowNote = rootMidi + 24 + noteOffset + shift;
          triggerCowbell(ctx, leadBus, t, cowNote, isIntro ? 0.18 : 0.24, cowGain);
          if (!isIntro && (step === 0 || step === 4 || step === 8 || step === 12 || step === 3 || step === 10)) {
            accentTimes.push(t);
          }
        }
      }
    }
  }

  // Huge cinematic sub-drop boom right at dropTime
  triggerKick(ctx, bassBus, dropTime, 1.3, 180, 32, 0.65);
  triggerBrassStab(ctx, leadBus, dropTime, [rootMidi, rootMidi + 7, rootMidi + 12], 0.9, 0.34);

  const renderedBuffer = await ctx.startRendering();
  const waveform = computeWaveformPeaks(renderedBuffer, 180);
  const { energyCurve, bassCurve } = computeAudioEnergyCurves(renderedBuffer);

  const preDropBeats =
    meta.variant === 'wave-suburb'
      ? 7
      : meta.variant === 'memphis-dark'
        ? 6
        : meta.variant === 'overdrive-150'
          ? 3
          : 4;
  const editStart = Math.max(0, Number((dropTime - beatDur * preDropBeats).toFixed(3)));
  const editEnd = Math.min(renderedBuffer.duration, Number((dropTime + beatDur * 24).toFixed(3)));

  const beatMap: BeatMap = {
    duration: renderedBuffer.duration,
    editStart,
    editEnd,
    bpm: meta.bpm,
    dropTime,
    dropEndTime,
    kickTimes: [...new Set(kickTimes.map((x) => Number(x.toFixed(3))))].sort((a, b) => a - b),
    snareTimes: [...new Set(snareTimes.map((x) => Number(x.toFixed(3))))].sort((a, b) => a - b),
    accentTimes: [...new Set(accentTimes.map((x) => Number(x.toFixed(3))))].sort((a, b) => a - b),
    beatTimes: beatTimes.sort((a, b) => a - b),
    waveform,
    energyCurve,
    bassCurve,
  };

  const loaded: LoadedAudioTrack = {
    id: meta.id,
    title: meta.title,
    subtitle: `${meta.genre} · ${meta.bpm} BPM · ${meta.musicalKey}`,
    bpm: meta.bpm,
    isCustom: false,
    buffer: renderedBuffer,
    beatMap,
  };

  synthCache.set(meta.id, loaded);
  return loaded;
}
