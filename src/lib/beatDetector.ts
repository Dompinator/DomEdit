import type { BeatMap, LoadedAudioTrack, LyricLine } from '../types/studio';

const clientLyricsCache = new Map<string, LyricLine[]>();

/**
 * Analyzes any decoded AudioBuffer using low-band energy flux and
 * autocorrelation BPM estimation to extract kicks, snares, drop moment, and waveform.
 */
export function analyzeDecodedAudioBuffer(
  audioBuffer: AudioBuffer,
  meta: {
    id: string;
    title: string;
    subtitle?: string;
    isCustom: boolean;
  }
): LoadedAudioTrack {
  const sampleRate = audioBuffer.sampleRate;
  const duration = audioBuffer.duration;
  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;

  // Frame-by-frame energy analysis (~20ms windows)
  const hop = Math.floor(sampleRate * 0.02); // 50 fps envelope
  const frameCount = Math.floor(audioBuffer.length / hop);
  const energy: number[] = new Array(frameCount);
  const bassEnergy: number[] = new Array(frameCount);

  // Simple 1-pole low-pass filter to isolate kick/808 energy
  let lp = 0;
  const alpha = Math.min(1, (2 * Math.PI * 165) / sampleRate);

  for (let f = 0; f < frameCount; f++) {
    const start = f * hop;
    const end = Math.min(audioBuffer.length, start + hop);
    let eSum = 0;
    let bSum = 0;
    const stride = 2;
    let count = 0;
    for (let i = start; i < end; i += stride) {
      const s = 0.5 * (ch0[i] + ch1[i]);
      lp += alpha * (s - lp);
      eSum += s * s;
      bSum += lp * lp;
      count++;
    }
    energy[f] = Math.sqrt(eSum / Math.max(1, count));
    bassEnergy[f] = Math.sqrt(bSum / Math.max(1, count));
  }

  // Positive spectral/energy flux for onset detection
  const bassFlux: number[] = new Array(frameCount).fill(0);
  const fullFlux: number[] = new Array(frameCount).fill(0);
  for (let f = 1; f < frameCount; f++) {
    bassFlux[f] = Math.max(0, bassEnergy[f] - bassEnergy[f - 1]);
    fullFlux[f] = Math.max(0, energy[f] - energy[f - 1]);
  }

  // Adaptive local threshold peak picking for kicks
  const kickTimes: number[] = [];
  const snareTimes: number[] = [];
  const accentTimes: number[] = [];
  const windowHalf = 14; // ~0.28s context window
  let lastKick = -1;
  let lastSnare = -1;
  let lastAccent = -1;

  const avgBassFlux = bassFlux.reduce((a, b) => a + b, 0) / Math.max(1, frameCount);
  const avgFullFlux = fullFlux.reduce((a, b) => a + b, 0) / Math.max(1, frameCount);

  for (let f = 2; f < frameCount - 2; f++) {
    const t = (f * hop) / sampleRate;
    const wStart = Math.max(0, f - windowHalf);
    const wEnd = Math.min(frameCount, f + windowHalf);
    let localBass = 0;
    let localFull = 0;
    for (let j = wStart; j < wEnd; j++) {
      localBass += bassFlux[j];
      localFull += fullFlux[j];
    }
    localBass /= Math.max(1, wEnd - wStart);
    localFull /= Math.max(1, wEnd - wStart);

    // Kick onset
    if (
      bassFlux[f] > Math.max(localBass * 1.65, avgBassFlux * 1.15) &&
      bassFlux[f] >= bassFlux[f - 1] &&
      bassFlux[f] >= bassFlux[f + 1] &&
      t - lastKick > 0.24
    ) {
      kickTimes.push(Number(t.toFixed(3)));
      lastKick = t;
    }

    // Snare / high-mid punch onset
    const highFlux = Math.max(0, fullFlux[f] - bassFlux[f] * 0.8);
    if (
      highFlux > Math.max(localFull * 1.25, avgFullFlux * 1.05) &&
      fullFlux[f] >= fullFlux[f - 1] &&
      fullFlux[f] >= fullFlux[f + 1] &&
      t - lastSnare > 0.28 &&
      t - lastKick > 0.1
    ) {
      snareTimes.push(Number(t.toFixed(3)));
      lastSnare = t;
    }

    // Accent hit
    if (
      fullFlux[f] > Math.max(localFull * 1.45, avgFullFlux * 1.35) &&
      t - lastAccent > 0.18
    ) {
      accentTimes.push(Number(t.toFixed(3)));
      lastAccent = t;
    }
  }

  // Estimate BPM from inter-kick intervals
  let bpm = 132;
  if (kickTimes.length >= 6) {
    const bins = new Map<number, number>();
    for (let i = 1; i < kickTimes.length; i++) {
      const dt = kickTimes[i] - kickTimes[i - 1];
      if (dt < 0.22 || dt > 1.2) continue;
      let candidate = 60 / dt;
      while (candidate < 95) candidate *= 2;
      while (candidate > 175) candidate /= 2;
      const rounded = Math.round(candidate / 2) * 2;
      bins.set(rounded, (bins.get(rounded) || 0) + 1);
    }
    let bestScore = -1;
    bins.forEach((score, val) => {
      if (score > bestScore) {
        bestScore = score;
        bpm = val;
      }
    });
  }

  // Generate evenly spaced beat grid anchored to first kick
  const beatDur = 60 / bpm;
  const anchor = kickTimes[0] ?? 0;
  const beatTimes: number[] = [];
  for (let t = anchor % beatDur; t < duration; t += beatDur) {
    beatTimes.push(Number(t.toFixed(3)));
  }

  // Detect DROP: largest positive jump between 1.4s rolling energy before vs after, keeping room for edit window
  const segFrames = Math.max(10, Math.floor(1.4 / 0.02));
  const minDropFrame = Math.min(Math.max(segFrames, Math.floor(2.4 / 0.02)), Math.max(segFrames, frameCount - segFrames - 1));
  const maxDropFrame = Math.max(minDropFrame + 1, Math.min(frameCount - segFrames, Math.floor(Math.max(4, duration - 9.5) / 0.02)));
  let dropTime = Math.min(duration * 0.28, 7.5);
  let bestJump = -1;
  for (let f = minDropFrame; f < maxDropFrame; f += 4) {
    let before = 0;
    let after = 0;
    for (let j = f - segFrames; j < f; j++) before += energy[j] + bassEnergy[j];
    for (let j = f; j < f + segFrames; j++) after += energy[j] + bassEnergy[j];
    const jump = after / segFrames - before / segFrames;
    if (jump > bestJump) {
      bestJump = jump;
      dropTime = (f * hop) / sampleRate;
    }
  }

  // Build normalized 180-bar waveform
  const bars = 180;
  const waveform: number[] = [];
  const framesPerBar = Math.max(1, frameCount / bars);
  let maxEnergy = 0.001;
  for (let b = 0; b < bars; b++) {
    const s = Math.floor(b * framesPerBar);
    const e = Math.min(frameCount, Math.ceil((b + 1) * framesPerBar));
    let m = 0;
    for (let j = s; j < e; j++) {
      if (energy[j] > m) m = energy[j];
    }
    waveform.push(m);
    if (m > maxEnergy) maxEnergy = m;
  }

  const normalizedWaveform = waveform.map((v) => Math.min(1, Math.pow(v / maxEnergy, 0.85)));

  const { energyCurve, bassCurve } = computeAudioEnergyCurves(audioBuffer);

  const clampedDrop = Number(dropTime.toFixed(2));

  // Measure pre-drop buildup dynamics so some songs have short punchy pre-drops (1.2-1.8s)
  // and others have longer atmospheric/vocal pre-drops (3.0-4.4s)
  const dropFrameIdx = Math.min(frameCount - 1, Math.max(0, Math.floor((clampedDrop * sampleRate) / hop)));
  const postSliceEnd = Math.min(frameCount, dropFrameIdx + Math.floor(2.0 / 0.02));
  let postEnergyAvg = 0;
  for (let j = dropFrameIdx; j < postSliceEnd; j++) postEnergyAvg += energy[j];
  postEnergyAvg /= Math.max(1, postSliceEnd - dropFrameIdx);

  // Scan up to 4.5s before drop in 0.4s blocks to find where the buildup phrase begins
  let detectedBuildupSec = beatDur * 4; // default 1 bar
  const maxLookbackSec = Math.min(clampedDrop, 4.6);
  const blockFrames = Math.max(5, Math.floor(0.4 / 0.02));
  let quietOrRisingDuration = 0;
  for (let f = dropFrameIdx - blockFrames; f >= Math.max(0, dropFrameIdx - Math.floor((maxLookbackSec * sampleRate) / hop)); f -= blockFrames) {
    let blk = 0;
    for (let j = f; j < f + blockFrames; j++) blk += energy[j];
    blk /= blockFrames;
    // Buildup / vocal verse typically sits below 82% of peak drop loudness and above silence
    if (blk < postEnergyAvg * 0.84 && blk > postEnergyAvg * 0.06) {
      quietOrRisingDuration += 0.4;
    } else {
      break;
    }
  }

  // Snap to musical beat counts (short 3 beats, medium 4-5 beats, or long 7-8 beats)
  if (quietOrRisingDuration >= 2.8) {
    detectedBuildupSec = Math.min(4.4, Math.max(2.9, beatDur * 8));
  } else if (quietOrRisingDuration >= 1.6) {
    detectedBuildupSec = Math.min(2.8, Math.max(1.8, beatDur * 5));
  } else {
    detectedBuildupSec = Math.min(1.8, Math.max(1.15, beatDur * 3));
  }

  const editStart = Math.max(0, Number((clampedDrop - detectedBuildupSec).toFixed(2)));
  const editEnd = Math.min(duration, Number((clampedDrop + 11.5).toFixed(2)));

  const beatMap: BeatMap = {
    duration,
    editStart,
    editEnd,
    bpm,
    dropTime: clampedDrop,
    dropEndTime: duration,
    kickTimes,
    snareTimes,
    accentTimes,
    beatTimes,
    waveform: normalizedWaveform,
    energyCurve,
    bassCurve,
  };

  return {
    id: meta.id,
    title: meta.title,
    subtitle: meta.subtitle ?? `${bpm} BPM · ${Math.round(duration)}s`,
    bpm,
    isCustom: meta.isCustom,
    buffer: audioBuffer,
    beatMap,
  };
}

