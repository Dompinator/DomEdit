import type { BeatMap, CutSegment } from '../types/studio';

interface SfxBank {
  sampleRate: number;
  riser: AudioBuffer;
  boom: AudioBuffer;
  whoosh: AudioBuffer;
  shutter: AudioBuffer;
  switchSwell: AudioBuffer;
}

let cachedBank: SfxBank | null = null;

function createNoiseData(len: number): Float32Array {
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = Math.random() * 2 - 1;
  }
  return out;
}

function getOrBuildSfxBank(ctx: BaseAudioContext): SfxBank {
  if (cachedBank && cachedBank.sampleRate === ctx.sampleRate) {
    return cachedBank;
  }

  const sr = ctx.sampleRate;

  // 1. Pre-drop tension riser (1.5s exponential sweep)
  const riserLen = Math.floor(sr * 1.5);
  const riser = ctx.createBuffer(2, riserLen, sr);
  const riserNoise = createNoiseData(riserLen);
  for (let ch = 0; ch < 2; ch++) {
    const out = riser.getChannelData(ch);
    let lp = 0;
    let bp = 0;
    for (let i = 0; i < riserLen; i++) {
      const p = i / riserLen;
      const env = Math.pow(p, 2.3) * (i > riserLen - sr * 0.04 ? (riserLen - i) / (sr * 0.04) : 1);
      const cutoff = 180 + Math.pow(p, 2.1) * 4600;
      const alpha = Math.min(0.95, (2 * Math.PI * cutoff) / sr);
      lp += alpha * (riserNoise[i] - lp);
      bp += (alpha * 0.5) * (lp - bp);
      const tone = Math.sin(2 * Math.PI * (75 + Math.pow(p, 2.0) * 520) * (i / sr)) * 0.32;
      out[i] = Math.tanh(((lp - bp * 0.45) * 0.65 + tone) * env * 1.25) * 0.55;
    }
  }

  // 2. Cinematic Sub-Drop Boom (0.8s 132Hz chest punch + 32Hz sub tail + crisp transient)
  const boomLen = Math.floor(sr * 0.8);
  const boom = ctx.createBuffer(2, boomLen, sr);
  const boomNoise = createNoiseData(Math.floor(sr * 0.16));
  for (let ch = 0; ch < 2; ch++) {
    const out = boom.getChannelData(ch);
    let phase = 0;
    let chestPhase = 0;
    for (let i = 0; i < boomLen; i++) {
      const t = i / sr;
      const freq = 32 + 100 * Math.exp(-t * 17);
      phase += (2 * Math.PI * freq) / sr;
      chestPhase += (2 * Math.PI * (58 + 70 * Math.exp(-t * 28))) / sr;
      const env = Math.exp(-t * 4.1) * Math.min(1, t / 0.004);
      const chest = Math.sin(chestPhase) * Math.exp(-t * 12) * 0.55;
      const click =
        i < boomNoise.length ? boomNoise[i] * Math.exp(-t * 34) * 0.5 : 0;
      out[i] = Math.tanh((Math.sin(phase) * 1.25 + chest + click) * env) * 0.78;
    }
  }

  // 3. Whip / Transition Whoosh (0.26s air sweep)
  const whooshLen = Math.floor(sr * 0.26);
  const whoosh = ctx.createBuffer(2, whooshLen, sr);
  const whooshNoise = createNoiseData(whooshLen);
  for (let ch = 0; ch < 2; ch++) {
    const out = whoosh.getChannelData(ch);
    let lp = 0;
    let hp = 0;
    for (let i = 0; i < whooshLen; i++) {
      const p = i / whooshLen;
      const env = Math.sin(p * Math.PI);
      const cutoff = 420 + Math.sin(p * Math.PI) * 2600 + ch * 160;
      const alpha = Math.min(0.9, (2 * Math.PI * cutoff) / sr);
      lp += alpha * (whooshNoise[i] - lp);
      hp += alpha * 0.25 * (lp - hp);
      out[i] = (lp - hp) * env * 0.5;
    }
  }

  // 4. Freeze / Camera Shutter Click (0.14s mechanical snap)
  const shutLen = Math.floor(sr * 0.14);
  const shutter = ctx.createBuffer(2, shutLen, sr);
  const shutNoise = createNoiseData(shutLen);
  for (let ch = 0; ch < 2; ch++) {
    const out = shutter.getChannelData(ch);
    for (let i = 0; i < shutLen; i++) {
      const t = i / sr;
      const burst1 = Math.exp(-t * 70);
      const burst2 = t > 0.032 ? Math.exp(-(t - 0.032) * 85) * 0.75 : 0;
      const tone = Math.sin(2 * Math.PI * 1250 * t) * Math.exp(-t * 55) * 0.28;
      out[i] = (shutNoise[i] * (burst1 + burst2) * 0.55 + tone) * 0.65;
    }
  }

  // 5. Mid-Drop Switch-Up Reverse Shimmer Swell (0.95s breath into 2nd-half switch)
  const swellLen = Math.floor(sr * 0.95);
  const switchSwell = ctx.createBuffer(2, swellLen, sr);
  const swellNoise = createNoiseData(swellLen);
  for (let ch = 0; ch < 2; ch++) {
    const out = switchSwell.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < swellLen; i++) {
      const p = i / swellLen;
      const env = Math.pow(p, 2.8) * (i > swellLen - sr * 0.03 ? (swellLen - i) / (sr * 0.03) : 1);
      const cutoff = 500 + Math.pow(p, 1.8) * 5800 + ch * 180;
      const alpha = Math.min(0.95, (2 * Math.PI * cutoff) / sr);
      lp += alpha * (swellNoise[i] - lp);
      const shimmer = Math.sin(2 * Math.PI * (240 + p * 660) * (i / sr)) * 0.22;
      out[i] = (lp * 0.75 + shimmer) * env * 0.45;
    }
  }

  cachedBank = { sampleRate: sr, riser, boom, whoosh, shutter, switchSwell };
  return cachedBank;
}

