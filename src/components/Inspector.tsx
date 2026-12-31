import React, { useRef, useState } from 'react';
import { Loader2, Lock, Play, Shuffle, Square, Unlock, Upload } from 'lucide-react';
import { COLOR_GRADES, EDIT_ARCHETYPES, EDIT_PRESETS } from '../lib/editPresets';
import type {
  EditArchetypeId,
  EditSettings,
  EditStyleId,
  LibraryTrackMeta,
  LoadedAudioTrack,
  SurpriseLockKey,
  SurpriseLocks,
} from '../types/studio';

interface InspectorProps {
  settings: EditSettings;
  locks: SurpriseLocks;
  onToggleLock: (key: SurpriseLockKey) => void;
  onUpdateSettings: (patch: Partial<EditSettings>) => void;
  onSelectPreset: (id: EditStyleId) => void;
  onSelectArchetype: (id: EditArchetypeId) => void;
  onSurpriseMe: () => void;
  tracks: LibraryTrackMeta[];
  activeTrack: LoadedAudioTrack | null;
  previewingTrackId: string | null;
  loadingTrackId: string | null;
  onPreviewTrack: (track: LibraryTrackMeta) => void;
  onSelectTrack: (track: LibraryTrackMeta) => void;
  onUploadAudio: (file: File) => void;
  onOpenFullLibrary: () => void;
  lyricsCount?: number;
}

