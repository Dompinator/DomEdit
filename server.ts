import 'dotenv/config';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface FrameInput {
  clipIndex: number;
  clipType: 'video' | 'image';
  mimeType: string;
  data: string;
}

interface LyricSegmentOut {
  start: number;
  end: number;
  text: string;
}

// Verified Creative Commons / non-copyright audio tracks from Internet Archive (Jamendo CC catalog)
const LIBRARY_AUDIO_SOURCES: Record<string, string> = {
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
};

const LOCAL_AUDIO_FILES: Record<string, string> = {
  'escape-this-world': path.join(__dirname, 'public', 'assets', 'aistudio', 'Escape_This_World__2__5a815b8c.mp3'),
  'summer-paradise': path.join(__dirname, 'public', 'assets', 'aistudio', 'Summer_Paradise_7c7efbbe.mp3'),
};

const audioBufferCache = new Map<string, Buffer>();
const audioInFlight = new Map<string, Promise<Buffer | null>>();
const lyricsCache = new Map<string, { hasVocals: boolean; lyrics: LyricSegmentOut[] }>();

async function fetchLibraryAudioBuffer(id: string): Promise<Buffer | null> {
  const cached = audioBufferCache.get(id);
  if (cached) return cached;

  const existing = audioInFlight.get(id);
  if (existing) return existing;

  const url = LIBRARY_AUDIO_SOURCES[id];
  if (!url) return null;

  const promise = (async () => {
    try {
      const resp = await fetch(url, { redirect: 'follow' });
      if (!resp.ok) {
        console.error(`[/api/library-audio/${id}] HTTP ${resp.status}`);
        return null;
      }
      const arr = await resp.arrayBuffer();
      const buf = Buffer.from(arr);
      if (buf.byteLength > 8192) {
        audioBufferCache.set(id, buf);
        return buf;
      }
      return null;
    } catch (err) {
      console.error(`[/api/library-audio/${id}]`, err instanceof Error ? err.message : err);
      return null;
    } finally {
      audioInFlight.delete(id);
    }
  })();

  audioInFlight.set(id, promise);
  return promise;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Stream & cache verified Creative Commons and user uploaded tracks for browser decoding with zero CORS friction
  app.get('/api/library-audio/:id', async (req, res) => {
    const id = String(req.params.id || '');
    if (LOCAL_AUDIO_FILES[id]) {
      const filePath = LOCAL_AUDIO_FILES[id];
      if (fs.existsSync(filePath)) {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.sendFile(filePath);
      }
    }
    if (!LIBRARY_AUDIO_SOURCES[id]) {
      return res.status(404).json({ error: 'Unknown library track' });
    }
    const buf = await fetchLibraryAudioBuffer(id);
    if (!buf) {
      return res.status(502).json({ error: 'Unable to fetch upstream track' });
    }
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(buf.byteLength));
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buf);
  });

  // Fast timed-lyric extractor strictly for pre-drop vocals (never during drops)
  app.post('/api/transcribe-lyrics', async (req, res) => {
    try {
      const { trackId, audioBase64, mimeType, windowStart, windowDuration, dropTime } = req.body as {
        trackId?: string;
        audioBase64?: string;
        mimeType?: string;
        windowStart?: number;
        windowDuration?: number;
        dropTime?: number;
      };

      const safeStart = Number(windowStart) || 0;
      const safeDur = Math.max(0.8, Math.min(12, Number(windowDuration) || 2.4));
      const maxEndTime = typeof dropTime === 'number' ? Math.max(safeStart + 0.3, dropTime - 0.05) : safeStart + safeDur;
      const cacheKey = trackId ? `${trackId}:pre:${safeStart.toFixed(1)}:${safeDur.toFixed(1)}` : '';

      if (cacheKey && lyricsCache.has(cacheKey)) {
        return res.json(lyricsCache.get(cacheKey));
      }

      if (!process.env.GEMINI_API_KEY || !audioBase64) {
        return res.json({ hasVocals: false, lyrics: [] });
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: 'audio',
            mime_type: mimeType === 'audio/mp3' ? 'audio/mp3' : 'audio/wav',
            data: audioBase64,
          },
          {
            type: 'text',
            text: `Listen carefully to this ${safeDur.toFixed(1)}-second pre-drop music buildup (0.0s to ${safeDur.toFixed(1)}s). Are there audible sung, rapped, spoken vocals, or clear vocal-chop lyrics in ANY language? If it is purely instrumental beats/riser/cowbell with NO clear words or vocal lines, set hasVocals=false and lyrics=[]. Never invent words. If there ARE vocals, set hasVocals=true and split the heard words into snappy 1-3 word subtitle cues with tight startOffset and endOffset (in seconds, 0.0 to ${safeDur.toFixed(1)}). Keep cues brief and rhythmic.`,
          },
        ],
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              hasVocals: { type: 'boolean' },
              lyrics: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    startOffset: { type: 'number', minimum: 0 },
                    endOffset: { type: 'number', minimum: 0 },
                    text: { type: 'string' },
                  },
                  required: ['startOffset', 'endOffset', 'text'],
                },
              },
            },
            required: ['hasVocals', 'lyrics'],
          },
        },
      });

      const raw = (interaction.output_text || '').trim();
      const parsed = raw ? JSON.parse(raw) : { hasVocals: false, lyrics: [] };
      const hasVocals = Boolean(parsed?.hasVocals);
      const rawLyrics = Array.isArray(parsed?.lyrics) ? parsed.lyrics : [];

      const mapped: LyricSegmentOut[] = hasVocals
        ? rawLyrics
            .map((item: { startOffset?: number; endOffset?: number; text?: string }) => {
              const absStart = safeStart + Math.max(0, Number(item.startOffset) || 0);
              const absEnd = safeStart + Math.max((Number(item.startOffset) || 0) + 0.18, Number(item.endOffset) || 0.55);
              if (absStart >= maxEndTime - 0.12) return null;
              const clampedEnd = Math.min(maxEndTime, absEnd);
              const text = String(item.text || '').trim().slice(0, 36);
              if (!text || clampedEnd <= absStart + 0.08) return null;
              return {
                start: Number(absStart.toFixed(3)),
                end: Number(clampedEnd.toFixed(3)),
                text,
              };
            })
            .filter((l: LyricSegmentOut | null): l is LyricSegmentOut => l !== null)
        : [];

      const result = { hasVocals: hasVocals && mapped.length > 0, lyrics: mapped };
      if (cacheKey) {
        lyricsCache.set(cacheKey, result);
      }
      res.json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lyric transcription failed';
      console.error('[/api/transcribe-lyrics]', msg);
      res.json({ hasVocals: false, lyrics: [] });
    }
  });

  // Fast background character/object locator & scene tagger (< 1.2s)
  app.post('/api/describe-media', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.json({ summary: '', subjects: [] });
      }
      const { frames } = req.body as { frames?: FrameInput[] };
      if (!Array.isArray(frames) || frames.length === 0) {
        return res.json({ summary: '', subjects: [] });
      }

      const limited = frames.slice(0, 3);
      const imageBlocks = limited.map((f) => ({
        type: 'image' as const,
        mime_type: f.mimeType === 'image/png' ? 'image/png' : 'image/jpeg',
        data: f.data,
      }));

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          ...imageBlocks,
          {
            type: 'text',
            text: `For each of the ${limited.length} image(s) in order, locate the main character/person or primary object so a video editor never crops them out. Return normalized 0..1 center (cx, cy) and bounding box (w, h), plus a 6-9 word summary of what is in the media.`,
          },
        ],
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              subjects: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    cx: { type: 'number', minimum: 0.15, maximum: 0.85 },
                    cy: { type: 'number', minimum: 0.15, maximum: 0.85 },
                    w: { type: 'number', minimum: 0.2, maximum: 0.9 },
                    h: { type: 'number', minimum: 0.2, maximum: 0.9 },
                  },
                  required: ['cx', 'cy', 'w', 'h'],
                },
              },
            },
            required: ['summary', 'subjects'],
          },
        },
      });

      const raw = (interaction.output_text || '').trim();
      const parsed = raw ? JSON.parse(raw) : { summary: '', subjects: [] };
      res.json({
        summary: String(parsed.summary || '').slice(0, 120),
        subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Vision summary failed';
      console.error('[/api/describe-media]', msg);
      res.json({ summary: '', subjects: [] });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DomEdit server listening on http://localhost:${PORT}`);
    // Pre-warm default opening track silently in background
    setTimeout(() => {
      fetchLibraryAudioBuffer('montagem-solar').catch(() => {});
    }, 300);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
