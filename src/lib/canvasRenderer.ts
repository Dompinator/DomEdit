import type {
  BeatMap,
  CutSegment,
  EditSettings,
  MediaClip,
} from '../types/studio';
import {
  buildFreezeSilhouetteComposite,
  buildLiveForegroundCutout,
} from './subjectSegmenter';
import { sampleBeatMapEnergy } from './beatDetector';

export interface RenderContextState {
  currentTime: number;
  beatMap: BeatMap;
  settings: EditSettings;
  segments: CutSegment[];
  clips: MediaClip[];
  isPlaying: boolean;
  isExporting?: boolean;
  showWatermark?: boolean;
}

// Preload cropped electric-blue Dompic E icon for the DOMEDIT watermark
let watermarkIcon: HTMLImageElement | null = null;
function getWatermarkIcon(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!watermarkIcon) {
    watermarkIcon = new Image();
    watermarkIcon.crossOrigin = 'anonymous';
    watermarkIcon.src = './assets/aistudio/domedit-e-blue.png';
  }
  return watermarkIcon.complete && watermarkIcon.naturalWidth > 0 ? watermarkIcon : null;
}

// Reusable offscreen buffers for Motion Tile, Glow Bloom, Cutout Matte, and Multi-Pass Transitions
let currCanvas: HTMLCanvasElement | null = null;
let currCtx: CanvasRenderingContext2D | null = null;
let prevCanvas: HTMLCanvasElement | null = null;
let prevCtx: CanvasRenderingContext2D | null = null;
let tileCanvas: HTMLCanvasElement | null = null;
let tileCtx: CanvasRenderingContext2D | null = null;
let cutRawCanvas: HTMLCanvasElement | null = null;
let cutRawCtx: CanvasRenderingContext2D | null = null;
let glowCanvas: HTMLCanvasElement | null = null;
let glowCtx: CanvasRenderingContext2D | null = null;
let grainCanvas: HTMLCanvasElement | null = null;

function ensureBuffers(w: number, h: number) {
  if (!currCanvas || currCanvas.width !== w || currCanvas.height !== h) {
    currCanvas = document.createElement('canvas');
    currCanvas.width = w;
    currCanvas.height = h;
    currCtx = currCanvas.getContext('2d');
  }
  if (!prevCanvas || prevCanvas.width !== w || prevCanvas.height !== h) {
    prevCanvas = document.createElement('canvas');
    prevCanvas.width = w;
    prevCanvas.height = h;
    prevCtx = prevCanvas.getContext('2d');
  }
  if (!tileCanvas || tileCanvas.width !== w || tileCanvas.height !== h) {
    tileCanvas = document.createElement('canvas');
    tileCanvas.width = w;
    tileCanvas.height = h;
    tileCtx = tileCanvas.getContext('2d');
  }
  if (!cutRawCanvas || cutRawCanvas.width !== w || cutRawCanvas.height !== h) {
    cutRawCanvas = document.createElement('canvas');
    cutRawCanvas.width = w;
    cutRawCanvas.height = h;
    cutRawCtx = cutRawCanvas.getContext('2d');
  }
  const gw = Math.max(64, Math.round(w / 4));
  const gh = Math.max(64, Math.round(h / 4));
  if (!glowCanvas || glowCanvas.width !== gw || glowCanvas.height !== gh) {
    glowCanvas = document.createElement('canvas');
    glowCanvas.width = gw;
    glowCanvas.height = gh;
    glowCtx = glowCanvas.getContext('2d');
  }
  return {
    curr: currCanvas,
    currCtx: currCtx!,
    prev: prevCanvas,
    prevCtx: prevCtx!,
    tile: tileCanvas,
    tileCtx: tileCtx!,
    cutRaw: cutRawCanvas,
    cutRawCtx: cutRawCtx!,
    glow: glowCanvas,
    glowCtx: glowCtx!,
  };
}

function ensureGrainTexture() {
  if (grainCanvas) return grainCanvas;
  grainCanvas = document.createElement('canvas');
  grainCanvas.width = 256;
  grainCanvas.height = 256;
  const gCtx = grainCanvas.getContext('2d')!;
  const imgData = gCtx.createImageData(256, 256);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.floor(Math.random() * 255);
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 24;
  }
  gCtx.putImageData(imgData, 0, 0);
  return grainCanvas;
}