function LockToggle({
  locked,
  label,
  onClick,
}: {
  locked: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={locked ? `Unlock ${label} for Surprise Me` : `Lock ${label} from Surprise Me`}
      title={locked ? `${label} locked — Surprise Me won't change it` : `Lock ${label} from Surprise Me`}
      className={`p-1 rounded border transition-colors cursor-pointer shrink-0 ${
        locked
          ? 'border-[#00a8ff]/60 bg-[#00a8ff]/15 text-[#00a8ff]'
          : 'border-transparent text-[#686876] hover:text-[#c8c8d4] hover:border-[#2c2c38]'
      }`}
    >
      {locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
    </button>
  );
}

type InspectorTab = 'style' | 'sound' | 'effects';

function SliderRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#c8c8d4] font-medium">{label}</span>
        <span className="font-mono tabular-nums text-[#9898a6]">{value}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider"
      />
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 py-2.5 cursor-pointer select-none border-b border-[#1c1c23] last:border-b-0">
      <span className="min-w-0">
        <span className="block text-xs font-medium text-[#f4f4f6]">{label}</span>
        <span className="block text-[11px] text-[#858594] mt-0.5 leading-snug">{description}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 w-9 h-5 rounded-full shrink-0 transition-colors cursor-pointer ${
          checked ? 'bg-[#d4ff00]' : 'bg-[#2a2a35]'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-[#070709] transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
}

export function Inspector({
  settings,
  locks,
  onToggleLock,
  onUpdateSettings,
  onSelectPreset,
  onSelectArchetype,
  onSurpriseMe,
  tracks,
  activeTrack,
  previewingTrackId,
  loadingTrackId,
  onPreviewTrack,
  onSelectTrack,
  onUploadAudio,
  onOpenFullLibrary,
  lyricsCount = 0,
}: InspectorProps) {
  const [tab, setTab] = useState<InspectorTab>('style');
  const audioInputRef = useRef<HTMLInputElement>(null);

  return (
    <aside className="w-full lg:w-[356px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#23232b] bg-[#0f0f13] flex flex-col min-h-0">
      {/* Tab strip */}
      <div className="grid grid-cols-3 border-b border-[#23232b] shrink-0">
        {(['style', 'sound', 'effects'] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`py-3 text-xs font-semibold capitalize transition-colors border-b-2 cursor-pointer whitespace-nowrap ${
              tab === id
                ? 'border-[#d4ff00] text-[#f4f4f6] bg-[#14141a]'
                : 'border-transparent text-[#9898a6] hover:text-[#f4f4f6]'
            }`}
          >
            {id}
          </button>
        ))}
      </div>

      {/* Panel body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {tab === 'style' && (
          <>
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h2 className="text-xs font-semibold text-[#9898a6] truncate">
                    Edit Types (8)
                  </h2>
                  <LockToggle
                    locked={locks.archetype}
                    label="Edit Types"
                    onClick={() => onToggleLock('archetype')}
                  />
                </div>
                <button
                  type="button"
                  onClick={onSurpriseMe}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-[#070709] bg-[#d4ff00] hover:bg-[#c2eb00] rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Shuffle className="w-3 h-3" />
                  Surprise Me!
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {EDIT_ARCHETYPES.map((arch) => {
                  const active = settings.archetypeId === arch.id;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() => onSelectArchetype(arch.id)}
                      className={`text-left px-2.5 py-2 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#d4ff00] bg-[#d4ff00]/10 text-[#f4f4f6]'
                          : 'border-[#23232b] bg-[#14141a] text-[#d4d4dc] hover:border-[#3a3a48]'
                      }`}
                    >
                      <span className="block text-[11px] font-semibold whitespace-nowrap truncate">
                        {arch.name}
                      </span>
                      <span className="block mt-0.5 text-[10px] text-[#858594] line-clamp-1">
                        {arch.tagline}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Hybrid Multi-Type Mix Controls */}
              <div className="mt-3 p-3 rounded border border-[#23232b] bg-[#14141a]/75 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="block text-[11px] font-semibold text-[#f4f4f6]">
                        Mix Edit Types (Hybrid)
                      </span>
                      <LockToggle
                        locked={locks.fusion}
                        label="Mix Edit Types"
                        onClick={() => onToggleLock('fusion')}
                      />
                    </div>
                    <span className="block text-[10px] text-[#858594]">
                      Blends multiple styles across drop &amp; switch-up phrases
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.fusionEnabled}
                    onClick={() => onUpdateSettings({ fusionEnabled: !settings.fusionEnabled })}
                    className={`relative w-9 h-5 rounded-full shrink-0 transition-colors cursor-pointer ${
                      settings.fusionEnabled ? 'bg-[#d4ff00]' : 'bg-[#2a2a35]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-[#070709] transition-transform ${
                        settings.fusionEnabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {settings.fusionEnabled && (
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#23232b]">
                    <span className="text-[11px] text-[#9898a6] whitespace-nowrap">
                      Blend With:
                    </span>
                    <select
                      value={settings.secondaryArchetypeId}
                      onChange={(e) =>
                        onUpdateSettings({
                          secondaryArchetypeId: e.target.value as EditArchetypeId | 'auto',
                        })
                      }
                      className="flex-1 min-w-0 px-2 py-1 text-[11px] font-medium bg-[#070709] border border-[#2c2c38] focus:border-[#d4ff00] focus:outline-none rounded text-[#f4f4f6] cursor-pointer"
                    >
                      <option value="auto">Auto Mix (Recommended)</option>
                      {EDIT_ARCHETYPES.filter((a) => a.id !== settings.archetypeId).map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-[#23232b]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-xs font-semibold text-[#9898a6]">
                  Color &amp; Look Presets
                </h2>
                <LockToggle
                  locked={locks.stylePreset}
                  label="Color & Look Presets"
                  onClick={() => onToggleLock('stylePreset')}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {EDIT_PRESETS.map((preset) => {
                  const active = settings.styleId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectPreset(preset.id)}
                      className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#d4ff00] bg-[#d4ff00]/8 text-[#f4f4f6]'
                          : 'border-[#23232b] bg-[#14141a] text-[#d4d4dc] hover:border-[#3a3a48]'
                      }`}
                    >
                      <span className="block text-xs font-semibold whitespace-nowrap truncate">
                        {preset.name}
                      </span>
                      <span className="block mt-1 text-[11px] text-[#858594] line-clamp-2 leading-snug">
                        {preset.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-xs font-semibold text-[#9898a6]">
                  Color Grade
                </h2>
                <LockToggle
                  locked={locks.colorGrade}
                  label="Color Grade"
                  onClick={() => onToggleLock('colorGrade')}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {COLOR_GRADES.map((g) => {
                  const active = settings.colorGrade === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => onUpdateSettings({ colorGrade: g.id })}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[#d4ff00] text-[#f4f4f6] bg-[#191922]'
                          : 'border-[#23232b] text-[#9898a6] hover:border-[#32323d] hover:text-[#f4f4f6]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-[2px] shrink-0"
                        style={{ backgroundColor: g.swatch }}
                      />
                      <span className="truncate">{g.name.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#23232b]">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-[#9898a6]">
                  Intro Hook / Title Text
                </h2>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.showImpactText}
                  onClick={() => onUpdateSettings({ showImpactText: !settings.showImpactText })}
                  className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
                    settings.showImpactText ? 'bg-[#d4ff00]' : 'bg-[#2a2a35]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-[#070709] transition-transform ${
                      settings.showImpactText ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <input
                type="text"
                maxLength={48}
                value={settings.impactText}
                onChange={(e) => onUpdateSettings({ impactText: e.target.value })}
                placeholder="WHO IS THE BEST OF THE BEST?"
                className="w-full px-3 py-2 text-xs font-semibold bg-[#070709] border border-[#23232b] focus:border-[#d4ff00] focus:outline-none rounded text-[#f4f4f6] placeholder:text-[#555562]"
              />
              <p className="text-[11px] text-[#858594] leading-snug">
                Leave blank for auto viral hooks on Aura Edit, Velocity, and Impact Frame.
              </p>
              <ToggleRow
                label="Follow Song Lyrics"
                description={
                  lyricsCount > 0
                    ? `Pre-drop synced (${lyricsCount} vocal cues before drop).`
                    : 'Pre-drop only: syncs subtitles to vocals before the drop.'
                }
                checked={settings.syncLyrics}
                onChange={(syncLyrics) => onUpdateSettings({ syncLyrics })}
              />
            </div>

            <div className="pt-2 border-t border-[#23232b]">
              <SliderRow
                label="Master Edit Intensity"
                value={settings.intensity}
                onChange={(intensity) => onUpdateSettings({ intensity })}
              />
            </div>
          </>
        )}

        {tab === 'sound' && (
          <>
            <div>
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadAudio(file);
                }}
              />
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-[#f4f4f6] bg-[#1b1b22] hover:bg-[#252530] border border-[#32323d] rounded transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Your Own Audio
              </button>
              <p className="mt-2 text-[11px] text-[#858594]">
                MP3, WAV, M4A, or OGG. Or pick a royalty-free track below.
              </p>
            </div>

            <div className="pt-2 border-t border-[#23232b]">
              <ToggleRow
                label="Slowed + Reverb"
                description="Drops audio pitch and tempo to 0.84x with dark studio reverb."
                checked={settings.slowedReverb}
                onChange={(slowedReverb) => onUpdateSettings({ slowedReverb })}
              />
              <ToggleRow
                label="Beat SFX Layer"
                description="Adds pre-drop risers, sub-bass drop boom, whip whooshes, and freeze shutters."
                checked={settings.sfxEnabled}
                onChange={(sfxEnabled) => onUpdateSettings({ sfxEnabled })}
              />
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[#23232b]">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-semibold text-[#9898a6]">
                  Funk &amp; Phonk Library
                </h2>
                <button
                  type="button"
                  onClick={onOpenFullLibrary}
                  className="text-[11px] font-medium text-[#d4ff00] hover:underline cursor-pointer"
                >
                  Browse all
                </button>
              </div>
              {tracks.map((track) => {
                const isActive = activeTrack?.id === track.id;
                const isPreviewing = previewingTrackId === track.id;
                const isLoading = loadingTrackId === track.id;
                return (
                  <div
                    key={track.id}
                    className={`flex items-center justify-between gap-2.5 p-2.5 rounded border transition-colors ${
                      isActive
                        ? 'border-[#d4ff00] bg-[#d4ff00]/8'
                        : 'border-[#23232b] bg-[#14141a] hover:border-[#32323d]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPreviewTrack(track)}
                      aria-label={isPreviewing ? `Stop ${track.title}` : `Preview ${track.title}`}
                      className="w-8 h-8 rounded bg-[#070709] border border-[#2c2c38] flex items-center justify-center shrink-0 text-[#f4f4f6] hover:border-[#d4ff00] transition-colors cursor-pointer"
                    >
                      {isLoading && !isPreviewing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isPreviewing ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Play className="w-3 h-3 fill-current" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectTrack(track)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <span className="block text-xs font-semibold text-[#f4f4f6] truncate">
                        {track.title}
                      </span>
                      <span className="block text-[11px] text-[#858594] font-mono tabular-nums truncate">
                        {track.artist} · {track.genre}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'effects' && (
          <>
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2 -mb-1">
                <h2 className="text-xs font-semibold text-[#9898a6]">
                  FX &amp; Motion Sliders
                </h2>
                <LockToggle
                  locked={locks.effects}
                  label="FX Sliders"
                  onClick={() => onToggleLock('effects')}
                />
              </div>
              <SliderRow
                label="Bass Zoom Punch"
                value={settings.zoomPunch}
                onChange={(zoomPunch) => onUpdateSettings({ zoomPunch })}
              />
              <SliderRow
                label="Camera Shake"
                value={settings.shake}
                onChange={(shake) => onUpdateSettings({ shake })}
              />
              <SliderRow
                label="RGB Chromatic Split"
                value={settings.rgbSplit}
                onChange={(rgbSplit) => onUpdateSettings({ rgbSplit })}
              />
              <SliderRow
                label="Strobe Flash"
                value={settings.flash}
                onChange={(flash) => onUpdateSettings({ flash })}
              />
              <SliderRow
                label="Color Grade Strength"
                value={settings.gradeStrength}
                onChange={(gradeStrength) => onUpdateSettings({ gradeStrength })}
              />
              <SliderRow
                label="Film Grain"
                value={settings.grain}
                onChange={(grain) => onUpdateSettings({ grain })}
              />
              <SliderRow
                label="VHS Tracking & Scanlines"
                value={settings.vhsWarp}
                onChange={(vhsWarp) => onUpdateSettings({ vhsWarp })}
              />
              <SliderRow
                label="Ambient Particles"
                value={settings.particles}
                onChange={(particles) => onUpdateSettings({ particles })}
              />
            </div>

            <div className="pt-3 border-t border-[#23232b]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <h2 className="text-xs font-semibold text-[#9898a6]">
                  Edit Switches
                </h2>
                <LockToggle
                  locked={locks.toggles}
                  label="Edit Switches"
                  onClick={() => onToggleLock('toggles')}
                />
              </div>
              <ToggleRow
                label="Text Behind Subject"
                description="Places pre-drop titles and lyrics cleanly behind your main subject."
                checked={settings.textBehindSubject}
                onChange={(textBehindSubject) => onUpdateSettings({ textBehindSubject })}
              />
              <ToggleRow
                label="4K Detail Crisp"
                description="Boosts edge clarity and micro-contrast for sharp social compression."
                checked={settings.crispEnhance}
                onChange={(crispEnhance) => onUpdateSettings({ crispEnhance })}
              />
              <ToggleRow
                label="Velocity Ramps"
                description="Slows down before the drop and snaps forward on kicks."
                checked={settings.velocityRamps}
                onChange={(velocityRamps) => onUpdateSettings({ velocityRamps })}
              />
              <ToggleRow
                label="Beat-Synced Cuts"
                description="Automatically cuts and jumps footage on kicks and snares."
                checked={settings.beatCuts}
                onChange={(beatCuts) => onUpdateSettings({ beatCuts })}
              />
              <ToggleRow
                label="Mirror Flip Cuts"
                description="Alternates horizontal flip on aggressive drop cuts."
                checked={settings.mirrorCuts}
                onChange={(mirrorCuts) => onUpdateSettings({ mirrorCuts })}
              />
              <ToggleRow
                label="Negative Impact Frame"
                description="Flashes a 1-frame inverted cut on the main drop."
                checked={settings.negativeFrame}
                onChange={(negativeFrame) => onUpdateSettings({ negativeFrame })}
              />
              <ToggleRow
                label="Cinema Letterbox"
                description="Adds widescreen black bars that tighten after the drop."
                checked={settings.letterbox}
                onChange={(letterbox) => onUpdateSettings({ letterbox })}
              />
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
