import React, { useCallback, useEffect, useState } from 'react';
import { Crown, Loader2, RefreshCw, Search, X } from 'lucide-react';
import { useAuth, type UserProfile } from '../contexts/AuthContext';

export function AccountsView() {
  const { isAdmin, listAllAccounts, setUserPremiumStatus } = useAuth();
  const [accounts, setAccounts] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'premium' | 'free'>('all');
  const [selected, setSelected] = useState<UserProfile | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listAllAccounts();
      setAccounts(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load accounts.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, listAllAccounts]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  if (!isAdmin) {
    return (
      <div className="flex-1 flex items-center justify-center p-10 text-sm text-[#9898a6]">
        Only Dompinator can access Accounts.
      </div>
    );
  }

  const handleTogglePremium = async (target: UserProfile) => {
    const nextVal = !target.isPremium;
    setUpdatingUid(target.uid);
    setError(null);
    try {
      await setUserPremiumStatus(target, nextVal);
      setAccounts((prev) =>
        prev.map((a) => (a.uid === target.uid ? { ...a, isPremium: nextVal } : a))
      );
      setSelected((prev) => (prev && prev.uid === target.uid ? { ...prev, isPremium: nextVal } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update Premium status.');
    } finally {
      setUpdatingUid(null);
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = accounts.filter((acc) => {
    if (filter === 'premium' && !acc.isPremium) return false;
    if (filter === 'free' && acc.isPremium) return false;
    if (!q) return true;
    return (
      acc.username.toLowerCase().includes(q) ||
      acc.email.toLowerCase().includes(q) ||
      acc.bio.toLowerCase().includes(q)
    );
  });

  const premiumCount = accounts.filter((a) => a.isPremium).length;

  return (
    <div className="flex-1 overflow-y-auto px-5 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#23232b]">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#f4f4f6]">
              Accounts
            </h1>
            <p className="mt-1.5 text-sm text-[#9898a6]">
              {accounts.length} account{accounts.length === 1 ? '' : 's'} · {premiumCount} Premium. Click any profile to grant or remove Premium (removes the DOMEDIT watermark).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAccounts()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#c8c8d4] bg-[#14141a] hover:bg-[#1e1e28] border border-[#2c2c38] rounded transition-colors cursor-pointer shrink-0 self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#686876] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search username or email..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#0f0f13] border border-[#23232b] focus:border-[#00a8ff] focus:outline-none rounded text-[#f4f4f6] placeholder:text-[#555562]"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#0f0f13] border border-[#23232b] rounded shrink-0 self-start">
            {(['all', 'premium', 'free'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 text-xs font-medium rounded-[3px] capitalize transition-colors cursor-pointer ${
                  filter === tab ? 'bg-[#f4f4f6] text-[#070709]' : 'text-[#9898a6] hover:text-[#f4f4f6]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p className="text-xs text-[#ff816d] bg-[#ff4d2e]/10 border border-[#ff4d2e]/30 rounded px-3 py-2">
            {error}
          </p>
        )}

        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-[#9898a6]">
            <Loader2 className="w-4 h-4 animate-spin text-[#00a8ff]" />
            Loading accounts...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 text-center text-sm text-[#686876] border border-dashed border-[#23232b] rounded">
            No accounts match your search.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filtered.map((acc) => {
              const initials = acc.username.slice(0, 2).toUpperCase();
              return (
                <button
                  key={acc.uid}
                  type="button"
                  onClick={() => setSelected(acc)}
                  className={`text-left p-4 rounded border transition-colors cursor-pointer flex items-start gap-3.5 ${
                    acc.isPremium
                      ? 'border-[#d4ff00]/35 bg-[#d4ff00]/[0.04] hover:border-[#d4ff00]/65'
                      : 'border-[#23232b] bg-[#0f0f13] hover:border-[#3a3a48]'
                  }`}
                >
                  <div className="w-11 h-11 rounded-full overflow-hidden bg-[#1a1a22] border border-[#2f2f3c] flex items-center justify-center shrink-0">
                    {acc.photoURL ? (
                      <img src={acc.photoURL} alt={acc.username} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-semibold text-[#9898a6]">{initials}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#f4f4f6] truncate">
                        {acc.username}
                      </span>
                      <Crown
                        className={`w-4 h-4 shrink-0 ${
                          acc.isPremium ? 'text-[#d4ff00] fill-[#d4ff00]/25' : 'text-[#353542]'
                        }`}
                      />
                    </div>
                    <p className="text-[11px] font-mono text-[#858594] truncate mt-0.5">
                      {acc.email}
                    </p>
                    <p className="text-xs text-[#9898a6] line-clamp-1 mt-1.5">
                      {acc.bio || 'No bio yet.'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected User Profile Drawer / Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-md bg-[#0f0f13] border border-[#2c2c38] rounded p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-16 h-16 rounded-full overflow-hidden bg-[#1a1a22] border border-[#32323d] flex items-center justify-center shrink-0">
                  {selected.photoURL ? (
                    <img
                      src={selected.photoURL}
                      alt={selected.username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-lg font-semibold text-[#9898a6]">
                      {selected.username.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-[#f4f4f6] truncate">
                      {selected.username}
                    </h2>
                    {selected.isPremium && (
                      <Crown className="w-4 h-4 text-[#d4ff00] fill-[#d4ff00]/25 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs font-mono text-[#858594] truncate">{selected.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close"
                className="p-1 text-[#858594] hover:text-[#f4f4f6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 bg-[#070709] border border-[#23232b] rounded p-3.5">
              <span className="block text-[10px] uppercase tracking-wider text-[#686876]">Bio</span>
              <p className="text-xs text-[#d4d4dc] leading-relaxed whitespace-pre-wrap">
                {selected.bio || 'This user has not added a bio yet.'}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#23232b]">
              <div>
                <span className="block text-xs font-semibold text-[#f4f4f6]">
                  {selected.isPremium ? 'PREMIUM Active' : 'Free Account'}
                </span>
                <span className="block text-[11px] text-[#858594]">
                  {selected.isPremium
                    ? 'Watermark is removed on exports.'
                    : 'Watermark appears on exports.'}
                </span>
              </div>

              <button
                type="button"
                disabled={updatingUid === selected.uid}
                onClick={() => void handleTogglePremium(selected)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
                  selected.isPremium
                    ? 'bg-[#1c1c26] hover:bg-[#2a2a38] text-[#f4f4f6] border border-[#32323d]'
                    : 'bg-[#d4ff00] hover:bg-[#c2eb00] text-[#070709]'
                }`}
              >
                {updatingUid === selected.uid ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Crown className="w-3.5 h-3.5" />
                )}
                {selected.isPremium ? 'Remove Premium' : 'Give Premium'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
