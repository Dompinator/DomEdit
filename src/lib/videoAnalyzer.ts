import type { CachedFrame, FocalPoint, SubjectBox, VisualProfile } from '../types/studio';

function extractColorStats(data: Uint8ClampedArray): Omit<VisualProfile, 'motionLevel'> {
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let satSum = 0;
  let lumaSum = 0;
  let lumaSqSum = 0;
  let count = 0;

  for (let i = 0; i < data.length; i += 16) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const luma = r * 0.299 + g * 0.587 + b * 0.114;
    const sat = max > 0.001 ? (max - min) / max : 0;

    rSum += r;
    gSum += g;
    bSum += b;
    satSum += sat;
    lumaSum += luma;
    lumaSqSum += luma * luma;
    count++;
  }

  const n = Math.max(1, count);
  const meanLuma = lumaSum / n;
  const variance = Math.max(0, lumaSqSum / n - meanLuma * meanLuma);
  const stdDev = Math.sqrt(variance);
  const warmth = Math.max(-1, Math.min(1, ((rSum - bSum) / n) * 2.2 + (gSum / n - bSum / n) * 0.4));

  return {
    brightness: Number(meanLuma.toFixed(2)),
    saturation: Number(Math.min(1, (satSum / n) * 1.4).toFixed(2)),
    warmth: Number(warmth.toFixed(2)),
    contrast: Number(Math.min(1, stdDev * 3.1).toFixed(2)),
  };
}

/**
 * Computes a saliency centroid & bounding box from an RGBA frame so the
 * main character or foreground object stays locked inside every cut & aspect ratio.
 */
function computeSubjectBoxFromPixels(data: Uint8ClampedArray, w: number, h: number): {
  subjectBox: SubjectBox;
  focalPoints: FocalPoint[];
} {
  const luma = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
  };

  let weightSum = 0;
  let wx = 0;
  let wy = 0;

  const gridW = 8;
  const gridH = 8;
  const cellW = Math.max(1, Math.floor(w / gridW));
  const cellH = Math.max(1, Math.floor(h / gridH));
  const cellScores: { x: number; y: number; score: number }[] = [];

  for (let gy = 0; gy < gridH; gy++) {
    for (let gx = 0; gx < gridW; gx++) {
      let edgeSum = 0;
      for (let y = gy * cellH + 1; y < Math.min(h - 1, (gy + 1) * cellH); y++) {
        for (let x = gx * cellW + 1; x < Math.min(w - 1, (gx + 1) * cellW); x++) {
          const dx = Math.abs(luma(x + 1, y) - luma(x - 1, y));
          const dy = Math.abs(luma(x, y + 1) - luma(x, y - 1));
          edgeSum += dx + dy;
        }
      }
      const cx = (gx + 0.5) / gridW;
      const cy = (gy + 0.5) / gridH;
      // Bias slightly toward center & upper-center (where faces/characters sit)
      const centerBias = 1.35 - Math.hypot(cx - 0.5, cy - 0.43) * 0.7;
      const score = edgeSum * Math.max(0.25, centerBias);
      cellScores.push({ x: cx, y: cy, score });
      wx += cx * score;
      wy += cy * score;
      weightSum += score;
    }
  }

  const cx = weightSum > 0 ? Math.max(0.25, Math.min(0.75, wx / weightSum)) : 0.5;
  const cy = weightSum > 0 ? Math.max(0.22, Math.min(0.72, wy / weightSum)) : 0.44;

  // Estimate bounding box width/height around high-energy cells
  cellScores.sort((a, b) => b.score - a.score);
  const topCells = cellScores.slice(0, 14);
  let minX = cx - 0.18;
  let maxX = cx + 0.18;
  let minY = cy - 0.22;
  let maxY = cy + 0.22;
  for (const c of topCells) {
    minX = Math.min(minX, c.x);
    maxX = Math.max(maxX, c.x);
    minY = Math.min(minY, c.y);
    maxY = Math.max(maxY, c.y);
  }

  const subjectBox: SubjectBox = {
    cx: Number(cx.toFixed(3)),
    cy: Number(cy.toFixed(3)),
    w: Number(Math.max(0.3, Math.min(0.85, maxX - minX + 0.12)).toFixed(3)),
    h: Number(Math.max(0.3, Math.min(0.85, maxY - minY + 0.12)).toFixed(3)),
  };

  // Safe focal variations clustered tightly inside the main subject (never off-screen!)
  const focalPoints: FocalPoint[] = [
    { x: subjectBox.cx, y: subjectBox.cy },
    { x: subjectBox.cx, y: Math.max(0.2, subjectBox.cy - 0.08) },
    { x: Math.max(0.24, subjectBox.cx - 0.06), y: subjectBox.cy },
    { x: Math.min(0.76, subjectBox.cx + 0.06), y: subjectBox.cy },
  ];

  return { subjectBox, focalPoints };
}

