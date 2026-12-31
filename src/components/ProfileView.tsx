import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, Crown, Loader2, LogOut, Trash2 } from 'lucide-react';
import {
  BIO_MAX,
  PHOTO_URL_MAX,
  useAuth,
  USERNAME_MAX,
  USERNAME_MIN,
  USERNAME_PATTERN,
} from '../contexts/AuthContext';

async function compressAvatarFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file.'));
    el.src = dataUrl;
  });

  const tryEncode = (size: number, quality: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const side = Math.min(img.width, img.height);
    const sx = (img.width - side) / 2;
    const sy = (img.height - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', quality);
  };

  for (const [sz, q] of [
    [128, 0.78],
    [112, 0.72],
    [96, 0.65],
    [80, 0.58],
  ] as const) {
    const out = tryEncode(sz, q);
    if (out && out.length <= PHOTO_URL_MAX - 200) {
      return out;
    }
  }
  throw new Error('Could not compress image under the avatar limit. Try another photo.');
}

export function ProfileView() {
  const { user, profile, isPremium, isAdmin, updateMyProfile, signOutUser } = useAuth();
  const [username, setUsername] = useState(profile?.username ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [photoURL, setPhotoURL] = useState(profile?.photoURL ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!profile) return;
    setUsername(profile.username);
    setBio(profile.bio);
    setPhotoURL(profile.photoURL);
  }, [profile]);

  const handleAvatarUpload = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a PNG, JPG, or WebP image.');
      return;
    }
    setError(null);
    setSaved(false);
    try {
      const compressed = await compressAvatarFile(file);
      setPhotoURL(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);

    const trimmed = username.trim();
    if (
      trimmed.length < USERNAME_MIN ||
      trimmed.length > USERNAME_MAX ||
      !USERNAME_PATTERN.test(trimmed)
    ) {
      setError('Username must be 2–32 characters (letters, numbers, spaces, . _ -).');
      return;
    }

    setSaving(true);
    try {
      await updateMyProfile({ username: trimmed, bio, photoURL });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const initials = (username || profile?.username || 'D')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex-1 overflow-y-auto px-5 md:px-10 py-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-end justify-between gap-4 pb-6 border-b border-[#23232b]">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#f4f4f6]">
              Profile
            </h1>
            <p className="mt-1.5 text-sm text-[#9898a6]">
              Edit your avatar, username, and bio. Premium removes the DOMEDIT watermark from exports.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#c8c8d4] bg-[#14141a] hover:bg-[#1d1d26] border border-[#2c2c38] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        {/* Status banner: PREMIUM or FREE with Crown icon */}
        <div
          className={`flex items-center justify-between gap-4 p-4 rounded border ${
            isPremium
              ? 'border-[#d4ff00]/45 bg-[#d4ff00]/8'
              : 'border-[#23232b] bg-[#0f0f13]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded flex items-center justify-center shrink-0 ${
                isPremium
                  ? 'bg-[#d4ff00] text-[#070709]'
                  : 'bg-[#1a1a22] text-[#686876]'
              }`}
            >
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-wide uppercase text-[#f4f4f6]">
                  {isPremium ? 'PREMIUM' : 'FREE PLAN'}
                </span>
                {isAdmin && (
                  <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded bg-[#00a8ff]/20 text-[#00a8ff]">
                    Admin
                  </span>
                )}
              </div>
              <p className="text-xs text-[#9898a6] mt-0.5">
                {isPremium
                  ? 'No DOMEDIT watermark on preview or exported edits.'
                  : 'Exports include a subtle DOMEDIT watermark. Ask Dompinator for Premium to remove it.'}
              </p>
            </div>
          </div>
          <Crown
            className={`w-5 h-5 shrink-0 ${
              isPremium ? 'text-[#d4ff00] fill-[#d4ff00]/25' : 'text-[#3a3a48]'
            }`}
          />
        </div>

        {/* Edit profile form */}
        <form onSubmit={handleSave} className="bg-[#0f0f13] border border-[#23232b] rounded p-6 space-y-6">
          {/* Avatar */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative w-20 h-20 rounded-full overflow-hidden bg-[#181820] border border-[#2f2f3c] flex items-center justify-center shrink-0">
              {photoURL ? (
                <img
                  src={photoURL}
                  alt={username || 'Profile'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xl font-semibold text-[#9898a6]">{initials}</span>
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleAvatarUpload(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#181820] hover:bg-[#22222e] border border-[#32323d] rounded text-[#f4f4f6] transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Upload PFP
                </button>
                {photoURL && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoURL('');
                      setSaved(false);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#9898a6] hover:text-[#ff6a52] bg-[#14141a] border border-[#23232b] rounded transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove
                  </button>
                )}
              </div>
              <input
                type="url"
                value={photoURL.startsWith('data:') ? '' : photoURL}
                onChange={(e) => {
                  setPhotoURL(e.target.value);
                  setSaved(false);
                }}
                placeholder="Or paste an https:// image URL"
                className="w-full px-3 py-1.5 text-xs bg-[#070709] border border-[#23232b] focus:border-[#00a8ff] focus:outline-none rounded text-[#f4f4f6] placeholder:text-[#555562]"
              />
            </div>
          </div>

          {/* Username */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="profile-username" className="text-xs font-semibold text-[#c8c8d4]">
                Username
              </label>
              <span className="text-[11px] font-mono text-[#686876]">
                {username.length}/{USERNAME_MAX}
              </span>
            </div>
            <input
              id="profile-username"
              type="text"
              required
              minLength={USERNAME_MIN}
              maxLength={USERNAME_MAX}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setSaved(false);
              }}
              className="w-full px-3 py-2.5 text-sm bg-[#070709] border border-[#23232b] focus:border-[#00a8ff] focus:outline-none rounded text-[#f4f4f6]"
            />
          </div>

          {/* Bio */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="profile-bio" className="text-xs font-semibold text-[#c8c8d4]">
                Bio
              </label>
              <span className="text-[11px] font-mono text-[#686876]">
                {bio.length}/{BIO_MAX}
              </span>
            </div>
            <textarea
              id="profile-bio"
              rows={3}
              maxLength={BIO_MAX}
              value={bio}
              onChange={(e) => {
                setBio(e.target.value);
                setSaved(false);
              }}
              placeholder="Tell people what kind of edits you make..."
              className="w-full px-3 py-2.5 text-sm bg-[#070709] border border-[#23232b] focus:border-[#00a8ff] focus:outline-none rounded text-[#f4f4f6] placeholder:text-[#555562] resize-none"
            />
          </div>

          {/* Account email (read-only) */}
          <div className="space-y-1">
            <span className="block text-[11px] font-medium text-[#858594]">Signed in as</span>
            <p className="text-xs font-mono text-[#c8c8d4]">{user?.email}</p>
          </div>

          {error && (
            <p className="text-xs text-[#ff816d] bg-[#ff4d2e]/10 border border-[#ff4d2e]/30 rounded px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#23232b]">
            <span className="text-xs text-[#00a8ff] inline-flex items-center gap-1.5">
              {saved && (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Profile saved
                </>
              )}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#00a8ff] hover:bg-[#0094e0] text-[#070709] rounded transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