/**
 * Computes 10Hz (0.1s resolution) normalized full-band energy and 150Hz sub/kick bass curves
 * so the edit slows down, breathes, and calms during breakdowns or vocal pauses inside drops.
 */
export function computeAudioEnergyCurves(buffer: AudioBuffer): {
  energyCurve: number[];
  bassCurve: number[];
} {
  const sr = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const stepSamples = Math.max(1, Math.floor(sr * 0.1));
  const bins = Math.max(1, Math.ceil(buffer.length / stepSamples));

  const rawE = new Float32Array(bins);
  const rawB = new Float32Array(bins);
  let lp = 0;
  const alpha = Math.min(1, (2 * Math.PI * 150) / sr);
  let maxE = 0.0001;
  let maxB = 0.0001;

  for (let b = 0; b < bins; b++) {
    const start = b * stepSamples;
    const end = Math.min(buffer.length, start + stepSamples);
    let eSum = 0;
    let bSum = 0;
    let cnt = 0;
    for (let i = start; i < end; i += 4) {
      const s = 0.5 * (ch0[i] + ch1[i]);
      lp += alpha * (s - lp);
      eSum += s * s;
      bSum += lp * lp;
      cnt++;
    }
    const eRms = Math.sqrt(eSum / Math.max(1, cnt));
    const bRms = Math.sqrt(bSum / Math.max(1, cnt));
    rawE[b] = eRms;
    rawB[b] = bRms;
    if (eRms > maxE) maxE = eRms;
    if (bRms > maxB) maxB = bRms;
  }

  const energyCurve: number[] = new Array(bins);
  const bassCurve: number[] = new Array(bins);
  for (let b = 0; b < bins; b++) {
    // 3-tap smooth so momentary transient doesn't spike calm zones falsely
    const prev = Math.max(0, b - 1);
    const next = Math.min(bins - 1, b + 1);
    const avgE = (rawE[prev] + rawE[b] * 2 + rawE[next]) / 4;
    const avgB = (rawB[prev] + rawB[b] * 2 + rawB[next]) / 4;
    energyCurve[b] = Number(Math.min(1, avgE / maxE).toFixed(3));
    bassCurve[b] = Number(Math.min(1, avgB / maxB).toFixed(3));
  }

  return { energyCurve, bassCurve };
}