export function analyzeImageClip(img: HTMLImageElement): {
  focalPoints: FocalPoint[];
  subjectBox: SubjectBox;
  visualProfile: VisualProfile;
  thumbnail?: string;
} {
  const defaultBox: SubjectBox = { cx: 0.5, cy: 0.44, w: 0.55, h: 0.6 };
  const defaults: FocalPoint[] = [
    { x: 0.5, y: 0.44 },
    { x: 0.5, y: 0.36 },
  ];
  let visualProfile: VisualProfile = {
    brightness: 0.45,
    saturation: 0.5,
    warmth: 0,
    contrast: 0.55,
    motionLevel: 0.25,
  };
  let thumbnail: string | undefined;

  try {
    const w = 72;
    const h = 72;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { focalPoints: defaults, subjectBox: defaultBox, visualProfile };
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;

    visualProfile = {
      ...extractColorStats(data),
      motionLevel: 0.25,
    };

    const { subjectBox, focalPoints } = computeSubjectBoxFromPixels(data, w, h);

    const tc = document.createElement('canvas');
    tc.width = 160;
    tc.height = 100;
    const tctx = tc.getContext('2d');
    if (tctx) {
      const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const target = 160 / 100;
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (ratio > target) {
        sw = sh * target;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = sw / target;
        sy = (img.naturalHeight - sh) / 2;
      }
      tctx.drawImage(img, sx, sy, sw, sh, 0, 0, 160, 100);
      thumbnail = tc.toDataURL('image/jpeg', 0.75);
    }

    return { focalPoints, subjectBox, visualProfile, thumbnail };
  } catch {
    return { focalPoints: defaults, subjectBox: defaultBox, visualProfile };
  }
}

