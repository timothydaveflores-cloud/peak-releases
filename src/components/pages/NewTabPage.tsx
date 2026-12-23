import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Shield,
  KeyRound,
  Leaf,
  Palette,
  ArrowUpRight,
  EyeOff,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  RotateCcw,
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

const RECAP_NOTES_KEY = 'peak_recap_2026_notes_v1';
const PEAK_SITE_VISITS_KEY = 'peak_site_visits_v1';

interface SiteVisitEntry {
  domain: string;
  url: string;
  count: number;
}

function readTopVisitedSites(limit = 5): SiteVisitEntry[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(PEAK_SITE_VISITS_KEY) || '{}');
    if (!raw || typeof raw !== 'object') return [];
    return Object.values(raw as Record<string, SiteVisitEntry>)
      .filter((item) => item && typeof item.domain === 'string' && typeof item.count === 'number')
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  } catch {
    return [];
  }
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
  const [pageIndex, setPageIndex] = useState<0 | 1>(0);
  const [recapNotes, setRecapNotes] = useState(() => {
    try {
      return window.localStorage.getItem(RECAP_NOTES_KEY) || '';
    } catch {
      return '';
    }
  });

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const wheelLockUntil = useRef<number>(0);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(RECAP_NOTES_KEY, recapNotes);
    } catch {
      // ignore storage errors
    }
  }, [recapNotes]);

  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const timeLabel = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const dateLabel = now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });

  const speedDial = bookmarks.filter((b) => b.pinnedToBar).slice(0, 12);
  const [topVisited, setTopVisited] = useState<SiteVisitEntry[]>(() => readTopVisitedSites(5));

  useEffect(() => {
    if (pageIndex === 1) setTopVisited(readTopVisitedSites(5));
  }, [pageIndex]);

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

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartX.current = t.clientX;
    touchStartY.current = t.clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - touchStartX.current;
    const dy = t.clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      setPageIndex(dx < 0 ? 1 : 0);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    const nowMs = Date.now();
    if (nowMs < wheelLockUntil.current) return;
    if (Math.abs(e.deltaX) > 45 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.8) {
      wheelLockUntil.current = nowMs + 450;
      setPageIndex(e.deltaX > 0 ? 1 : 0);
    }
  };

  return (
    <div
      className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
    >
      {/* Horizontal Pager Track */}
      <div
        className="flex-1 min-h-0 flex transition-transform duration-300 ease-out"
        style={{
          width: '200%',
          transform: `translateX(-${pageIndex * 50}%)`,
        }}
      >
        {/* PAGE 1: Existing Home */}
        <div className="w-1/2 h-full overflow-y-auto vesper-scroll">
          <div className="relative z-10 max-w-4xl mx-auto px-6 py-10 sm:py-14 flex flex-col gap-9">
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
                    Web Panels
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

            <HomeToolsSection hasPhoto={hasPhoto} isDarkPhoto={isDarkPhoto} />
          </div>
        </div>

        {/* PAGE 2: 2026 Recap (Local-first) */}
        <div className="w-1/2 h-full overflow-y-auto vesper-scroll">
          <div className="relative z-10 max-w-4xl mx-auto px-6 py-10 sm:py-14 flex flex-col gap-6">
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vesper-accent)]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>2026 Recap</span>
                </div>
                <h2 className={`font-display font-semibold text-2xl ${heroHeadingClass}`}>
                  Your Peak Year in Review
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPageIndex(0)}
                className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/90 text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
              >
                Back to Home
              </button>
            </header>

            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/90">
                <p className="text-xs text-[var(--vesper-text-muted)]">Saved Bookmarks</p>
                <p className="font-display font-semibold text-2xl mt-1 tabular-nums">
                  {bookmarks.length}
                </p>
                <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
                  {speedDial.length} pinned to speed dial
                </p>
              </div>
              <div className="p-4 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/90">
                <p className="text-xs text-[var(--vesper-text-muted)]">Session Shield Blocks</p>
                <p className="font-display font-semibold text-2xl mt-1 tabular-nums">
                  {isDesktop ? sessionBlocked : 0}
                </p>
                <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
                  {shield.enabled ? 'Shield active' : 'Shield paused'}
                </p>
              </div>
              <div className="p-4 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/90">
                <p className="text-xs text-[var(--vesper-text-muted)]">Active Workspace</p>
                <p className="font-display font-semibold text-2xl mt-1 capitalize">
                  {isPrivate ? 'Private' : profileId}
                </p>
                <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
                  {openTabCount} tabs currently open
                </p>
              </div>
            </section>

            <section className="p-5 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/90 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="peak-recap-notes"
                  className="text-xs font-medium text-[var(--vesper-text)]"
                >
                  Personal 2026 Highlights (saved locally)
                </label>
                {recapNotes && (
                  <button
                    type="button"
                    onClick={() => setRecapNotes('')}
                    className="inline-flex items-center gap-1 text-xs text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Clear
                  </button>
                )}
              </div>
              <textarea
                id="peak-recap-notes"
                value={recapNotes}
                onChange={(e) => setRecapNotes(e.target.value)}
                rows={4}
                placeholder="Shipped Peak Browser 4.4.x, fixed screen sharing + side mouse buttons..."
                className="w-full p-3 text-sm rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-chrome)]/60 text-[var(--vesper-text)] placeholder:text-[var(--vesper-text-subtle)] focus:border-[var(--vesper-accent)] focus:outline-none"
              />
            </section>
          </div>
        </div>
      </div>

      {/* Bottom Pager Controls */}
      <div className="relative z-20 pb-3 pt-1 flex items-center justify-center gap-3 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/90 backdrop-blur-md shadow-sm">
          <button
            type="button"
            onClick={() => setPageIndex(0)}
            disabled={pageIndex === 0}
            aria-label="Previous home page"
            className="p-1 rounded-full text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPageIndex(0)}
            aria-label="Home page 1"
            className={`h-2 rounded-full transition-all cursor-pointer ${
              pageIndex === 0 ? 'w-5 bg-[var(--vesper-accent)]' : 'w-2 bg-[var(--vesper-border-strong)]'
            }`}
          />
          <button
            type="button"
            onClick={() => setPageIndex(1)}
            aria-label="Recap page 2"
            className={`h-2 rounded-full transition-all cursor-pointer ${
              pageIndex === 1 ? 'w-5 bg-[var(--vesper-accent)]' : 'w-2 bg-[var(--vesper-border-strong)]'
            }`}
          />
          <button
            type="button"
            onClick={() => setPageIndex(1)}
            disabled={pageIndex === 1}
            aria-label="Next home page"
            className="p-1 rounded-full text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}