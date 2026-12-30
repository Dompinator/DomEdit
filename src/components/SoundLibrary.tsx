import React, { useRef, useState } from 'react';
import { Check, Loader2, Play, Square, Upload } from 'lucide-react';
import type { LibraryTrackMeta } from '../types/studio';

interface SoundLibraryProps {
  tracks: LibraryTrackMeta[];
  activeTrackId: string | null;
  previewingTrackId: string | null;
  loadingTrackId: string | null;
  onPreviewTrack: (track: LibraryTrackMeta) => void;
  onSelectTrack: (track: LibraryTrackMeta) => void;
  onUploadAudio: (file: File) => void;
  customTrackName: string | null;
}

function ProceduralCover({ track }: { track: LibraryTrackMeta }) {
  const bars = 18;
  return (
    <div className="w-full h-full bg-[#0c0c10] flex items-end justify-between px-4 py-5 gap-[3px]">
      {Array.from({ length: bars }).map((_, i) => {
        const phase = (i * 0.72) + track.bpm * 0.09;
        const pct = Math.max(18, Math.min(92, Math.abs(Math.sin(phase)) * 78 + (i % 3) * 8));
        return (
          <span
            key={i}
            className="flex-1 rounded-[1px]"
            style={{
              height: `${pct}%`,
              backgroundColor: i >= 6 && i <= 12 ? track.seedColor : '#2c2c38',
            }}
          />
        );
      })}
    </div>
  );
}

export function SoundLibrary({
  tracks,
  activeTrackId,
  previewingTrackId,
  loadingTrackId,
  onPreviewTrack,
  onSelectTrack,
  onUploadAudio,
  customTrackName,
}: SoundLibraryProps) {
  const [genreFilter, setGenreFilter] = useState<'all' | 'vocals' | 'funk' | 'phonk'>('all');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = tracks.filter((t) => {
    if (genreFilter === 'all') return true;
    if (genreFilter === 'vocals') return t.hasVocals;
    if (genreFilter === 'phonk') return t.genre.toLowerCase().includes('phonk') || t.genre.toLowerCase().includes('hardstyle');
    return t.genre.toLowerCase().includes('funk') || t.genre.toLowerCase().includes('summer');
  });

  const handleFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(file.name)) return;
    onUploadAudio(file);
  };

  return (
    <div className="flex-1 overflow-y-auto px-5 md:px-10 py-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-7 border-b border-[#23232b]">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight text-[#f4f4f6] text-balance">
              Royalty-Free Sound Library
            </h1>
            <p className="mt-2 text-sm text-[#9898a6] max-w-2xl">
              Curated high-energy Hardstyle, Drift Phonk, Brazilian Funk, and vocal tracks, plus automatic beat, drop, and lyric syncing on any song you drop in.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0f0f13] border border-[#23232b] rounded shrink-0 self-start">
            {(['all', 'vocals', 'funk', 'phonk'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setGenreFilter(tab)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-[3px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  genreFilter === tab
                    ? 'bg-[#f4f4f6] text-[#070709]'
                    : 'text-[#9898a6] hover:text-[#f4f4f6]'
                }`}
              >
                {tab === 'all'
                  ? `All (${tracks.length})`
                  : tab === 'vocals'
                    ? 'Vocals & Lyrics'
                    : tab === 'funk'
                      ? 'Brazilian Funk'
                      : 'Phonk'}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Audio Upload Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`mt-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-5 py-5 border border-dashed rounded transition-colors ${
            dragOver
              ? 'border-[#d4ff00] bg-[#d4ff00]/5'
              : 'border-[#32323d] bg-[#0f0f13]'
          }`}
        >
          <div>
            <p className="text-sm font-semibold text-[#f4f4f6]">
              Drop your own sound file
            </p>
            <p className="mt-0.5 text-xs text-[#9898a6]">
              {customTrackName
                ? `Loaded: ${customTrackName} — drop another MP3, WAV, or M4A to replace it.`
                : 'MP3, WAV, M4A, or OGG. Beats, BPM, and the main drop are detected automatically.'}
            </p>
          </div>
          <div className="shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.ogg"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#f4f4f6] bg-[#1b1b22] hover:bg-[#252530] border border-[#32323d] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Choose Audio File
            </button>
          </div>
        </div>

        {/* Track Grid */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((track) => {
            const isSelected = activeTrackId === track.id;
            const isPreviewing = previewingTrackId === track.id;
            const isLoading = loadingTrackId === track.id;

            return (
              <article
                key={track.id}
                className={`group flex flex-col border rounded overflow-hidden bg-[#0f0f13] transition-colors ${
                  isSelected ? 'border-[#d4ff00]' : 'border-[#23232b] hover:border-[#32323d]'
                }`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#070709]">
                  {track.artwork ? (
                    <img
                      src={track.artwork}
                      alt={track.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <ProceduralCover track={track} />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <button
                    type="button"
                    onClick={() => onPreviewTrack(track)}
                    aria-label={isPreviewing ? `Stop ${track.title}` : `Preview ${track.title}`}
                    className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#070709]/85 hover:bg-[#d4ff00] hover:text-[#070709] text-[#f4f4f6] border border-white/15 rounded transition-colors cursor-pointer"
                  >
                    {isLoading && !isPreviewing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isPreviewing ? (
                      <Square className="w-3 h-3 fill-current" />
                    ) : (
                      <Play className="w-3 h-3 fill-current" />
                    )}
                    {isPreviewing ? 'Stop' : 'Preview'}
                  </button>
                </div>

                <div className="p-4 flex flex-col flex-1 justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#f4f4f6] tracking-tight">
                      {track.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#9898a6] font-mono tabular-nums">
                      {track.artist} · {track.genre} · {track.license}
                    </p>
                    <p className="mt-2 text-xs text-[#9898a6] leading-relaxed">
                      {track.mood}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectTrack(track)}
                    className={`w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-[#d4ff00] text-[#070709]'
                        : 'bg-[#1b1b22] text-[#f4f4f6] hover:bg-[#2a2a35]'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                    {isSelected ? 'Active in Studio' : 'Use in Edit'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