function hitEnvelope(time: number, events: number[], decaySec: number): number {
  if (!events.length) return 0;
  let lo = 0;
  let hi = events.length - 1;
  let idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (events[mid] <= time) {
      idx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (idx === -1) return 0;
  const dt = time - events[idx];
  if (dt < 0 || dt > decaySec) return 0;
  return Math.pow(1 - dt / decaySec, 2.2);
}

function findSegmentIndex(time: number, segments: CutSegment[]): number {
  for (let i = 0; i < segments.length; i++) {
    if (time >= segments[i].start && time < segments[i].end) return i;
  }
  return Math.max(0, segments.length - 1);
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function buildFilterString(
  settings: EditSettings,
  dropHit: number,
  kickHit: number,
  bwPunch: boolean
): string {
  const s = settings.gradeStrength / 100;
  const crispBoost = settings.crispEnhance ? 0.14 : 0;
  const punch = kickHit * 0.2 * (settings.intensity / 100) + crispBoost;
  if (bwPunch) {
    return `grayscale(1) contrast(${(1.75 + dropHit * 0.45).toFixed(2)}) brightness(${(1.04 + dropHit * 0.14).toFixed(2)})`;
  }
  switch (settings.colorGrade) {
    case 'obsidian-teal':
      return `contrast(${(1.08 + 0.32 * s + punch).toFixed(2)}) saturate(${(1.04 - 0.1 * s + crispBoost * 0.4).toFixed(2)}) brightness(${(0.97 + dropHit * 0.14).toFixed(2)}) hue-rotate(${(-9 * s).toFixed(1)}deg)`;
    case 'crimson-heat':
      return `contrast(${(1.1 + 0.36 * s + punch).toFixed(2)}) saturate(${(1.1 + 0.32 * s).toFixed(2)}) brightness(${(0.98 + dropHit * 0.12).toFixed(2)}) hue-rotate(${(-14 * s).toFixed(1)}deg)`;
    case 'ink-mono':
      return `grayscale(${(0.98 * s).toFixed(2)}) contrast(${(1.14 + 0.62 * s + dropHit * 0.38 + crispBoost).toFixed(2)}) brightness(${(0.99 + dropHit * 0.12).toFixed(2)})`;
    case 'vhs-fade':
      return `contrast(${(0.96 + 0.22 * s + punch * 0.5).toFixed(2)}) saturate(${(0.95 - 0.18 * s).toFixed(2)}) sepia(${(0.18 * s).toFixed(2)}) brightness(${(1.02 + kickHit * 0.08).toFixed(2)})`;
    case 'cyan-void':
      return `contrast(${(1.06 + 0.28 * s + punch).toFixed(2)}) saturate(${(0.95 - 0.12 * s + crispBoost * 0.4).toFixed(2)}) brightness(${(0.95 + dropHit * 0.12).toFixed(2)}) hue-rotate(${(15 * s).toFixed(1)}deg)`;
    case 'film-amber':
      return `contrast(${(1.06 + 0.26 * s + punch * 0.6).toFixed(2)}) saturate(${(1.05 + 0.14 * s).toFixed(2)}) sepia(${(0.15 * s).toFixed(2)}) brightness(${(0.99 + dropHit * 0.08).toFixed(2)})`;
  }
}

/**
 * Subject-Locked Cover Crop:
 * Keeps the detected character / primary object centered inside the destination
 * viewport at all times—even when converting wide 16:9 media into 9:16 vertical.
 */
function drawFocalCover(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  focusX = 0.5,
  focusY = 0.44,
  zoom = 1.0
) {
  if (!srcW || !srcH || dw <= 0 || dh <= 0) return;
  const srcRatio = srcW / srcH;
  const destRatio = dw / dh;

  let baseSW = srcW;
  let baseSH = srcH;
  if (srcRatio > destRatio) {
    baseSW = srcH * destRatio;
  } else {
    baseSH = srcW / destRatio;
  }

  const sw = baseSW / Math.max(1, zoom);
  const sh = baseSH / Math.max(1, zoom);

  let sx = focusX * srcW - sw * 0.5;
  let sy = focusY * srcH - sh * 0.5;
  sx = Math.max(0, Math.min(srcW - sw, sx));
  sy = Math.max(0, Math.min(srcH - sh, sy));

  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
}

/**
 * Draws a canvas with After Effects "Motion Tile (Mirror Edges)" + subtle 3D skew
 * so camera shakes, Dutch angles, and zoom-outs never expose black dead borders.
 */
function drawWithMotionTile(
  ctx: CanvasRenderingContext2D,
  src: HTMLCanvasElement,
  w: number,
  h: number,
  tx: number,
  ty: number,
  scale: number,
  rot: number,
  skewX = 0
) {
  ctx.save();
  ctx.translate(w / 2 + tx, h / 2 + ty);
  ctx.rotate(rot);
  if (Math.abs(skewX) > 0.001) {
    ctx.transform(1, 0, skewX, 1, 0, 0);
  }
  ctx.scale(scale, scale);

  ctx.drawImage(src, -w / 2, -h / 2, w, h);

  if (
    scale < 1.03 ||
    Math.abs(tx) > 1 ||
    Math.abs(ty) > 1 ||
    Math.abs(rot) > 0.004 ||
    Math.abs(skewX) > 0.004
  ) {
    const drawMirrored = (mx: number, my: number, flipX: number, flipY: number) => {
      ctx.save();
      ctx.translate(mx * w, my * h);
      ctx.scale(flipX, flipY);
      ctx.drawImage(src, -w / 2, -h / 2, w, h);
      ctx.restore();
    };
    drawMirrored(-1, 0, -1, 1);
    drawMirrored(1, 0, -1, 1);
    drawMirrored(0, -1, 1, -1);
    drawMirrored(0, 1, 1, -1);
    drawMirrored(-1, -1, -1, -1);
    drawMirrored(1, -1, -1, -1);
    drawMirrored(-1, 1, -1, -1);
    drawMirrored(1, 1, -1, -1);
  }
  ctx.restore();
}

interface MediaHandle {
  source: CanvasImageSource;
  w: number;
  h: number;
}

/**
 * Keeps live <video> playing smoothly at 60 FPS across kick cuts!
 * Uses pre-cached action frames ONLY for snare-roll micro-stutters or split/triptych panels.
 */
function resolveClipMedia(
  clipIdx: number,
  clips: MediaClip[],
  seg: CutSegment,
  localTime: number,
  preferCachedForPanel: boolean
): MediaHandle | null {
  if (!clips.length) return null;
  const clip = clips[((clipIdx % clips.length) + clips.length) % clips.length];

  if (clip.type === 'image' && clip.imgEl && clip.imgEl.complete && clip.imgEl.naturalWidth > 0) {
    return {
      source: clip.imgEl,
      w: clip.imgEl.naturalWidth,
      h: clip.imgEl.naturalHeight,
    };
  }

  if (clip.type === 'video') {
    const frames = clip.cachedFrames;
    const isStutter = seg.stutterCount > 1;
    const isFreeze = seg.shotType === 'freeze-pop';
    if ((isStutter || isFreeze || preferCachedForPanel) && frames && frames.length > 0) {
      const targetOff = isStutter
        ? (seg.sourceOffset + Math.floor(localTime * 11) * 0.14) % 0.9
        : seg.sourceOffset;
      let best = frames[0];
      let bestDist = Infinity;
      for (const f of frames) {
        const d = Math.abs(f.offset - targetOff);
        if (d < bestDist) {
          bestDist = d;
          best = f;
        }
      }
      return { source: best.canvas, w: best.canvas.width, h: best.canvas.height };
    }

    // Prefer live playing <video> so characters & objects move fluidly!
    if (clip.videoEl && clip.videoEl.readyState >= 2) {
      return {
        source: clip.videoEl,
        w: clip.videoEl.videoWidth || clip.width,
        h: clip.videoEl.videoHeight || clip.height,
      };
    }

    if (frames && frames.length > 0) {
      const f = frames[seg.index % frames.length];
      return { source: f.canvas, w: f.canvas.width, h: f.canvas.height };
    }
  }

  return null;
}

function renderShot(
  outCtx: CanvasRenderingContext2D,
  tileBuf: HTMLCanvasElement,
  tileCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seg: CutSegment,
  localTime: number,
  kickHit: number,
  dropHit: number,
  settings: EditSettings,
  clips: MediaClip[]
) {
  const dur = Math.max(0.12, seg.end - seg.start);
  const rawP = Math.max(0, Math.min(1, localTime / dur));

  // AE Graph-Editor Curve + Anticipation Wind-up
  let p = rawP;
  if (seg.velocityCurve === 'snap-out') p = easeOutExpo(rawP);
  else if (seg.velocityCurve === 'smooth-ramp') p = easeInOutCubic(rawP);
  else if (seg.velocityCurve === 'fast-burst') p = Math.pow(rawP, 0.55);
  else if (seg.velocityCurve === 'slow-mo') p = rawP * 0.45;
  else if (seg.velocityCurve === 'freeze-hit') p = 0.08 + rawP * 0.14;

  const timeLeft = dur - localTime;
  const anticipation =
    timeLeft > 0 && timeLeft < 0.085 && dur > 0.28
      ? Math.sin(((0.085 - timeLeft) / 0.085) * Math.PI) * -0.065
      : 0;

  const stutterMode = seg.stutterCount > 1;
  const stutterStep = stutterMode ? Math.floor(rawP * seg.stutterCount * 2) : 0;

  const primary = resolveClipMedia(seg.clipIndex, clips, seg, localTime, false);
  const secondary =
    resolveClipMedia(seg.altClipIndex, clips, seg, localTime, true) ?? primary;
  const third =
    resolveClipMedia(seg.clipIndex + 2, clips, seg, localTime, true) ?? secondary ?? primary;

  if (!primary) {
    outCtx.fillStyle = '#070709';
    outCtx.fillRect(0, 0, w, h);
    return;
  }

  tileCtx.save();
  tileCtx.setTransform(1, 0, 0, 1, 0, 0);
  tileCtx.fillStyle = '#070709';
  tileCtx.fillRect(0, 0, w, h);

  // Subject-locked center coordinates
  const fx = seg.cropX;
  const fy = seg.cropY;
  const cropZoom = seg.zoomBase;
  const fourth =
    resolveClipMedia(seg.clipIndex + 3, clips, seg, localTime, true) ?? third ?? secondary ?? primary;

  if (seg.shotType === 'split-dual' && secondary) {
    const gap = Math.round(Math.max(4, w * 0.008));
    const slide = (1 - easeOutExpo(Math.min(1, rawP * 2.8))) * h * 0.14;
    const isHoriz = seg.index % 2 === 0;
    if (isHoriz) {
      const hw = (w - gap) / 2;
      tileCtx.save();
      tileCtx.beginPath();
      tileCtx.rect(0, 0, hw, h);
      tileCtx.clip();
      drawFocalCover(tileCtx, primary.source, primary.w, primary.h, 0, -slide, hw, h, fx, fy, Math.min(1.16, cropZoom));
      tileCtx.restore();

      tileCtx.save();
      tileCtx.beginPath();
      tileCtx.rect(hw + gap, 0, hw, h);
      tileCtx.clip();
      drawFocalCover(tileCtx, secondary.source, secondary.w, secondary.h, hw + gap, slide, hw, h, fx, Math.max(0.22, fy - 0.05), Math.min(1.2, cropZoom * 1.04));
      tileCtx.restore();
    } else {
      const hh = (h - gap) / 2;
      tileCtx.save();
      tileCtx.beginPath();
      tileCtx.rect(0, 0, w, hh);
      tileCtx.clip();
      drawFocalCover(tileCtx, primary.source, primary.w, primary.h, -slide, 0, w, hh, fx, fy, Math.min(1.16, cropZoom));
      tileCtx.restore();

      tileCtx.save();
      tileCtx.beginPath();
      tileCtx.rect(0, hh + gap, w, hh);
      tileCtx.clip();
      drawFocalCover(tileCtx, secondary.source, secondary.w, secondary.h, slide, hh + gap, w, hh, fx, Math.max(0.22, fy - 0.04), Math.min(1.2, cropZoom * 1.04));
      tileCtx.restore();
    }
  } else if (seg.shotType === 'triptych' && secondary && third) {
    const gap = Math.round(Math.max(3, w * 0.007));
    const vert = h > w * 1.1;
    const panels = [
      { m: primary, fx, fy: Math.max(0.2, fy - 0.04), z: 1.12 },
      { m: secondary, fx, fy, z: 1.03 },
      { m: third, fx, fy: Math.min(0.75, fy + 0.04), z: 1.16 },
    ];
    const lit = Math.floor(rawP * 4.5) % 3;
    if (vert) {
      const ph = (h - gap * 2) / 3;
      panels.forEach((pn, idx) => {
        const py = idx * (ph + gap);
        tileCtx.save();
        tileCtx.beginPath();
        tileCtx.rect(0, py, w, ph);
        tileCtx.clip();
        if (idx !== lit && rawP < 0.72) tileCtx.filter = 'brightness(0.55) contrast(1.25)';
        drawFocalCover(tileCtx, pn.m.source, pn.m.w, pn.m.h, 0, py, w, ph, pn.fx, pn.fy, pn.z);
        tileCtx.restore();
      });
    } else {
      const pw = (w - gap * 2) / 3;
      panels.forEach((pn, idx) => {
        const px = idx * (pw + gap);
        tileCtx.save();
        tileCtx.beginPath();
        tileCtx.rect(px, 0, pw, h);
        tileCtx.clip();
        if (idx !== lit && rawP < 0.72) tileCtx.filter = 'brightness(0.55) contrast(1.25)';
        drawFocalCover(tileCtx, pn.m.source, pn.m.w, pn.m.h, px, 0, pw, h, pn.fx, pn.fy, pn.z);
        tileCtx.restore();
      });
    }
  } else if (seg.shotType === 'quad-grid' && secondary && third && fourth) {
    const gap = Math.round(Math.max(4, w * 0.008));
    const qw = (w - gap) / 2;
    const qh = (h - gap) / 2;
    const quads = [
      { m: primary, x: 0, y: 0, z: 1.04 },
      { m: secondary, x: qw + gap, y: 0, z: 1.08 },
      { m: third, x: 0, y: qh + gap, z: 1.08 },
      { m: fourth, x: qw + gap, y: qh + gap, z: 1.04 },
    ];
    const activeQuad = Math.floor(rawP * 4) % 4;
    quads.forEach((qd, idx) => {
      tileCtx.save();
      tileCtx.beginPath();
      tileCtx.rect(qd.x, qd.y, qw, qh);
      tileCtx.clip();
      if (idx !== activeQuad && rawP < 0.65) {
        tileCtx.filter = 'brightness(0.72) contrast(1.15)';
      }
      drawFocalCover(tileCtx, qd.m.source, qd.m.w, qd.m.h, qd.x, qd.y, qw, qh, fx, fy, qd.z);
      tileCtx.restore();
    });
  } else if (seg.shotType === 'kaleido') {
    // True 2x2 mirrored symmetry keeping the character/subject centered in every quadrant
    const hw = w / 2;
    const hh = h / 2;
    const drawQuad = (qx: number, qy: number, sx: number, sy: number) => {
      tileCtx.save();
      tileCtx.beginPath();
      tileCtx.rect(qx, qy, hw, hh);
      tileCtx.clip();
      tileCtx.translate(qx + hw / 2, qy + hh / 2);
      tileCtx.scale(sx, sy);
      drawFocalCover(tileCtx, primary.source, primary.w, primary.h, -hw / 2, -hh / 2, hw, hh, fx, fy, 1.06);
      tileCtx.restore();
    };
    drawQuad(0, 0, 1, 1);
    drawQuad(hw, 0, -1, 1);
    drawQuad(0, hh, 1, -1);
    drawQuad(hw, hh, -1, -1);
  } else if (seg.shotType === 'pip-inset') {
    // Blurred full backdrop + crisp tilted floating subject card
    tileCtx.save();
    tileCtx.filter = 'blur(18px) brightness(0.38) contrast(1.15)';
    drawFocalCover(tileCtx, primary.source, primary.w, primary.h, 0, 0, w, h, fx, fy, 1.12);
    tileCtx.restore();

    const cardSource = secondary ?? primary;
    const srcAspect = cardSource.w / Math.max(1, cardSource.h);
    let cardW = Math.round(w * 0.74);
    let cardH = Math.round(cardW / Math.max(0.55, Math.min(1.85, srcAspect)));
    if (cardH > h * 0.66) {
      cardH = Math.round(h * 0.66);
      cardW = Math.round(cardH * Math.max(0.55, Math.min(1.85, srcAspect)));
    }
    const tilt = (seg.index % 2 === 0 ? -1 : 1) * 0.032;
    const slideY = (1 - easeOutExpo(Math.min(1, rawP * 3))) * h * 0.06;

    tileCtx.save();
    tileCtx.translate(w / 2, h / 2 + slideY);
    tileCtx.rotate(tilt);
    tileCtx.shadowColor = 'rgba(0,0,0,0.75)';
    tileCtx.shadowBlur = 26;
    tileCtx.fillStyle = '#070709';
    tileCtx.fillRect(-cardW / 2 - 4, -cardH / 2 - 4, cardW + 8, cardH + 8);
    tileCtx.restore();

    tileCtx.save();
    tileCtx.translate(w / 2, h / 2 + slideY);
    tileCtx.rotate(tilt);
    tileCtx.beginPath();
    tileCtx.rect(-cardW / 2, -cardH / 2, cardW, cardH);
    tileCtx.clip();
    drawFocalCover(tileCtx, cardSource.source, cardSource.w, cardSource.h, -cardW / 2, -cardH / 2, cardW, cardH, fx, fy, 1.02);
    tileCtx.restore();

    tileCtx.save();
    tileCtx.translate(w / 2, h / 2 + slideY);
    tileCtx.rotate(tilt);
    tileCtx.strokeStyle = 'rgba(244,244,246,0.55)';
    tileCtx.lineWidth = 2;
    tileCtx.strokeRect(-cardW / 2, -cardH / 2, cardW, cardH);
    tileCtx.restore();
  } else if (seg.shotType === 'film-strip') {
    tileCtx.save();
    tileCtx.filter = 'blur(16px) brightness(0.32)';
    drawFocalCover(tileCtx, primary.source, primary.w, primary.h, 0, 0, w, h, fx, fy, 1.15);
    tileCtx.restore();

    const srcAspect = primary.w / Math.max(1, primary.h);
    let boxW = Math.round(w * 0.88);
    let boxH = Math.round(boxW / srcAspect);
    if (boxH > h * 0.72) {
      boxH = Math.round(h * 0.72);
      boxW = Math.round(boxH * srcAspect);
    }
    const bx = Math.round((w - boxW) / 2);
    const by = Math.round((h - boxH) / 2);

    tileCtx.save();
    tileCtx.shadowColor = 'rgba(0,0,0,0.8)';
    tileCtx.shadowBlur = 28;
    tileCtx.fillStyle = '#070709';
    tileCtx.fillRect(bx - 4, by - 4, boxW + 8, boxH + 8);
    tileCtx.restore();

    tileCtx.save();
    tileCtx.beginPath();
    tileCtx.rect(bx, by, boxW, boxH);
    tileCtx.clip();
    drawFocalCover(tileCtx, primary.source, primary.w, primary.h, bx, by, boxW, boxH, fx, fy, 1.02 + p * 0.04);
    tileCtx.restore();

    tileCtx.strokeStyle = 'rgba(244,244,246,0.45)';
    tileCtx.lineWidth = 1.5;
    tileCtx.strokeRect(bx, by, boxW, boxH);
  } else if (seg.shotType === 'freeze-pop') {
    // Viral Homage/Phonk Freeze Frame: B&W world + contoured silhouette color cutout & glowing neon outline
    const activeClip = clips[((seg.clipIndex % clips.length) + clips.length) % clips.length];
    const sBox = activeClip?.subjectBox ?? { cx: fx, cy: fy, w: 0.48, h: 0.62 };
    const zoomIn = 1.02 + p * 0.15;

    if (cutRawCanvas && cutRawCtx) {
      cutRawCtx.clearRect(0, 0, w, h);
      drawFocalCover(cutRawCtx, primary.source, primary.w, primary.h, 0, 0, w, h, fx, fy, zoomIn);

      const strokeCol = settings.colorGrade === 'crimson-heat' ? '#ff4d2e' : '#ffffff';
      const glowCol = settings.colorGrade === 'crimson-heat' ? 'rgba(255, 77, 46, 0.95)' : 'rgba(212, 255, 0, 0.9)';
      const { fg, outline } = buildFreezeSilhouetteComposite(cutRawCanvas, sBox, w, h, strokeCol, glowCol);

      // Stark desaturated world backdrop
      tileCtx.save();
      tileCtx.filter = 'grayscale(1) contrast(1.52) brightness(0.5)';
      tileCtx.drawImage(cutRawCanvas, 0, 0, w, h);
      tileCtx.restore();

      // Contoured glowing silhouette rim
      tileCtx.save();
      tileCtx.globalAlpha = 0.96;
      tileCtx.drawImage(outline, 0, 0, w, h);
      tileCtx.restore();

      // Vibrant full-color subject cutout pushed subtly forward
      tileCtx.save();
      tileCtx.filter = 'contrast(1.24) saturate(1.36) brightness(1.08)';
      const fgPop = 1.015 + p * 0.02;
      tileCtx.translate(w / 2, h / 2);
      tileCtx.scale(fgPop, fgPop);
      tileCtx.drawImage(fg, -w / 2, -h / 2, w, h);
      tileCtx.restore();
    } else {
      drawFocalCover(tileCtx, primary.source, primary.w, primary.h, 0, 0, w, h, fx, fy, zoomIn);
    }
  } else if (seg.shotType === 'parallax-3d') {
    // CapCut 3D Zoom Pro: receding blurred backdrop + live silhouette foreground floating in 3D space
    const activeClip = clips[((seg.clipIndex % clips.length) + clips.length) % clips.length];
    const sBox = activeClip?.subjectBox ?? { cx: fx, cy: fy, w: 0.5, h: 0.64 };
    const dir = seg.index % 2 === 0 ? 1 : -1;
    const parallaxX = Math.sin(p * Math.PI) * w * 0.055 * dir;
    const parallaxY = Math.cos(p * Math.PI) * h * 0.03;

    tileCtx.save();
    tileCtx.filter = 'blur(13px) brightness(0.46) contrast(1.18)';
    drawFocalCover(
      tileCtx,
      primary.source,
      primary.w,
      primary.h,
      -parallaxX * 0.65,
      -parallaxY * 0.65,
      w,
      h,
      fx,
      fy,
      1.18 - p * 0.07
    );
    tileCtx.restore();

    if (cutRawCanvas && cutRawCtx) {
      cutRawCtx.clearRect(0, 0, w, h);
      drawFocalCover(cutRawCtx, primary.source, primary.w, primary.h, 0, 0, w, h, fx, fy, 1.04 + p * 0.14);
      const fg = buildLiveForegroundCutout(cutRawCanvas, sBox, w, h);

      tileCtx.save();
      tileCtx.translate(w / 2 + parallaxX * 0.85, h / 2 + parallaxY * 0.75);
      tileCtx.rotate(dir * (0.018 - p * 0.036));
      tileCtx.shadowColor = 'rgba(0,0,0,0.85)';
      tileCtx.shadowBlur = 30;
      tileCtx.drawImage(fg, -w / 2, -h / 2, w, h);
      tileCtx.restore();
    } else {
      drawFocalCover(tileCtx, primary.source, primary.w, primary.h, parallaxX * 0.5, parallaxY * 0.5, w, h, fx, fy, 1.06 + p * 0.12);
    }
  } else {
    let focalX = fx;
    if (seg.shotType === 'closeup-left') focalX = Math.max(0.22, fx - 0.04);
    if (seg.shotType === 'closeup-right') focalX = Math.min(0.78, fx + 0.04);

    if (seg.mirror) {
      tileCtx.translate(w, 0);
      tileCtx.scale(-1, 1);
    }
    drawFocalCover(tileCtx, primary.source, primary.w, primary.h, 0, 0, w, h, focalX, fy, cropZoom);
  }
  tileCtx.restore();

  // --- PRO AE DAMPED HARMONIC SPRING S_SHAKE + 2-FRAME IMPACT PUNCH ---
  const intensity = settings.intensity / 100;
  const springDecay = Math.exp(-localTime * 14.5);
  const kickSpring = Math.max(kickHit, springDecay * 0.72);
  const dropImpactCurve = dropHit > 0.7 ? Math.pow((dropHit - 0.7) / 0.3, 1.8) : 0;

  let camX = 0;
  let camY = 0;
  let camScale = 1.0 + anticipation + dropImpactCurve * 0.08 * intensity;
  let camRot = 0;
  let skewX = 0;

  if (seg.shotType === 'dutch-left') camRot -= 0.07;
  if (seg.shotType === 'dutch-right') camRot += 0.07;

  let moveZoomMult = 1.0;
  switch (seg.cameraMove) {
    case 'steady':
      moveZoomMult = 0.2;
      break;
    case 'orbit-sway':
      camX = Math.sin(rawP * Math.PI * 2) * w * 0.032;
      camY = Math.cos(rawP * Math.PI * 2) * h * 0.02;
      camRot += Math.sin(rawP * Math.PI * 2) * 0.018;
      moveZoomMult = 0.35;
      break;
    case 'tilt-swing':
      skewX = Math.sin(p * Math.PI * 2) * 0.065;
      camRot += Math.cos(p * Math.PI) * 0.045;
      camY = Math.sin(p * Math.PI) * -h * 0.024;
      moveZoomMult = 0.4;
      break;
    case 'step-pan': {
      const step = Math.floor(rawP * 3);
      camX = (step - 1) * w * 0.042 * (seg.index % 2 === 0 ? 1 : -1);
      moveZoomMult = 0.3;
      break;
    }
    case 'push-in':
      camScale += p * 0.16;
      break;
    case 'pull-out':
      camScale += (1 - p) * 0.18;
      break;
    case 'pan-left':
      camX = (0.5 - p) * w * 0.065;
      moveZoomMult = 0.35;
      break;
    case 'pan-right':
      camX = (p - 0.5) * w * 0.065;
      moveZoomMult = 0.35;
      break;
    case 'bounce':
      camY = Math.sin(p * Math.PI) * -h * 0.04;
      camScale += Math.sin(p * Math.PI) * 0.08;
      camRot += Math.sin(p * Math.PI * 2) * 0.032;
      skewX = Math.sin(p * Math.PI * 2) * 0.032;
      moveZoomMult = 0.65;
      break;
    case 'slam-hold':
      camScale += easeOutExpo(Math.min(1, rawP * 3.5)) * 0.1;
      moveZoomMult = 0.7;
      break;
    case 'slow-drift':
      camX = Math.sin(rawP * Math.PI) * w * 0.035;
      camScale += rawP * 0.04;
      moveZoomMult = 0.25;
      break;
  }

  // Calm breakdown / vocal pause dampening so camera breathes gently instead of shaking wildly
  const isCalm = seg.punchKind === 'calm';
  const energyMult = isCalm ? 0.2 : Math.max(0.45, Math.min(1.1, seg.energyLevel ?? 1));

  // Beat zoom punch respects steady / lateral moves and calm song breakdowns
  camScale += (settings.zoomPunch / 100) * intensity * moveZoomMult * energyMult * (kickSpring * 0.14 + dropHit * 0.2);
  if (stutterMode) {
    camScale += stutterStep % 2 === 0 ? 0.06 : 0;
    camX += (stutterStep % 2 === 0 ? -1 : 1) * w * 0.015;
  }

  const shakeScale = (settings.shake / 100) * intensity * (isCalm ? 0.14 : energyMult);
  const shakeImpulse = Math.max(springDecay, kickHit * 0.75);
  const springX = Math.sin(localTime * 38 + seg.index * 1.9) * shakeImpulse;
  const springY = Math.cos(localTime * 31 + seg.index * 2.3) * shakeImpulse;
  const sx = springX * shakeScale * (20 + dropHit * 22) * (w / 720);
  const sy = springY * shakeScale * (16 + dropHit * 18) * (h / 720);
  camRot += Math.sin(localTime * 26 + seg.index) * shakeImpulse * shakeScale * 0.042;
  skewX += Math.cos(localTime * 20 + seg.index) * shakeImpulse * shakeScale * 0.028;

  outCtx.save();
  outCtx.setTransform(1, 0, 0, 1, 0, 0);
  outCtx.fillStyle = '#070709';
  outCtx.fillRect(0, 0, w, h);

  drawWithMotionTile(outCtx, tileBuf, w, h, camX + sx, camY + sy, camScale, camRot, skewX);
  outCtx.restore();
}

export function renderEditFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: RenderContextState
) {
  const { currentTime, beatMap, settings, segments, clips } = state;
  if (!segments.length || !clips.length) return;

  const {
    curr,
    currCtx: cCtx,
    prev,
    prevCtx: pCtx,
    tile,
    tileCtx: tCtx,
    glow,
    glowCtx: gCtx,
  } = ensureBuffers(width, height);

  const segIdx = findSegmentIndex(currentTime, segments);
  const seg = segments[segIdx];
  const prevSeg = segIdx > 0 ? segments[segIdx - 1] : null;
  const nextSeg = segIdx < segments.length - 1 ? segments[segIdx + 1] : null;
  const localTime = Math.max(0, currentTime - seg.start);

  const liveSample = sampleBeatMapEnergy(beatMap, currentTime);
  const isCalmSection = seg.punchKind === 'calm' || (currentTime > beatMap.dropTime + 0.5 && liveSample.bass < 0.24 && (seg.energyLevel ?? 1) < 0.5);

  const kickHit = isCalmSection ? 0 : hitEnvelope(currentTime, beatMap.kickTimes, 0.24);
  const snareHit = isCalmSection ? 0 : hitEnvelope(currentTime, beatMap.snareTimes, 0.18);
  const dropDelta = currentTime - beatMap.dropTime;
  const redropDelta = seg.punchKind === 'redrop' ? localTime : 99;
  const dropHit = Math.max(
    dropDelta >= 0 && dropDelta < 0.72 ? Math.pow(1 - dropDelta / 0.72, 2.0) : 0,
    redropDelta >= 0 && redropDelta < 0.55 ? Math.pow(1 - redropDelta / 0.55, 2.0) * 0.88 : 0
  );

  const intensity = (settings.intensity / 100) * (isCalmSection ? 0.32 : 1);
  const isAfterDrop = currentTime >= beatMap.dropTime;

  renderShot(cCtx, tile, tCtx, width, height, seg, localTime, kickHit, dropHit, settings, clips);

  const transDur = Math.min(seg.transitionDuration, (seg.end - seg.start) * 0.65);
  const inTransition = Boolean(prevSeg && localTime < transDur && transDur > 0.04);
  const tRaw = inTransition ? Math.max(0, Math.min(1, localTime / transDur)) : 1;
  const tEase = easeOutExpo(tRaw);
  const tBack = easeOutBack(tRaw);

  if (inTransition && prevSeg) {
    renderShot(
      pCtx,
      tile,
      tCtx,
      width,
      height,
      prevSeg,
      Math.max(0, prevSeg.end - prevSeg.start - 0.01),
      0,
      0,
      settings,
      clips
    );
  }

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#070709';
  ctx.fillRect(0, 0, width, height);

  const bwPunch = seg.fxAccent === 'bw-punch' && (kickHit > 0.25 || localTime < 0.13);
  const invertImpact =
    (seg.transition === 'impact-invert' && localTime < 0.06) ||
    (settings.negativeFrame && dropDelta >= 0 && dropDelta < 0.05);

  const baseFilter = buildFilterString(settings, dropHit, kickHit, bwPunch);
  ctx.filter = invertImpact ? `${baseFilter} invert(1) contrast(1.45)` : baseFilter;

  // --- PRO AE MULTI-SHOT TRANSITIONS ---
  if (inTransition && prevSeg && seg.transition === 'cross-dissolve') {
    ctx.drawImage(prev, 0, 0);
    ctx.save();
    ctx.globalAlpha = easeInOutCubic(tRaw);
    ctx.drawImage(curr, 0, 0);
    ctx.restore();
  } else if (inTransition && prevSeg && seg.transition === 'slide-reveal') {
    const horiz = seg.index % 2 === 0;
    ctx.drawImage(prev, 0, 0);
    ctx.save();
    ctx.beginPath();
    if (horiz) {
      ctx.rect(0, 0, width * tEase, height);
    } else {
      ctx.rect(0, 0, width, height * tEase);
    }
    ctx.clip();
    ctx.drawImage(curr, 0, 0);
    ctx.restore();
  } else if (inTransition && prevSeg && seg.transition === 'wipe-split') {
    const half = (width / 2) * tEase;
    ctx.drawImage(prev, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(width / 2 - half, 0, half * 2, height);
    ctx.clip();
    ctx.drawImage(curr, 0, 0);
    ctx.restore();
  } else if (inTransition && prevSeg && seg.transition === 'film-burn') {
    ctx.drawImage(tRaw < 0.45 ? prev : curr, 0, 0);
    const burnEnv = Math.sin(tRaw * Math.PI);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const burnGrad = ctx.createRadialGradient(
      width * (0.2 + tRaw * 0.6),
      height * 0.35,
      width * 0.04,
      width * 0.5,
      height * 0.5,
      width * 0.85
    );
    burnGrad.addColorStop(0, `rgba(255, 220, 140, ${(burnEnv * 0.92).toFixed(3)})`);
    burnGrad.addColorStop(0.45, `rgba(255, 92, 24, ${(burnEnv * 0.78).toFixed(3)})`);
    burnGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = burnGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (
    inTransition &&
    prevSeg &&
    (seg.transition === 'whip-left' || seg.transition === 'whip-right' || seg.transition === 'whip-up')
  ) {
    const dirX = seg.transition === 'whip-left' ? -1 : seg.transition === 'whip-right' ? 1 : 0;
    const dirY = seg.transition === 'whip-up' ? -1 : 0;
    const samples = 8;
    for (let s = samples; s >= 0; s--) {
      const lag = s * 0.028 * (1 - tRaw);
      const pos = Math.max(0, tBack - lag);
      ctx.save();
      ctx.globalAlpha = s === 0 ? 1 : 0.16;
      ctx.drawImage(prev, dirX * width * pos, dirY * height * pos);
      ctx.drawImage(curr, dirX * width * (pos - 1), dirY * height * (pos - 1));
      ctx.restore();
    }
  } else if (inTransition && prevSeg && (seg.transition === 'zoom-in' || seg.transition === 'zoom-out')) {
    const zoomIn = seg.transition === 'zoom-in';
    const prevScale = zoomIn ? 1 + tEase * 1.1 : Math.max(0.68, 1 - tEase * 0.32);
    const currScale = zoomIn ? 0.65 + tEase * 0.35 : 1.65 - tEase * 0.65;

    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - tEase * 1.15);
    drawWithMotionTile(ctx, prev, width, height, 0, 0, prevScale, 0);
    ctx.restore();

    const blurAmt = (1 - tRaw) * 0.13;
    for (let b = 3; b >= 0; b--) {
      ctx.save();
      ctx.globalAlpha = b === 0 ? Math.min(1, tEase * 1.4) : 0.22 * (1 - tRaw);
      drawWithMotionTile(ctx, curr, width, height, 0, 0, currScale + b * blurAmt, 0);
      ctx.restore();
    }
  } else if (inTransition && prevSeg && seg.transition === 'spin-snap') {
    const rot = (1 - tEase) * (seg.index % 2 === 0 ? -0.52 : 0.52);
    const sc = 1.0 + (1 - tEase) * 0.14;
    ctx.save();
    ctx.globalAlpha = 0.35 * (1 - tRaw);
    drawWithMotionTile(ctx, curr, width, height, 0, 0, sc + 0.04, rot * 1.35);
    ctx.restore();
    drawWithMotionTile(ctx, curr, width, height, 0, 0, sc, rot);
  } else if (inTransition && prevSeg && seg.transition === 'perspective-flip') {
    const firstHalf = tRaw < 0.48;
    const flipP = firstHalf ? tRaw / 0.48 : (tRaw - 0.48) / 0.52;
    const scaleX = firstHalf
      ? Math.max(0.04, Math.cos(flipP * (Math.PI / 2)))
      : Math.max(0.04, Math.sin(flipP * (Math.PI / 2)));
    const dir = seg.index % 2 === 0 ? 1 : -1;
    const skewY = firstHalf ? flipP * 0.28 * dir : -(1 - flipP) * 0.28 * dir;
    const srcBuf = firstHalf ? prev : curr;

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.transform(scaleX, skewY, 0, 1 + (1 - scaleX) * 0.08, 0, 0);
    ctx.drawImage(srcBuf, -width / 2, -height / 2, width, height);
    ctx.fillStyle = `rgba(0,0,0,${((1 - scaleX) * 0.45).toFixed(3)})`;
    ctx.fillRect(-width / 2, -height / 2, width, height);
    ctx.restore();
  } else if (inTransition && prevSeg && seg.transition === 'glitch-slice') {
    ctx.drawImage(curr, 0, 0);
    const slices = 10;
    for (let i = 0; i < slices; i++) {
      const sy = Math.floor((i / slices) * height);
      const sh = Math.ceil(height / slices);
      const shift = Math.sin(currentTime * 210 + i * 7.3) * width * 0.1 * (1 - tRaw);
      ctx.drawImage(i % 2 === 0 ? prev : curr, 0, sy, width, sh, shift, sy, width, sh);
    }
  } else if (inTransition && prevSeg && seg.transition === 'cross-zoom') {
    // AE S_BlurMoCurves cross-zoom smear: prev zooms into blur while curr snaps back smoothly
    const prevSc = 1 + tEase * 0.85;
    const currSc = 1.48 - tEase * 0.48;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - tEase * 1.1);
    drawWithMotionTile(ctx, prev, width, height, 0, 0, prevSc, (1 - tRaw) * 0.03);
    ctx.restore();
    for (let b = 4; b >= 0; b--) {
      ctx.save();
      ctx.globalAlpha = b === 0 ? Math.min(1, tEase * 1.35) : 0.18 * (1 - tRaw);
      drawWithMotionTile(ctx, curr, width, height, 0, 0, currSc + b * (1 - tRaw) * 0.09, 0);
      ctx.restore();
    }
  } else if (inTransition && prevSeg && seg.transition === 'diagonal-slice') {
    // Angled diagonal blade cut with bright seam flash
    const dir = seg.index % 2 === 0 ? 1 : -1;
    const sweep = -0.35 + tEase * 1.7;
    const xTop = dir > 0 ? width * sweep : width * (1 - sweep);
    const xBot = dir > 0 ? width * (sweep - 0.35) : width * (1 - (sweep - 0.35));
    ctx.drawImage(prev, 0, 0);
    ctx.save();
    ctx.beginPath();
    if (dir > 0) {
      ctx.moveTo(0, 0);
      ctx.lineTo(xTop, 0);
      ctx.lineTo(xBot, height);
      ctx.lineTo(0, height);
    } else {
      ctx.moveTo(width, 0);
      ctx.lineTo(xTop, 0);
      ctx.lineTo(xBot, height);
      ctx.lineTo(width, height);
    }
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(curr, 0, 0);
    ctx.restore();
    if (tRaw < 0.85) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = `rgba(255,255,255,${((1 - tRaw) * 0.72).toFixed(3)})`;
      ctx.lineWidth = Math.max(3, width * 0.008);
      ctx.shadowColor = '#d4ff00';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(xTop, 0);
      ctx.lineTo(xBot, height);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    ctx.drawImage(curr, 0, 0);
  }

  ctx.filter = 'none';

  // --- SIGNATURE AE DEEP GLOW BLOOM ---
  const segArchetype = seg.archetypeId ?? settings.archetypeId;
  const bloomBoost = segArchetype === 'aura-edit' || seg.fxAccent === 'aura-halo' ? 1.38 : 1.0;
  const bloomStrength = (0.14 + kickHit * 0.18 + dropHit * 0.28) * bloomBoost;
  if (bloomStrength > 0.08 && !invertImpact) {
    gCtx.clearRect(0, 0, glow.width, glow.height);
    gCtx.filter = 'brightness(1.42) contrast(1.45) blur(9px)';
    gCtx.drawImage(curr, 0, 0, glow.width, glow.height);
    gCtx.filter = 'none';

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.48, bloomStrength * (0.68 + 0.32 * intensity));
    ctx.drawImage(glow, 0, 0, width, height);
    ctx.restore();
  }

  // --- SUBJECT AURA HALO (Deep Glow radial rim centered on character/object) ---
  if (seg.fxAccent === 'aura-halo') {
    const auraEnv = Math.max(0.32, kickHit * 0.72 + dropHit * 0.95);
    const ax = seg.cropX * width;
    const ay = seg.cropY * height;
    const auraGrad = ctx.createRadialGradient(ax, ay, width * 0.04, ax, ay, width * 0.56);
    const auraColor =
      settings.colorGrade === 'crimson-heat'
        ? `rgba(255, 78, 52, ${(auraEnv * 0.34).toFixed(3)})`
        : `rgba(82, 224, 255, ${(auraEnv * 0.32).toFixed(3)})`;
    auraGrad.addColorStop(0, auraColor);
    auraGrad.addColorStop(0.55, 'rgba(130, 175, 255, 0.08)');
    auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = auraGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // --- ANAMORPHIC HORIZONTAL LENS FLARE STREAK ON DROPS & WARM FLARES ---
  const flareEnv =
    seg.fxAccent === 'warm-flare'
      ? Math.max(0.35, kickHit * 0.75 + dropHit * 0.9)
      : dropHit > 0.15
        ? dropHit
        : 0;
  if (flareEnv > 0.1) {
    const fy = height * seg.cropY;
    const flareGrad = ctx.createLinearGradient(0, fy, width, fy);
    const flareColor =
      settings.colorGrade === 'crimson-heat' || settings.colorGrade === 'film-amber'
        ? `rgba(255, 145, 75, ${(flareEnv * 0.42).toFixed(3)})`
        : `rgba(110, 225, 255, ${(flareEnv * 0.38).toFixed(3)})`;
    flareGrad.addColorStop(0, 'rgba(0,0,0,0)');
    flareGrad.addColorStop(0.5, flareColor);
    flareGrad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = flareGrad;
    ctx.fillRect(0, fy - height * 0.03, width, height * 0.06);
    ctx.restore();
  }

  // 1. Outward Clone Ghost Echo Burst
  if (seg.fxAccent === 'echo-ghost' && (kickHit > 0.12 || dropHit > 0.08 || localTime < 0.22)) {
    const env = Math.max(kickHit, dropHit, localTime < 0.22 ? 1 - localTime / 0.22 : 0);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let g = 1; g <= 2; g++) {
      const gs = 1 + g * 0.085 * env * (0.65 + 0.35 * intensity);
      ctx.globalAlpha = (0.34 / g) * env;
      drawWithMotionTile(ctx, curr, width, height, 0, 0, gs, 0);
    }
    ctx.restore();
  }

  // 2. RGB Chromatic Split + Sapphire S_WarpChroma Outer-Edge Radial Dispersion on Drops
  const rgbStrength =
    (seg.fxAccent === 'chromatic-burst' ? 1.45 : 1) *
    (settings.rgbSplit / 100) *
    intensity *
    (kickHit * 11 + dropHit * 24 + (settings.vhsWarp / 100) * 3.5);
  if (rgbStrength > 1.4) {
    const off = rgbStrength * (width / 720);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.4, 0.14 + kickHit * 0.15 + dropHit * 0.18);
    ctx.drawImage(curr, -off, 0);
    ctx.fillStyle = 'rgba(255, 25, 65, 0.14)';
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = Math.min(0.36, 0.1 + kickHit * 0.13 + dropHit * 0.15);
    ctx.drawImage(curr, off, 0);
    ctx.restore();
  }
  if (dropHit > 0.18 && (settings.rgbSplit > 12 || seg.fxAccent === 'chromatic-burst')) {
    const warpAmt = 1 + dropHit * 0.045 * (0.4 + 0.6 * (settings.rgbSplit / 100));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.26, dropHit * 0.28);
    ctx.translate(width / 2, height / 2);
    ctx.scale(warpAmt, warpAmt);
    ctx.drawImage(curr, -width / 2, -height / 2, width, height);
    ctx.restore();
  }

  // 3. Radial Speed Lines
  if (seg.fxAccent === 'speed-lines' && (kickHit > 0.18 || dropHit > 0.08)) {
    ctx.save();
    ctx.translate(width / 2, height / 2);
    const alpha = Math.min(0.4, kickHit * 0.22 + dropHit * 0.32);
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2;
    const rays = 24;
    for (let i = 0; i < rays; i++) {
      const ang = (i / rays) * Math.PI * 2 + Math.floor(currentTime * 15) * 0.17;
      const r0 = Math.min(width, height) * (0.34 + (i % 3) * 0.05);
      const r1 = Math.max(width, height) * 0.82;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
      ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Manga / Halftone dot punch (edges only so character face stays crystal clear!)
  if (seg.fxAccent === 'halftone' && kickHit > 0.22) {
    ctx.save();
    ctx.globalAlpha = kickHit * 0.22;
    ctx.fillStyle = '#070709';
    const step = Math.max(8, Math.round(width / 72));
    for (let y = 0; y < height; y += step) {
      for (let x = ((y / step) % 2) * (step / 2); x < width; x += step) {
        const edge = Math.hypot((x - width / 2) / width, (y - height / 2) / height);
        if (edge > 0.34) {
          ctx.beginPath();
          ctx.arc(x, y, (step * 0.22) * Math.min(1, edge * 1.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  // 5. Warm Film-Burn Corner Light Leak
  if (seg.fxAccent === 'film-burn') {
    const leakEnv = Math.max(0.28, kickHit * 0.68 + dropHit * 0.85);
    const lx = seg.index % 2 === 0 ? width * 0.12 : width * 0.88;
    const ly = height * 0.18;
    const leak = ctx.createRadialGradient(lx, ly, 4, lx, ly, width * 0.62);
    leak.addColorStop(0, `rgba(255, 195, 110, ${(leakEnv * 0.42).toFixed(3)})`);
    leak.addColorStop(0.5, `rgba(255, 82, 24, ${(leakEnv * 0.24).toFixed(3)})`);
    leak.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 6. Neon Pulse Rim Aura
  if (seg.fxAccent === 'neon-rim') {
    const neonEnv = Math.max(0.3, kickHit * 0.72 + dropHit * 0.88);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.lineWidth = Math.max(4, Math.round(width * 0.012));
    ctx.strokeStyle =
      seg.index % 2 === 0
        ? `rgba(0, 232, 255, ${(neonEnv * 0.55).toFixed(3)})`
        : `rgba(212, 255, 0, ${(neonEnv * 0.55).toFixed(3)})`;
    ctx.shadowColor = seg.index % 2 === 0 ? 'rgba(0, 232, 255, 0.85)' : 'rgba(212, 255, 0, 0.85)';
    ctx.shadowBlur = 24;
    ctx.strokeRect(8, 8, width - 16, height - 16);
    ctx.restore();
  }

  // 7. Authentic VHS Camcorder OSD stamp (when vhs-osd accent active)
  if (seg.fxAccent === 'vhs-osd') {
    const padX = Math.round(width * 0.06);
    const padY = Math.round(height * 0.075);
    const fontSz = Math.max(12, Math.round(width * 0.032));
    const sec = Math.floor(currentTime);
    const fr = Math.floor((currentTime % 1) * 30);
    const tc = `PLAY  00:${String(sec).padStart(2, '0')}:${String(fr).padStart(2, '0')}`;
    ctx.save();
    ctx.font = `700 ${fontSz}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 4;
    ctx.fillText(tc, padX, padY);
    if (Math.floor(currentTime * 2) % 2 === 0) {
      ctx.fillStyle = '#ff4d2e';
      ctx.beginPath();
      ctx.arc(width - padX - fontSz * 2.4, padY - fontSz * 0.32, fontSz * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.fillText('SP', width - padX - fontSz * 1.6, padY);
    ctx.restore();
  }

  // Color grade subtle wash
  const washAlpha = (settings.gradeStrength / 100) * 0.18;
  if (washAlpha > 0.01 && !bwPunch) {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle =
      settings.colorGrade === 'obsidian-teal'
        ? `rgba(14, 148, 168, ${washAlpha.toFixed(3)})`
        : settings.colorGrade === 'crimson-heat'
          ? `rgba(255, 62, 30, ${(washAlpha * 1.1).toFixed(3)})`
          : settings.colorGrade === 'vhs-fade'
            ? `rgba(138, 86, 172, ${(washAlpha * 0.9).toFixed(3)})`
            : settings.colorGrade === 'cyan-void'
              ? `rgba(38, 196, 218, ${washAlpha.toFixed(3)})`
              : settings.colorGrade === 'film-amber'
                ? `rgba(235, 162, 60, ${washAlpha.toFixed(3)})`
                : `rgba(255, 255, 255, ${(washAlpha * 0.2).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // VHS scanlines & tracking bars
  if (settings.vhsWarp > 5) {
    const vhs = settings.vhsWarp / 100;
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.18 * vhs).toFixed(3)})`;
    const step = Math.max(3, Math.floor(height / 140));
    for (let y = 0; y < height; y += step) {
      ctx.fillRect(0, y, width, 1);
    }
    if (kickHit > 0.35 || dropHit > 0.1) {
      for (let i = 0; i < Math.floor(2 + vhs * 3); i++) {
        const by = (((currentTime * 210 + i * 173.3) % height) + height) % height;
        const bh = 8 + (i % 3) * 14 * vhs;
        const shift = Math.sin(currentTime * 130 + i * 9) * 18 * vhs * (width / 720);
        ctx.drawImage(curr, 0, by, width, bh, shift, by, width, bh);
      }
    }
    ctx.restore();
  }

  // Film grain
  if (settings.grain > 4) {
    const tex = ensureGrainTexture();
    ctx.save();
    ctx.globalAlpha = (settings.grain / 100) * 0.5;
    const gx = Math.floor(Math.random() * 64);
    const gy = Math.floor(Math.random() * 64);
    const pattern = ctx.createPattern(tex, 'repeat');
    if (pattern) {
      ctx.translate(-gx, -gy);
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, width + 64, height + 64);
    }
    ctx.restore();
  }

  // Ambient floating bokeh dust / ember sparks for cinematic depth
  if (settings.particles > 4) {
    const pStrength = settings.particles / 100;
    const count = Math.round(12 + pStrength * 22);
    const isWarm = settings.colorGrade === 'crimson-heat' || settings.colorGrade === 'film-amber';
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < count; i++) {
      const seedA = (i * 0.6180339887) % 1;
      const seedB = (i * 0.3819660113) % 1;
      const speed = 0.08 + (i % 5) * 0.035;
      const px = ((seedA + currentTime * speed * (i % 2 === 0 ? 1 : -0.6)) % 1 + 1) % 1;
      const py = ((seedB - currentTime * speed * 1.4) % 1 + 1) % 1;
      const radius = (1.1 + (i % 3) * 0.9 + kickHit * 0.9) * (width / 720);
      const alpha = (0.16 + (i % 4) * 0.07 + dropHit * 0.2) * pStrength;
      ctx.fillStyle = isWarm
        ? `rgba(255, 196, 120, ${Math.min(0.65, alpha).toFixed(3)})`
        : `rgba(190, 240, 255, ${Math.min(0.65, alpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px * width, py * height, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Pre-drop Heartbeat Tension Pull + Cinematic Vignette
  const preDropTension =
    !isAfterDrop && dropDelta > -1.4 && dropDelta < -0.045
      ? Math.pow(1 - Math.abs(dropDelta) / 1.4, 1.5)
      : 0;
  ctx.save();
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * (0.34 - preDropTension * 0.08),
    width / 2,
    height / 2,
    Math.max(width, height) * 0.78
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, `rgba(0,0,0,${(0.4 + (isAfterDrop ? 0.08 : preDropTension * 0.28)).toFixed(2)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // Pre-drop & Pre-Redrop exposure dip + 45ms pitch-black breath right before bass hits!
  const redropCountdown = nextSeg?.punchKind === 'redrop' ? currentTime - seg.end : -99;
  const preDropDip =
    (dropDelta >= -0.14 && dropDelta < -0.045) ||
    (redropCountdown >= -0.12 && redropCountdown < -0.04);
  const preDropBlackout =
    (dropDelta >= -0.045 && dropDelta < -0.004) ||
    (redropCountdown >= -0.04 && redropCountdown < -0.002);
  if (preDropDip) {
    const d = dropDelta >= -0.14 ? dropDelta : redropCountdown;
    const dipA = Math.max(0, Math.min(0.42, ((d + 0.14) / 0.095) * 0.42));
    ctx.fillStyle = `rgba(0,0,0,${dipA.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  } else if (preDropBlackout || (seg.transition === 'shutter-blink' && localTime < 0.11)) {
    const blinkA = preDropBlackout ? 0.94 : Math.pow(1 - localTime / 0.11, 1.5) * 0.94;
    ctx.fillStyle = `rgba(0,0,0,${blinkA.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  // White Exposure Flash Pop (suppressed during calm sections so calm laughs breathe cleanly)
  const transFlash = !isCalmSection && seg.transition === 'flash-white' && localTime < 0.15 ? (1 - localTime / 0.15) * 0.72 : 0;
  const flashAlpha = isCalmSection
    ? 0
    : Math.min(
        0.85,
        Math.max(
          transFlash,
          (settings.flash / 100) * intensity * (dropHit * 0.62 + snareHit * 0.2 + (isAfterDrop ? kickHit * 0.08 : 0))
        )
      );
  if (flashAlpha > 0.02) {
    ctx.fillStyle =
      settings.colorGrade === 'crimson-heat'
        ? `rgba(255, 215, 200, ${flashAlpha.toFixed(3)})`
        : `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  // --- PRE-DROP ONLY: MILLISECOND-SYNCED SONG LYRICS (never during or after drop!) ---
  const isStrictlyPreDrop = currentTime < beatMap.dropTime - 0.04;
  const customHookTrimmed = settings.impactText.trim();
  const activeLyric =
    isStrictlyPreDrop &&
    settings.syncLyrics &&
    !customHookTrimmed &&
    beatMap.lyrics &&
    beatMap.lyrics.length > 0
      ? beatMap.lyrics.find((l) => currentTime >= l.start && currentTime <= l.end)
      : undefined;

  // Helper: composite foreground subject cutout OVER giant headline text when Text-Behind-Subject is enabled
  const activeClipForMask = clips[((seg.clipIndex % clips.length) + clips.length) % clips.length];
  const maskBox = activeClipForMask?.subjectBox ?? { cx: seg.cropX, cy: seg.cropY, w: 0.5, h: 0.62 };
  const useTextBehind =
    settings.textBehindSubject &&
    isStrictlyPreDrop &&
    !invertImpact &&
    (Boolean(activeLyric) || seg.overlayStyle === 'quote-stack' || seg.overlayStyle === 'word-pop');
  const fgBehindMask = useTextBehind
    ? buildLiveForegroundCutout(curr, maskBox, width, height)
    : null;

  if (activeLyric) {
    const lyricElapsed = Math.max(0, currentTime - activeLyric.start);
    const lyricDur = Math.max(0.16, activeLyric.end - activeLyric.start);
    const enterP = Math.min(1, lyricElapsed / Math.min(0.1, lyricDur * 0.32));
    const exitP =
      lyricElapsed > lyricDur - 0.06
        ? Math.max(0, (lyricDur - lyricElapsed) / 0.06)
        : 1;
    const popScale = 1.22 - 0.22 * easeOutExpo(enterP);
    const isCenterLyric = segArchetype === 'aura-edit' || segArchetype === 'velocity-twixtor' || segArchetype === 'jedag-jedug';
    const fontSize = Math.round(
      Math.max(24, Math.min(width, height) * (isCenterLyric ? 0.1 : 0.074))
    );
    const ly = isCenterLyric ? height * 0.46 : height * 0.78;

    ctx.save();
    ctx.globalAlpha = Math.min(1, enterP * 3) * exitP;
    ctx.translate(width / 2, ly);
    ctx.scale(popScale, popScale);
    ctx.font = `900 ${fontSize}px "Archivo", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.88)';
    ctx.shadowBlur = 18;
    ctx.lineWidth = Math.max(3, fontSize * 0.09);
    ctx.strokeStyle = '#070709';
    const lyricText = activeLyric.text.toUpperCase();
    ctx.strokeText(lyricText, 0, 0, width * 0.9);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(lyricText, 0, 0, width * 0.9);
    ctx.restore();

    if (fgBehindMask && isCenterLyric) {
      ctx.save();
      ctx.globalAlpha = 0.95;
      ctx.drawImage(fgBehindMask, 0, 0, width, height);
      ctx.restore();
    }
  }

  // --- PRE-DROP ONLY: CHOREOGRAPHED EDIT-TYPE HOOKS & TEXT ---
  if (isStrictlyPreDrop && !activeLyric && seg.overlayText && seg.overlayStyle) {
    const segDur = Math.max(0.14, seg.end - seg.start);
    const enterP = Math.min(1, localTime / Math.min(0.14, segDur * 0.4));
    const popScale = 1.24 - 0.24 * easeOutExpo(enterP);

    if (seg.overlayStyle === 'quote-stack') {
      // Moody dimmed backdrop for pre-drop quote intro ("AURA = ∞", "WHO IS THE BEST?")
      ctx.save();
      ctx.fillStyle = 'rgba(5, 5, 9, 0.36)';
      ctx.fillRect(0, 0, width, height);

      const fontSize = Math.round(Math.max(26, Math.min(width, height) * 0.096));
      ctx.translate(width / 2, height * 0.44);
      ctx.scale(popScale, popScale);
      ctx.font = `900 ${fontSize}px "Archivo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 18;
      ctx.lineWidth = Math.max(2, fontSize * 0.08);
      ctx.strokeStyle = 'rgba(0,0,0,0.82)';
      ctx.strokeText(seg.overlayText, 0, 0, width * 0.9);
      ctx.fillStyle = seg.punchKind === 'fakeout' ? '#d4ff00' : '#ffffff';
      ctx.fillText(seg.overlayText, 0, 0, width * 0.9);
      if (seg.punchKind === 'fakeout') {
        const barW = Math.min(width * 0.56, ctx.measureText(seg.overlayText).width * 0.72);
        ctx.fillStyle = '#d4ff00';
        ctx.fillRect(-barW / 2, fontSize * 0.62, barW, Math.max(3, fontSize * 0.08));
      }
      ctx.restore();

      if (fgBehindMask) {
        ctx.save();
        ctx.globalAlpha = 0.96;
        ctx.drawImage(fgBehindMask, 0, 0, width, height);
        ctx.restore();
      }
    } else if (seg.overlayStyle === 'word-pop') {
      const wordScale = 1.42 - 0.42 * easeOutExpo(enterP);
      const fontSize = Math.round(Math.max(30, Math.min(width, height) * 0.13));
      ctx.save();
      ctx.translate(width / 2, height * 0.47);
      ctx.scale(wordScale, wordScale);
      ctx.font = `900 ${fontSize}px "Archivo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.82)';
      ctx.shadowBlur = 22;
      ctx.lineWidth = Math.max(3, fontSize * 0.08);
      ctx.strokeStyle = '#070709';
      ctx.strokeText(seg.overlayText, 0, 0, width * 0.88);
      ctx.fillStyle = seg.punchKind === 'drop' ? '#d4ff00' : '#ffffff';
      ctx.fillText(seg.overlayText, 0, 0, width * 0.88);
      ctx.restore();

      if (fgBehindMask) {
        ctx.save();
        ctx.globalAlpha = 0.95;
        ctx.drawImage(fgBehindMask, 0, 0, width, height);
        ctx.restore();
      }
    } else if (seg.overlayStyle === 'vs-badge') {
      const isCenterVS = seg.overlayText === 'VS' || seg.overlayText === 'FIGHT';
      const vsScale = 1.55 - 0.55 * easeOutExpo(enterP);
      const fontSize = Math.round(
        Math.max(28, Math.min(width, height) * (isCenterVS ? 0.16 : 0.11))
      );
      ctx.save();
      if (isCenterVS) {
        ctx.fillStyle = 'rgba(7, 7, 10, 0.36)';
        ctx.fillRect(0, 0, width, height);
        ctx.translate(width / 2, height / 2);
      } else {
        ctx.translate(width / 2, height * 0.78);
      }
      ctx.scale(vsScale, vsScale);
      ctx.font = `900 ${fontSize}px "Archivo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(255, 60, 30, 0.7)';
      ctx.shadowBlur = 24;
      ctx.lineWidth = Math.max(3, fontSize * 0.09);
      ctx.strokeStyle = '#070709';
      ctx.strokeText(seg.overlayText, 0, 0, width * 0.85);
      ctx.fillStyle = seg.overlayText === 'VS' ? '#ff4d2e' : '#ffffff';
      ctx.fillText(seg.overlayText, 0, 0, width * 0.85);
      ctx.restore();
    } else if (seg.overlayStyle === 'manga-card') {
      // Crisp comic ink panel frame + bold caption box
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(4, Math.round(width * 0.014));
      ctx.strokeRect(10, 10, width - 20, height - 20);

      const fontSize = Math.round(Math.max(20, Math.min(width, height) * 0.068));
      ctx.font = `900 ${fontSize}px "Archivo", sans-serif`;
      const textW = Math.min(width * 0.82, ctx.measureText(seg.overlayText).width + 32);
      const boxH = fontSize * 1.65;
      const bx = (width - textW) / 2;
      const by = height * 0.74 - boxH / 2;

      ctx.fillStyle = '#070709';
      ctx.fillRect(bx, by, textW, boxH);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, textW, boxH);

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(seg.overlayText, width / 2, height * 0.74, textW - 18);
      ctx.restore();
    } else if (seg.overlayStyle === 'vhs-boot' && localTime < 0.75) {
      const fadeOut = Math.max(0, 1 - localTime / 0.75);
      ctx.save();
      ctx.globalAlpha = fadeOut * 0.88;
      ctx.fillStyle = '#091a7a';
      ctx.fillRect(0, 0, width, height);
      const fontSize = Math.max(18, Math.round(width * 0.055));
      ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(seg.overlayText, Math.round(width * 0.08), Math.round(height * 0.16));
      ctx.restore();
    }
  }

  // 1v1 Rivals corner HUD badge during drop clash cuts
  if (segArchetype === '1v1-rivals' && isAfterDrop) {
    const tag = seg.clipIndex % 2 === 0 ? 'P1' : 'P2';
    const fontSz = Math.max(13, Math.round(width * 0.036));
    const padX = Math.round(width * 0.055);
    const padY = Math.round(height * (settings.letterbox ? 0.125 : 0.06));
    ctx.save();
    ctx.font = `900 ${fontSz}px "JetBrains Mono", monospace`;
    ctx.fillStyle = seg.clipIndex % 2 === 0 ? '#d4ff00' : '#ff4d2e';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 8;
    ctx.fillText(tag, padX, padY);
    ctx.restore();
  }

  // Optional custom drop title overlay when toggled ON manually in Inspector
  const trimmedText = settings.impactText.trim();
  if (settings.showImpactText && trimmedText && !seg.overlayText && dropDelta >= -0.02 && dropDelta < 1.9) {
    const enterP = Math.min(1, Math.max(0, dropDelta / 0.12));
    const exitP = dropDelta > 1.35 ? Math.max(0, 1 - (dropDelta - 1.35) / 0.55) : 1;
    const textScale = 1.75 - 0.75 * easeOutExpo(enterP) + kickHit * 0.06;
    const fontSize = Math.round(Math.max(26, Math.min(width, height) * 0.11));
    ctx.save();
    ctx.globalAlpha = exitP * Math.min(1, enterP * 3);
    ctx.translate(width / 2, height / 2);
    ctx.scale(textScale, textScale);
    ctx.font = `800 ${fontSize}px "Archivo", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(trimmedText.toUpperCase(), 0, 0);
    ctx.restore();
  }

  // --- SIGNATURE PER-ARCHETYPE IDENTITY LAYER ---
  // Gives each of the 8 Edit Types an unmistakable look at a single glance.
  if (isAfterDrop && !isCalmSection) {
    if (segArchetype === 'impact-frame') {
      // Bold white comic/manga ink inner border + stark high-contrast ink vignette
      const borderW = Math.max(4, Math.round(width * 0.015));
      ctx.save();
      ctx.strokeStyle = kickHit > 0.35 ? '#070709' : '#f4f4f6';
      ctx.lineWidth = borderW;
      ctx.strokeRect(borderW * 0.8, borderW * 0.8, width - borderW * 1.6, height - borderW * 1.6);
      // Heavy diagonal manga speed bursts around edges
      ctx.strokeStyle = `rgba(255,255,255,${(0.28 + kickHit * 0.45).toFixed(2)})`;
      ctx.lineWidth = Math.max(2, width * 0.005);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + Math.floor(currentTime * 12) * 0.23;
        const r0 = Math.min(width, height) * (0.36 + (i % 3) * 0.05);
        const r1 = Math.max(width, height) * 0.78;
        ctx.beginPath();
        ctx.moveTo(width / 2 + Math.cos(a) * r0, height / 2 + Math.sin(a) * r0);
        ctx.lineTo(width / 2 + Math.cos(a) * r1, height / 2 + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();
    } else if (segArchetype === 'jedag-jedug') {
      // Signature Indonesian/Brazilian JJ dual-tone electric pulse frame & kick bounce ring
      const pulse = Math.max(0.25, kickHit * 0.95 + dropHit);
      const col = seg.index % 2 === 0 ? `rgba(0, 168, 255, ${(pulse * 0.78).toFixed(2)})` : `rgba(212, 255, 0, ${(pulse * 0.78).toFixed(2)})`;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(5, Math.round(width * 0.018 * pulse));
      ctx.shadowColor = col;
      ctx.shadowBlur = 24;
      ctx.strokeRect(4, 4, width - 8, height - 8);
      if (kickHit > 0.28) {
        const ringR = Math.min(width, height) * (0.22 + (1 - kickHit) * 0.36);
        ctx.lineWidth = Math.max(2, width * 0.006);
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (segArchetype === 'velocity-twixtor') {
      // Liquid Twixtor directional shutter streak trails + crisp cool shutter bars
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.22 + kickHit * 0.24;
      const streak = Math.round(width * 0.045 * (0.35 + kickHit));
      ctx.drawImage(curr, -streak, 0);
      ctx.drawImage(curr, streak, 0);
      // Sleek corner viewfinder tick marks (classic AMV velocity edit framing)
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#6fe3ff';
      ctx.lineWidth = Math.max(1.5, width * 0.003);
      const m = Math.round(width * 0.055);
      const tick = Math.round(width * 0.045);
      ctx.beginPath();
      ctx.moveTo(m, m + tick); ctx.lineTo(m, m); ctx.lineTo(m + tick, m);
      ctx.moveTo(width - m - tick, m); ctx.lineTo(width - m, m); ctx.lineTo(width - m, m + tick);
      ctx.moveTo(m, height - m - tick); ctx.lineTo(m, height - m); ctx.lineTo(m + tick, height - m);
      ctx.moveTo(width - m - tick, height - m); ctx.lineTo(width - m, height - m); ctx.lineTo(width - m, height - m - tick);
      ctx.stroke();
      ctx.restore();
    } else if (segArchetype === 'ae-flow') {
      // Silky After Effects golden amber film burn glow + soft film sprocket edge lines
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const warmSweep = (Math.sin(currentTime * 1.9) * 0.5 + 0.5);
      const lg = ctx.createLinearGradient(0, 0, width, height);
      lg.addColorStop(0, `rgba(255, 165, 70, ${(0.18 + warmSweep * 0.18).toFixed(2)})`);
      lg.addColorStop(0.5, 'rgba(255, 110, 40, 0.02)');
      lg.addColorStop(1, `rgba(255, 210, 120, ${(0.12 + (1 - warmSweep) * 0.2).toFixed(2)})`);
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 232, 195, 0.28)';
      ctx.lineWidth = Math.max(1.5, width * 0.0025);
      ctx.strokeRect(width * 0.035, height * 0.035, width * 0.93, height * 0.93);
      ctx.restore();
    } else if (segArchetype === '3d-parallax') {
      // Crisp floating 3D depth card edge highlight + sweeping glass sheen
      const tiltX = Math.sin(currentTime * 2.1) * width * 0.03;
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 220, 255, 0.32)';
      ctx.lineWidth = Math.max(1.5, width * 0.003);
      ctx.strokeRect(width * 0.06, height * 0.08, width * 0.88, height * 0.84);
      const sheen = ctx.createLinearGradient(width * 0.06 + tiltX, 0, width * 0.45 + tiltX, height);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, 'rgba(160,235,255,0.09)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = sheen;
      ctx.fillRect(width * 0.06, height * 0.08, width * 0.88, height * 0.84);
      ctx.restore();
    } else if (segArchetype === 'freeze-frame') {
      // Crisp white polaroid flash border on freeze pops
      if (seg.shotType === 'freeze-pop' || kickHit > 0.25) {
        const alpha = Math.min(0.85, 0.28 + kickHit * 0.52);
        ctx.save();
        ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        ctx.lineWidth = Math.max(4, Math.round(width * 0.014));
        ctx.strokeRect(width * 0.02, height * 0.02, width * 0.96, height * 0.96);
        ctx.restore();
      }
    } else if (segArchetype === 'aura-edit') {
      // Deep atmospheric edge darkness + subtle electric/cyan halo sweep centered high
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const ax = seg.cropX * width;
      const ay = seg.cropY * height;
      const halo = ctx.createRadialGradient(ax, ay, width * 0.02, ax, ay, width * 0.65);
      halo.addColorStop(0, `rgba(0, 168, 255, ${(0.18 + kickHit * 0.26).toFixed(2)})`);
      halo.addColorStop(0.45, 'rgba(0, 110, 210, 0.08)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    } else if (segArchetype === '1v1-rivals') {
      // Versus Clash dual side edge bars (Electric Blue P1 left vs Crimson Red P2 right)
      const barW = Math.max(5, Math.round(width * 0.014));
      ctx.save();
      ctx.fillStyle = seg.clipIndex % 2 === 0 ? '#00a8ff' : 'rgba(0, 168, 255, 0.35)';
      ctx.fillRect(0, 0, barW, height);
      ctx.fillStyle = seg.clipIndex % 2 === 1 ? '#ff3b30' : 'rgba(255, 59, 48, 0.35)';
      ctx.fillRect(width - barW, 0, barW, height);
      // Bottom beat-reactive power bar
      const meterW = width * 0.56;
      const mx = (width - meterW) / 2;
      const my = height * (settings.letterbox ? 0.875 : 0.93);
      const mh = Math.max(4, Math.round(height * 0.007));
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(mx, my, meterW, mh);
      const p1Fill = Math.max(0.25, Math.min(0.75, 0.5 + (seg.clipIndex % 2 === 0 ? 1 : -1) * (0.12 + kickHit * 0.14)));
      ctx.fillStyle = '#00a8ff';
      ctx.fillRect(mx, my, meterW * p1Fill, mh);
      ctx.fillStyle = '#ff3b30';
      ctx.fillRect(mx + meterW * p1Fill, my, meterW * (1 - p1Fill), mh);
      ctx.restore();
    }
  }

  // Cinema Letterbox bars
  if (settings.letterbox) {
    const barH = Math.round(height * (isAfterDrop ? 0.095 : 0.072));
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);
  }

  // --- DOM[E]DIT Watermark (shown for Free users, completely removed for PREMIUM) ---
  if (state.showWatermark) {
    const wmFont = Math.max(12, Math.round(Math.min(width, height) * 0.032));
    const letterbar = settings.letterbox ? Math.round(height * (isAfterDrop ? 0.095 : 0.072)) : 0;
    const rightPad = Math.round(width * 0.04);
    const botPad = letterbar + Math.round(height * 0.025);
    const y = height - botPad;
    const iconImg = getWatermarkIcon();

    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.font = `300 ${wmFont}px "Outfit", "DM Sans", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0,0,0,0.72)';
    ctx.shadowBlur = 6;

    const wDOM = ctx.measureText('DOM').width;
    const wDIT = ctx.measureText('DIT').width;
    const iconH = wmFont * 0.84;
    const iconW = iconImg ? iconH * (iconImg.naturalWidth / Math.max(1, iconImg.naturalHeight)) : wmFont * 0.56;
    const gap = wmFont * 0.14;
    const totalW = wDOM + gap + iconW + gap + wDIT;
    let cursorX = width - rightPad - totalW;

    ctx.fillStyle = '#ffffff';
    ctx.fillText('DOM', cursorX, y);
    cursorX += wDOM + gap;

    if (iconImg) {
      ctx.drawImage(iconImg, cursorX, y - iconH / 2, iconW, iconH);
    } else {
      ctx.fillStyle = '#00a8ff';
      ctx.fillText('E', cursorX, y);
    }
    cursorX += iconW + gap;

    ctx.fillStyle = '#00a8ff';
    ctx.fillText('DIT', cursorX, y);
    ctx.restore();
  }

  ctx.restore();
}
