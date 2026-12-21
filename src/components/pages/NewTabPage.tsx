import React, { useEffect, useState } from 'react';
import {
  Search,
  Shield,
  KeyRound,
  Leaf,
  Palette,
  ArrowUpRight,
  EyeOff,
  Bookmark,
} from 'lucide-react';
import type {
  BookmarkItem,
  ProfileId,
  ShieldSettings,
  ThemePreferences,
} from '../../types/browser';
import { isInternalUrl } from '../../data/defaults';
import { extractDomain } from '../../utils/bookmarks';
import { HomeToolsSection } from '../HomeToolsSection';

interface NewTabPageProps {
  profileId: ProfileId;
  isPrivate: boolean;
  bookmarks: BookmarkItem[];
  shield: ShieldSettings;
  openTabCount: number;
  sleepingTabCount: number;
  sessionBlocked: number;
  isDesktop: boolean;
  theme: ThemePreferences;
  vaultUnlocked: boolean;
  hasPhoto: boolean;
  isDarkPhoto: boolean;
  onNavigate: (url: string) => void;
  onOpenLink?: (url: string) => void;
  onOpenSocials: () => void;
  onSwitchProfile: (profile: ProfileId) => void;
  onToggleTabLayout: () => void;
  onStartTour: () => void;
}