export function sampleBeatMapEnergy(
  beatMap: BeatMap,
  timeSec: number
): { energy: number; bass: number } {
  const ec = beatMap.energyCurve;
  const bc = beatMap.bassCurve;
  if (ec && ec.length > 0 && bc && bc.length > 0) {
    const idx = Math.max(0, Math.min(ec.length - 1, Math.floor(timeSec * 10)));
    return { energy: ec[idx], bass: bc[idx] };
  }
  const wf = beatMap.waveform;
  if (wf && wf.length > 0 && beatMap.duration > 0) {
    const idx = Math.max(0, Math.min(wf.length - 1, Math.floor((timeSec / beatMap.duration) * wf.length)));
    return { energy: wf[idx], bass: wf[idx] };
  }
  return { energy: 0.7, bass: 0.7 };
}

/**
 * Slices [startSec, endSec] from an AudioBuffer and encodes it as a lightweight
 * 16kHz mono 16-bit PCM WAV base64 string for fast server-side lyric detection.
 */
export function encodeAudioWindowToWavBase64(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number
): string {
  const targetRate = 16000;
  const safeStart = Math.max(0, startSec);
  const safeEnd = Math.min(buffer.duration, Math.max(safeStart + 0.5, endSec));
  const outSamples = Math.max(1, Math.floor((safeEnd - safeStart) * targetRate));
  const srcRate = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;

  const wavBytes = 44 + outSamples * 2;
  const arr = new ArrayBuffer(wavBytes);
  const view = new DataView(arr);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, wavBytes - 8, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, outSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < outSamples; i++) {
    const srcIdx = Math.min(ch0.length - 1, Math.floor((safeStart + i / targetRate) * srcRate));
    const sample = Math.max(-1, Math.min(1, 0.5 * (ch0[srcIdx] + ch1[srcIdx])));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(arr);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Picks a genuinely different pre-drop distance (0.9s cold pickup up to 4.8s long buildup)
 * and post-drop window every time the user generates or remixes an edit.
 */
export function pickVariedEditWindow(
  beatMap: BeatMap,
  prevPreDropSec: number
): { editStart: number; editEnd: number; preDropSec: number } {
  const beatDur = 60 / Math.max(80, beatMap.bpm || 132);
  const maxAvailPre = Math.min(5.0, Math.max(0.85, beatMap.dropTime));

  // Real edit pre-drop beat structures: 2-beat cold snap, 3-beat pickup, 4-beat bar, 6-beat tension, 8-beat vocal build
  const candidateBeats = [2, 3, 4, 6, 8, 10]
    .map((b) => Math.min(maxAvailPre, Math.max(0.85, b * beatDur)))
    .filter((sec, idx, arr) => idx === 0 || Math.abs(sec - arr[idx - 1]) > 0.25);

  const distinct = candidateBeats.filter((sec) => Math.abs(sec - prevPreDropSec) >= 0.55);
  const pool = distinct.length > 0 ? distinct : candidateBeats;
  const chosenPre = pool[Math.floor(Math.random() * pool.length)] ?? Math.min(maxAvailPre, beatDur * 4);

  const maxAvailPost = Math.max(4.0, beatMap.duration - beatMap.dropTime);
  const postBeatsPool = [16, 20, 24, 28].map((b) => Math.min(maxAvailPost, b * beatDur));
  const chosenPost = postBeatsPool[Math.floor(Math.random() * postBeatsPool.length)] ?? Math.min(maxAvailPost, 11.5);

  const editStart = Math.max(0, Number((beatMap.dropTime - chosenPre).toFixed(2)));
  const editEnd = Math.min(beatMap.duration, Number((beatMap.dropTime + chosenPost).toFixed(2)));

  return {
    editStart,
    editEnd,
    preDropSec: Number((beatMap.dropTime - editStart).toFixed(1)),
  };
}

/**
 * Extracts timed lyrics/vocals strictly inside the pre-drop window (up to 5s before dropTime).
 * Lyrics/subtitles never appear during or after the drop.
 */
export async function fetchTrackLyrics(track: LoadedAudioTrack): Promise<LyricLine[]> {
  const dropTime = track.beatMap.dropTime;
  const scanStart = Math.max(0, Number((dropTime - 5.0).toFixed(2)));
  if (dropTime - scanStart < 0.6) return [];

  const cacheKey = `${track.id}:pre5:${scanStart.toFixed(1)}:${dropTime.toFixed(1)}`;
  const cached = clientLyricsCache.get(cacheKey);
  if (cached) return cached;

  try {
    const audioBase64 = encodeAudioWindowToWavBase64(track.buffer, scanStart, dropTime);
    const resp = await fetch('./api/transcribe-lyrics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trackId: track.id,
        audioBase64,
        mimeType: 'audio/wav',
        windowStart: scanStart,
        windowDuration: Math.max(0.8, dropTime - scanStart),
        dropTime,
      }),
    });
    const ct = resp.headers.get('content-type') || '';
    if (!resp.ok || !ct.includes('application/json')) return [];
    const data = (await resp.json()) as { hasVocals?: boolean; lyrics?: LyricLine[] };
    const lines = data.hasVocals && Array.isArray(data.lyrics) ? data.lyrics : [];
    clientLyricsCache.set(cacheKey, lines);
    return lines;
  } catch {
    return [];
  }
}

export async function analyzeCustomAudioFile(file: File): Promise<LoadedAudioTrack> {
  const arrayBuffer = await file.arrayBuffer();
  const tempCtx = new AudioContext();
  let audioBuffer: AudioBuffer;
  try {
    audioBuffer = await tempCtx.decodeAudioData(arrayBuffer);
  } finally {
    await tempCtx.close();
  }

  const cleanTitle =
    file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Custom Audio';
  const track = analyzeDecodedAudioBuffer(audioBuffer, {
    id: `custom-${file.name}-${file.size}`,
    title: cleanTitle,
    isCustom: true,
  });
  track.subtitle = `Custom audio · ${track.bpm} BPM · ${Math.round(audioBuffer.duration)}s`;
  return track;
}