export async function analyzeVideoClip(
  video: HTMLVideoElement,
  duration: number
): Promise<{
  hotspotOffsets: number[];
  peakActionOffset: number;
  focalPoints: FocalPoint[];
  subjectBox: SubjectBox;
  visualProfile: VisualProfile;
  cachedFrames: CachedFrame[];
  thumbnail?: string;
}> {
  const fallbackOffsets = [0.06, 0.2, 0.35, 0.5, 0.65, 0.8];
  const defaultBox: SubjectBox = { cx: 0.5, cy: 0.44, w: 0.55, h: 0.6 };
  const fallbackFocal: FocalPoint[] = [
    { x: 0.5, y: 0.44 },
    { x: 0.5, y: 0.36 },
  ];
  const fallbackProfile: VisualProfile = {
    brightness: 0.45,
    saturation: 0.5,
    warmth: 0,
    contrast: 0.55,
    motionLevel: 0.65,
  };

  if (!Number.isFinite(duration) || duration <= 0.25) {
    return {
      hotspotOffsets: fallbackOffsets,
      peakActionOffset: 0.38,
      focalPoints: fallbackFocal,
      subjectBox: defaultBox,
      visualProfile: fallbackProfile,
      cachedFrames: [],
    };
  }

  try {
    const sampleCount = 16;
    const sw = 64;
    const sh = 64;
    const scanCanvas = document.createElement('canvas');
    scanCanvas.width = sw;
    scanCanvas.height = sh;
    const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });
    if (!scanCtx) {
      return {
        hotspotOffsets: fallbackOffsets,
        peakActionOffset: 0.38,
        focalPoints: fallbackFocal,
        subjectBox: defaultBox,
        visualProfile: fallbackProfile,
        cachedFrames: [],
      };
    }

    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const maxCacheSide = 720;
    const scale = Math.min(1, maxCacheSide / Math.max(vw, vh));
    const cw = Math.max(120, Math.round(vw * scale));
    const ch = Math.max(120, Math.round(vh * scale));

    const prevTime = video.currentTime;
    let prevData: Uint8ClampedArray | null = null;
    const scores: { offset: number; score: number }[] = [];
    const cachedFrames: CachedFrame[] = [];
    let thumbnail: string | undefined;
    let colorStatsAccum: Omit<VisualProfile, 'motionLevel'> | null = null;
    let bestSubject: { subjectBox: SubjectBox; focalPoints: FocalPoint[] } | null = null;
    let totalMotion = 0;

    for (let i = 0; i < sampleCount; i++) {
      const offset = 0.04 + (i / sampleCount) * 0.86;
      const targetTime = Math.min(duration - 0.08, Math.max(0.02, offset * duration));

      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          video.removeEventListener('seeked', finish);
          resolve();
        };
        video.addEventListener('seeked', finish);
        video.currentTime = targetTime;
        setTimeout(finish, 220);
      });

      const frameCanvas = document.createElement('canvas');
      frameCanvas.width = cw;
      frameCanvas.height = ch;
      const fctx = frameCanvas.getContext('2d');
      if (fctx) {
        fctx.drawImage(video, 0, 0, cw, ch);
        cachedFrames.push({ offset, canvas: frameCanvas });
      }

      scanCtx.drawImage(video, 0, 0, sw, sh);
      const data = scanCtx.getImageData(0, 0, sw, sh).data;

      if (i === 2) {
        colorStatsAccum = extractColorStats(data);
        bestSubject = computeSubjectBoxFromPixels(data, sw, sh);
        const tc = document.createElement('canvas');
        tc.width = 160;
        tc.height = 100;
        const tctx = tc.getContext('2d');
        if (tctx) {
          tctx.drawImage(video, 0, 0, 160, 100);
          thumbnail = tc.toDataURL('image/jpeg', 0.72);
        }
      }

      if (prevData) {
        let diff = 0;
        let bright = 0;
        for (let p = 0; p < data.length; p += 16) {
          diff +=
            Math.abs(data[p] - prevData[p]) +
            Math.abs(data[p + 1] - prevData[p + 1]) +
            Math.abs(data[p + 2] - prevData[p + 2]);
          bright += data[p] + data[p + 1] + data[p + 2];
        }
        totalMotion += diff;
        const score = diff * (bright > 4000 ? 1.15 : 0.45);
        scores.push({ offset, score });
      } else {
        scores.push({ offset, score: 1 });
      }
      prevData = new Uint8ClampedArray(data);
    }

    video.currentTime = prevTime || 0;
    scores.sort((a, b) => b.score - a.score);
    const hotspotOffsets = scores.slice(0, 8).map((s) => s.offset);
    const peakActionOffset = hotspotOffsets[0] ?? 0.38;
    const avgMotion = Math.min(1, totalMotion / Math.max(1, sampleCount * 16000));

    return {
      hotspotOffsets: hotspotOffsets.length >= 3 ? hotspotOffsets : fallbackOffsets,
      peakActionOffset,
      focalPoints: bestSubject?.focalPoints ?? fallbackFocal,
      subjectBox: bestSubject?.subjectBox ?? defaultBox,
      visualProfile: {
        ...(colorStatsAccum ?? fallbackProfile),
        motionLevel: Number(avgMotion.toFixed(2)),
      },
      cachedFrames,
      thumbnail,
    };
  } catch {
    return {
      hotspotOffsets: fallbackOffsets,
      peakActionOffset: 0.38,
      focalPoints: fallbackFocal,
      subjectBox: defaultBox,
      visualProfile: fallbackProfile,
      cachedFrames: [],
    };
  }
}

export interface DirectorFramePayload {
  clipIndex: number;
  offset: number;
  clipType: 'video' | 'image';
  mimeType: string;
  data: string;
}

export function extractFastThumbnailPayload(
  clips: { type: 'video' | 'image' | 'demo'; imgEl?: HTMLImageElement; cachedFrames?: CachedFrame[] }[]
): DirectorFramePayload[] {
  const frames: DirectorFramePayload[] = [];
  for (let i = 0; i < clips.length && frames.length < 3; i++) {
    const clip = clips[i];
    let src: CanvasImageSource | null = null;
    let sw = 0;
    let sh = 0;
    if (clip.type === 'image' && clip.imgEl && clip.imgEl.complete && clip.imgEl.naturalWidth > 0) {
      src = clip.imgEl;
      sw = clip.imgEl.naturalWidth;
      sh = clip.imgEl.naturalHeight;
    } else if (clip.cachedFrames && clip.cachedFrames.length > 0) {
      const mid = clip.cachedFrames[Math.floor(clip.cachedFrames.length / 2)];
      src = mid.canvas;
      sw = mid.canvas.width;
      sh = mid.canvas.height;
    }
    if (src && sw > 0 && sh > 0) {
      const scale = Math.min(1, 320 / Math.max(sw, sh));
      const c = document.createElement('canvas');
      c.width = Math.max(64, Math.round(sw * scale));
      c.height = Math.max(64, Math.round(sh * scale));
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(src, 0, 0, c.width, c.height);
        const url = c.toDataURL('image/jpeg', 0.72);
        const comma = url.indexOf(',');
        if (comma >= 0) {
          frames.push({
            clipIndex: i,
            offset: 0.5,
            clipType: clip.type === 'image' ? 'image' : 'video',
            mimeType: 'image/jpeg',
            data: url.slice(comma + 1),
          });
        }
      }
    }
  }
  return frames;
}