export function NewTabPage({
  profileId,
  isPrivate,
  bookmarks,
  shield,
  openTabCount,
  sleepingTabCount,
  sessionBlocked,
  isDesktop,
  theme,
  vaultUnlocked,
  hasPhoto,
  isDarkPhoto,
  onNavigate,
  onOpenLink,
  onOpenSocials,
  onSwitchProfile,
  onToggleTabLayout,
  onStartTour,
}: NewTabPageProps) {
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const timeLabel = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const dateLabel = now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });

  const speedDial = bookmarks.filter((b) => b.pinnedToBar).slice(0, 12);

  // Ensure crisp readable typography even on dark photos when Light Mode is active
  const heroHeadingClass = isDarkPhoto
    ? 'text-white'
    : 'text-[var(--vesper-text)]';
  const heroSubClass = isDarkPhoto
    ? 'text-slate-100/95'
    : hasPhoto
    ? 'text-[var(--vesper-text)]'
    : 'text-[var(--vesper-text-muted)]';
  const heroLinkClass = isDarkPhoto
    ? 'text-indigo-200 hover:text-white hover:underline cursor-pointer font-medium'
    : 'text-[var(--vesper-accent)] hover:underline cursor-pointer font-medium';
  const sectionMutedLinkClass = isDarkPhoto
    ? 'text-slate-200 hover:text-white transition-colors cursor-pointer'
    : 'text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] transition-colors cursor-pointer';
  const pillSurfaceClass = isDarkPhoto
    ? 'bg-slate-900/60 backdrop-blur-md border border-white/15'
    : hasPhoto
    ? 'bg-[var(--vesper-surface)]/80 backdrop-blur-md border border-[var(--vesper-border)]/75'
    : '';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    if (isInternalUrl(trimmed) || /^https?:\/\//i.test(trimmed)) {
      onNavigate(trimmed);
    } else if (/^[^\s]+\.[^\s]{2,}$/.test(trimmed)) {
      onNavigate(`https://${trimmed}`);
    } else {
      onNavigate(`https://www.google.com/search?q=${encodeURIComponent(trimmed)}`);
    }
  };

  return (
    <div className="relative flex-1 min-h-0 overflow-y-auto vesper-scroll">
      <div className="relative z-10 max-w-4xl mx-auto px-6 py-10 sm:py-14 flex flex-col gap-9">
        {/* Top Clock, Greeting & Context */}
        <header className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="rounded-[var(--vesper-radius)] bg-[var(--vesper-surface)]/82 backdrop-blur-md border border-[var(--vesper-border)]/80 px-4 py-2.5 inline-flex items-baseline gap-3">
              <span className="font-display font-semibold text-2xl sm:text-3xl tracking-tight tabular-nums text-[var(--vesper-text)]">
                {timeLabel}
              </span>
              <span className="text-xs font-medium text-[var(--vesper-text-muted)]">
                {greeting} · {dateLabel}
              </span>
            </div>
            <p className="text-xs font-medium text-[var(--vesper-text-muted)] bg-[var(--vesper-surface)]/82 backdrop-blur-sm border border-[var(--vesper-border)]/80 px-3 py-1 rounded-full flex items-center gap-1.5">
              {isPrivate ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                  <span>Private · Peak</span>
                </>
              ) : (
                <span>
                  {profileId === 'work' ? 'Work profile' : 'Standard profile'} · Zero telemetry
                </span>
              )}
            </p>
          </div>
          <h1
            className={`font-display font-semibold tracking-tight max-w-2xl ${heroHeadingClass}`}
            style={{
              fontSize: 'clamp(1.6rem, 3vw, 2.35rem)',
              textWrap: 'balance',
              textShadow: isDarkPhoto
                ? '0 2px 18px rgba(0,0,0,0.65)'
                : hasPhoto
                ? '0 1px 12px rgba(255,255,255,0.45)'
                : undefined,
            }}
          >
            {isPrivate
              ? 'Private browsing, isolated from your profiles.'
              : profileId === 'work'
              ? 'Focus mode for work and documentation.'
              : 'Browse fast, stay private, and keep idle tabs asleep.'}
          </h1>
          {!isPrivate && (
            <p
              className={`text-xs inline-flex flex-wrap items-center gap-x-2 gap-y-1 ${heroSubClass} ${
                hasPhoto ? `${pillSurfaceClass} px-3 py-1.5 rounded-[var(--vesper-radius-sm)]` : ''
              }`}
            >
              <span>
                {theme.tabLayout === 'vertical'
                  ? 'Vertical sidebar tabs'
                  : 'Horizontal top tabs'}
                <span aria-hidden="true"> · </span>
                {profileId === 'work'
                  ? 'Compact work workspace'
                  : 'Comfortable personal workspace'}
              </span>
              <button
                type="button"
                onClick={onToggleTabLayout}
                className={heroLinkClass}
              >
                Use {theme.tabLayout === 'vertical' ? 'horizontal' : 'vertical'} tabs
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() =>
                  onSwitchProfile(profileId === 'work' ? 'standard' : 'work')
                }
                className={heroLinkClass}
              >
                Switch to {profileId === 'work' ? 'Standard' : 'Work'}
              </button>
            </p>
          )}
        </header>

        {/* Central Search Bar */}
        <form onSubmit={handleSearch} className="w-full max-w-2xl">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-[var(--vesper-text-subtle)] absolute left-4 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Google, enter a URL, or open peak://eco"
              className="w-full pl-11 pr-28 py-3.5 text-sm rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)]/95 text-[var(--vesper-text)] placeholder:text-[var(--vesper-text-subtle)] shadow-sm focus:border-[var(--vesper-accent)] focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-2 px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Go
            </button>
          </div>
        </form>

        {/* Quiet glanceable browser controls row */}
        <section
          aria-label="Privacy and memory overview"
          className="grid grid-cols-2 lg:grid-cols-4 border border-[var(--vesper-border)] divide-y lg:divide-y-0 lg:divide-x divide-[var(--vesper-border)] bg-[var(--vesper-surface)]/82 backdrop-blur-md rounded-[var(--vesper-radius)] overflow-hidden"
        >
          <button
            type="button"
            onClick={() => onNavigate('peak://eco')}
            className="p-4 text-left hover:bg-[var(--vesper-surface-hover)]/80 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-[var(--vesper-text-muted)]">
              <span>Open Tabs</span>
              <Leaf className="w-3.5 h-3.5 text-[var(--vesper-success)]" />
            </div>
            <p className="font-display font-semibold text-base mt-1.5 tabular-nums">
              {openTabCount} open
            </p>
            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5 tabular-nums">
              {sleepingTabCount} marked asleep
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('peak://shield')}
            className="p-4 text-left hover:bg-[var(--vesper-surface-hover)]/80 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-[var(--vesper-text-muted)]">
              <span>Ad-Blocker</span>
              <Shield className="w-3.5 h-3.5 text-[var(--vesper-success)]" />
            </div>
            <p className="font-display font-semibold text-base mt-1.5 tabular-nums">
              {shield.enabled ? 'Active' : 'Paused'}
            </p>
            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5 tabular-nums">
              {isDesktop ? `${sessionBlocked} blocked this session` : 'Desktop app blocker'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('peak://bookmarks')}
            className="p-4 text-left hover:bg-[var(--vesper-surface-hover)]/80 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-[var(--vesper-text-muted)]">
              <span>Bookmarks</span>
              <Bookmark className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
            </div>
            <p className="font-display font-semibold text-base mt-1.5 tabular-nums">
              {bookmarks.length} saved
            </p>
            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5 truncate">
              {speedDial.length} pinned to start
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('peak://vault')}
            className="p-4 text-left hover:bg-[var(--vesper-surface-hover)]/80 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-[var(--vesper-text-muted)]">
              <span>E2EE Vault</span>
              <KeyRound className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
            </div>
            <p className="font-display font-semibold text-base mt-1.5">
              {vaultUnlocked ? 'Unlocked' : 'Locked'}
            </p>
            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
              AES-GCM 256-bit local
            </p>
          </button>
        </section>

        {/* Pinned Speed Dial */}
        <section aria-label="Pinned bookmarks" className="space-y-4">
          <div
            className={`flex flex-wrap items-center justify-between gap-4 ${
              hasPhoto ? `${pillSurfaceClass} px-3.5 py-2 rounded-[var(--vesper-radius-sm)]` : ''
            }`}
          >
            <h2 className={`font-display font-semibold text-sm ${heroHeadingClass}`}>
              Pinned Sites
            </h2>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <button
                type="button"
                onClick={onStartTour}
                className={heroLinkClass}
              >
                Quick tour
              </button>
              <button
                type="button"
                onClick={() => onNavigate('peak://guide')}
                className={sectionMutedLinkClass}
              >
                User guide
              </button>
              <button
                type="button"
                onClick={onOpenSocials}
                className={sectionMutedLinkClass}
              >
                Socials hub
              </button>
              <button
                type="button"
                onClick={() => onNavigate('peak://themes')}
                className={`${sectionMutedLinkClass} flex items-center gap-1`}
              >
                <Palette className="w-3.5 h-3.5" />
                Customize
              </button>
            </div>
          </div>

          {speedDial.length === 0 ? (
            <div className="p-6 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-xs text-[var(--vesper-text-muted)]">
              No pinned bookmarks yet. Visit{' '}
              <button
                type="button"
                onClick={() => onNavigate('peak://bookmarks')}
                className="text-[var(--vesper-accent)] hover:underline cursor-pointer"
              >
                Bookmarks
              </button>{' '}
              to pin your daily sites.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {speedDial.map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => (onOpenLink ?? onNavigate)(bm.url)}
                  className="group p-4 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/92 hover:bg-[var(--vesper-surface)] hover:border-[var(--vesper-border-strong)] text-left transition-colors cursor-pointer flex flex-col justify-between min-h-[88px]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="w-7 h-7 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-chrome)] border border-[var(--vesper-border)] flex items-center justify-center font-display font-semibold text-xs text-[var(--vesper-text)] shrink-0 overflow-hidden">
                      {bm.favicon ? (
                        <img
                          src={bm.favicon}
                          alt=""
                          className="w-4 h-4 object-contain"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        bm.title.slice(0, 1).toUpperCase()
                      )}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[var(--vesper-text-subtle)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                  </div>
                  <div className="mt-3 min-w-0">
                    <p className="text-xs font-medium text-[var(--vesper-text)] truncate">
                      {bm.title}
                    </p>
                    <p className="text-[11px] text-[var(--vesper-text-subtle)] truncate mt-0.5">
                      {extractDomain(bm.url)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Tools: Unit Converter & World Time Buddy */}
        <HomeToolsSection hasPhoto={hasPhoto} isDarkPhoto={isDarkPhoto} />
      </div>
    </div>
  );
}