/**
 * Schedules beat-synced Riser, Sub-Drop Boom, Switch-Up Swell, Stereo Whip Whooshes,
 * and Freeze Shutters starting from editStartOffset (aligned with main audio playbackRate).
 */
export function scheduleEditSfx(
  ctx: AudioContext,
  dest: AudioNode,
  beatMap: BeatMap,
  segments: CutSegment[],
  startOffsetSec: number,
  playbackRate: number
): AudioBufferSourceNode[] {
  const bank = getOrBuildSfxBank(ctx);
  const scheduled: AudioBufferSourceNode[] = [];
  const baseCtxTime = ctx.currentTime;

  const sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.7;
  sfxBus.connect(dest);

  const scheduleAtEditTime = (
    editTime: number,
    buffer: AudioBuffer,
    gainVal: number,
    pan = 0
  ) => {
    const delta = (editTime - startOffsetSec) / playbackRate;
    if (delta < -0.05) return;
    const when = baseCtxTime + Math.max(0, delta);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.value = gainVal;
    if (Math.abs(pan) > 0.02 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      src.connect(g);
      g.connect(panner);
      panner.connect(sfxBus);
    } else {
      src.connect(g);
      g.connect(sfxBus);
    }
    src.start(when);
    scheduled.push(src);
  };

  // Pre-drop riser ending ~45ms before dropTime
  const riserStart = beatMap.dropTime - 1.54;
  if (riserStart >= (beatMap.editStart ?? 0) - 0.3 && beatMap.dropTime > startOffsetSec + 0.2) {
    scheduleAtEditTime(Math.max(startOffsetSec, riserStart), bank.riser, 0.56);
  }

  // Sub-bass boom right at dropTime
  scheduleAtEditTime(beatMap.dropTime, bank.boom, 0.88);

  // Mid-drop Switch-Up & Re-Drop reverse shimmer swells + crisp sub-booms
  const firstSwitch = segments.find((s) => s.punchKind === 'switch');
  if (firstSwitch && firstSwitch.start > startOffsetSec + 0.4) {
    scheduleAtEditTime(Math.max(startOffsetSec, firstSwitch.start - 0.96), bank.switchSwell, 0.52);
  }
  for (const s of segments) {
    if (s.punchKind === 'redrop' && s.start > startOffsetSec + 0.1) {
      scheduleAtEditTime(Math.max(startOffsetSec, s.start - 0.72), bank.switchSwell, 0.48);
      scheduleAtEditTime(s.start, bank.boom, 0.78);
    }
  }

  // Transition whooshes (alternating stereo L/R pan) and freeze shutters
  let lastWhoosh = -10;
  let whooshCount = 0;
  for (let i = 1; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.start < startOffsetSec || seg.punchKind === 'calm') continue;

    if (seg.shotType === 'freeze-pop' || seg.punchKind === 'fakeout') {
      scheduleAtEditTime(seg.start, bank.shutter, 0.66);
      lastWhoosh = seg.start;
      continue;
    }

    const isWhip =
      seg.transition === 'whip-left' ||
      seg.transition === 'whip-right' ||
      seg.transition === 'whip-up' ||
      seg.transition === 'spin-snap' ||
      seg.transition === 'perspective-flip' ||
      seg.transition === 'cross-zoom' ||
      seg.transition === 'diagonal-slice' ||
      seg.transition === 'zoom-out';

    if (isWhip && seg.start - lastWhoosh >= 0.4) {
      const pan = seg.transition === 'whip-left'
        ? -0.45
        : seg.transition === 'whip-right'
          ? 0.45
          : whooshCount % 2 === 0
            ? -0.35
            : 0.35;
      scheduleAtEditTime(Math.max(startOffsetSec, seg.start - 0.06), bank.whoosh, 0.46, pan);
      lastWhoosh = seg.start;
      whooshCount++;
    }
  }

  return scheduled;
}
