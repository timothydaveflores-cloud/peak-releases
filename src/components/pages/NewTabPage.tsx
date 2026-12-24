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
const PEAK_WIDGET_TODOS_KEY = 'peak_widget_todos_v1';

interface PeakReminder {
  id: string;
  text: string;
  at: number;
  notified: boolean;
}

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
  const [pageIndex, setPageIndex] = useState<0 | 1 | 2>(0);
  const [widgetSize, setWidgetSize] = useState<'Compact' | 'Normal' | 'Large'>(() => {
    const v = window.localStorage.getItem('peak_widget_size');
    return v === 'Compact' || v === 'Large' ? v : 'Normal';
  });
  useEffect(() => { window.localStorage.setItem('peak_widget_size', widgetSize); }, [widgetSize]);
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
  const [todos, setTodos] = useState<Array<{ id: string; text: string; date: string; done: boolean }>>(() => {
    try {
      const raw = JSON.parse(window.localStorage.getItem(PEAK_WIDGET_TODOS_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter((t) => t && typeof t.text === 'string' && typeof t.date === 'string') : [];
    } catch {
      return [];
    }
  });
  const [todoDraft, setTodoDraft] = useState('');
  const [calCursor, setCalCursor] = useState<Date>(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(PEAK_WIDGET_TODOS_KEY, JSON.stringify(todos));
    } catch {
      // ignore storage errors
    }
  }, [todos]);

  const toDateKey = (d: Date) =>
    d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const todayKey = toDateKey(now);
  const calYear = calCursor.getFullYear();
  const calMonth = calCursor.getMonth();
  const calDaysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const calFirstDow = new Date(calYear, calMonth, 1).getDay();
  const todoDates = new Set(todos.map((t) => t.date));
  const visibleTodos = todos.filter((t) => t.date === selectedDate);
  const moveMonth = (delta: number) => {
    setCalCursor((prev) => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() + delta);
      return d;
    });
  };
  const addTodo = () => {
    const text = todoDraft.trim();
    if (!text) return;
    setTodos((prev) => [
      { id: 't-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), text, date: selectedDate, done: false },
      ...prev,
    ]);
    setTodoDraft('');
  };
  const toggleTodo = (id: string) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };
  const removeTodo = (id: string) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  // Reminders (synced to Electron main; native Windows notification while Peak is open)
  const [reminders, setReminders] = useState<PeakReminder[]>(() => {
    try {
      const raw = JSON.parse(window.localStorage.getItem('peak_reminders_v1') || '[]');
      return Array.isArray(raw) ? raw.filter((r) => r && typeof r.text === 'string' && typeof r.at === 'number') : [];
    } catch {
      return [];
    }
  });
  const [reminderText, setReminderText] = useState('');
  const [reminderDate, setReminderDate] = useState(() => selectedDate);
  const [reminderTime, setReminderTime] = useState(() => {
    const d = new Date(Date.now() + 5 * 60000);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  });

  useEffect(() => {
    const api = (window as any).peakDesktop;
    if (!api || typeof api.getReminders !== 'function') return;
    api.getReminders().then((list: PeakReminder[]) => { if (Array.isArray(list)) setReminders(list); }).catch(() => {});
    const off = typeof api.onRemindersUpdated === 'function'
      ? api.onRemindersUpdated((list: PeakReminder[]) => { if (Array.isArray(list)) setReminders(list); })
      : null;
    return () => { if (typeof off === 'function') off(); };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('peak_reminders_v1', JSON.stringify(reminders));
    } catch {
      // ignore storage errors
    }
  }, [reminders]);

  const pushReminders = (next: PeakReminder[]) => {
    setReminders(next);
    const api = (window as any).peakDesktop;
    if (api && typeof api.syncReminders === 'function') {
      api.syncReminders(next).then((saved: PeakReminder[]) => { if (Array.isArray(saved)) setReminders(saved); }).catch(() => {});
    }
  };
  const addReminder = () => {
    const text = reminderText.trim();
    if (!text || !reminderDate || !reminderTime) return;
    const at = new Date(reminderDate + 'T' + reminderTime + ':00').getTime();
    if (!Number.isFinite(at)) return;
    const next = [...reminders, { id: 'r-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), text, at, notified: false }].sort((a, b) => a.at - b.at);
    pushReminders(next);
    setReminderText('');
  };
  const removeReminder = (id: string) => {
    pushReminders(reminders.filter((r) => r.id !== id));
  };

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
    if (pageIndex === 2) setTopVisited(readTopVisitedSites(5));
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
      setPageIndex((prev) =>
        dx < 0
          ? prev < 2
            ? ((prev + 1) as 0 | 1 | 2)
            : prev
          : prev > 0
          ? ((prev - 1) as 0 | 1 | 2)
          : prev
      );
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    const nowMs = Date.now();
    if (nowMs < wheelLockUntil.current) return;
    if (Math.abs(e.deltaX) > 45 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.8) {
      wheelLockUntil.current = nowMs + 450;
      setPageIndex((prev) =>
        e.deltaX > 0
          ? prev < 2
            ? ((prev + 1) as 0 | 1 | 2)
            : prev
          : prev > 0
          ? ((prev - 1) as 0 | 1 | 2)
          : prev
      );
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'ArrowRight') setPageIndex((prev) => (prev < 2 ? ((prev + 1) as 0 | 1 | 2) : prev));
      else if (e.key === 'ArrowLeft') setPageIndex((prev) => (prev > 0 ? ((prev - 1) as 0 | 1 | 2) : prev));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
    >
      {/* Horizontal Pager Track */}
      <div
        className="flex-1 min-h-0 flex transition-transform duration-300 ease-out will-change-transform"
        style={{
          width: '300%',
          transform: `translate3d(-${pageIndex * 33.333333}%, 0, 0)`,
          willChange: 'transform',
          backfaceVisibility: 'hidden',
        }}
      >
        {/* PAGE 1: Existing Home */}
        <div className="w-1/3 h-full overflow-y-auto vesper-scroll">
          <div className="peak-polish relative z-10 max-w-4xl mx-auto px-6 py-10 sm:py-14 flex flex-col gap-9">
            <style>{`
.peak-polish h1,.peak-polish h2{text-shadow:0 2px 12px rgba(0,0,0,.45)}
.peak-polish p,.peak-polish span{text-shadow:0 1px 2px rgba(0,0,0,.3)}
.peak-polish :is(div,section,form)[class*="bg-[var(--vesper-surface)]"]{background-image:linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,0) 45%,rgba(0,0,0,.14));box-shadow:0 10px 30px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.08)}
.peak-polish button[class*="bg-[var(--vesper-accent)]"]{background-image:linear-gradient(180deg,rgba(255,255,255,.25),rgba(255,255,255,0));box-shadow:0 3px 10px rgba(0,0,0,.3)}
`}</style>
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

        {/* PAGE 2: Widgets (Calendar + local to-dos) */}
        <div className="w-1/3 h-full overflow-y-auto vesper-scroll">
          <div className="peak-polish relative z-10 max-w-4xl mx-auto px-6 py-10 sm:py-14 flex flex-col gap-6" style={{ zoom: { Compact: 1, Normal: 1.12, Large: 1.25 }[widgetSize] }}>
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vesper-accent)]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Widgets</span>
                </div>
                <h2 className={'font-display font-semibold text-2xl ' + heroHeadingClass}>
                  {'Calendar, Tasks & Reminders'}
                </h2>
              </div>
              <div className="ml-auto flex gap-1">
                {(['Compact', 'Normal', 'Large'] as const).map((n) => (
                  <button key={n} type="button" onClick={() => setWidgetSize(n)}
                    className={'px-2.5 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] ' + (widgetSize === n ? 'bg-[var(--vesper-accent)] text-black' : 'bg-[var(--vesper-surface)]/90 text-[var(--vesper-text)]')}>
                    {n}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPageIndex(0)}
                className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/90 text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
              >
                Back to Home
              </button>
            </header>

            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/90 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button type="button" onClick={() => moveMonth(-1)} aria-label="Previous month" className="px-2 py-1 text-xs rounded border border-[var(--vesper-border)] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer">Prev</button>
                  <p className="text-xs font-semibold text-[var(--vesper-text)]">
                    {calCursor.toLocaleDateString([], { month: 'long', year: 'numeric' })}
                  </p>
                  <button type="button" onClick={() => moveMonth(1)} aria-label="Next month" className="px-2 py-1 text-xs rounded border border-[var(--vesper-border)] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer">Next</button>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center">
                  {['Su','Mo','Tu','We','Th','Fr','Sa'].map((d) => (
                    <span key={d} className="text-[10px] font-medium text-[var(--vesper-text-subtle)] py-0.5">{d}</span>
                  ))}
                  {Array.from({ length: calFirstDow }).map((_, i) => (
                    <span key={'sp-' + i} />
                  ))}
                  {Array.from({ length: calDaysInMonth }).map((_, i) => {
                    const dayNum = i + 1;
                    const dateObj = new Date(calCursor.getFullYear(), calCursor.getMonth(), dayNum);
                    const key = toDateKey(dateObj);
                    const isToday = key === todayKey;
                    const isSelected = key === selectedDate;
                    const hasTodo = todoDates.has(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => { setSelectedDate(key); setReminderDate(key); }}
                        className={'relative h-7 rounded text-[11px] tabular-nums cursor-pointer transition-colors ' + (isSelected ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] font-semibold' : isToday ? 'border border-[var(--vesper-accent)] text-[var(--vesper-text)]' : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)]')}
                      >
                        {dayNum}
                        {hasTodo && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--vesper-accent)]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/90 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--vesper-text)]">Tasks</p>
                  <p className="text-[11px] text-[var(--vesper-text-muted)] tabular-nums">{selectedDate}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    value={todoDraft}
                    onChange={(e) => setTodoDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTodo(); } }}
                    placeholder="Add a task..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-chrome)]/60 text-[var(--vesper-text)] placeholder:text-[var(--vesper-text-subtle)] focus:border-[var(--vesper-accent)] focus:outline-none"
                  />
                  <button type="button" onClick={addTodo} className="px-2.5 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] cursor-pointer">Add</button>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto vesper-scroll">
                  {visibleTodos.length === 0 ? (
                    <p className="text-[11px] text-[var(--vesper-text-subtle)]">No tasks for this day.</p>
                  ) : (
                    visibleTodos.map((t) => (
                      <div key={t.id} className="flex items-center gap-2 rounded border border-[var(--vesper-border)] bg-[var(--vesper-chrome)]/40 px-2 py-1.5">
                        <button type="button" onClick={() => toggleTodo(t.id)} aria-label="Toggle task" className={'w-4 h-4 shrink-0 rounded border text-[10px] leading-none flex items-center justify-center cursor-pointer ' + (t.done ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] border-[var(--vesper-accent)]' : 'border-[var(--vesper-border-strong)] text-transparent')}>?</button>
                        <span className={'flex-1 min-w-0 text-xs break-words ' + (t.done ? 'line-through text-[var(--vesper-text-subtle)]' : 'text-[var(--vesper-text)]')}>{t.text}</span>
                        <button type="button" onClick={() => removeTodo(t.id)} aria-label="Remove task" className="text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-text)] text-xs cursor-pointer">{'\u00D7'}</button>
                      </div>
                    ))
                  )}
                </div>
              </div>
                          <div className="md:col-span-2 p-4 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/90 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--vesper-text)]">Reminders</p>
                  <p className="text-[11px] text-[var(--vesper-text-muted)]">Fires a Windows notification while Peak is open</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    value={reminderText}
                    onChange={(e) => setReminderText(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addReminder(); } }}
                    placeholder="Add a reminder..."
                    className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-chrome)]/60 text-[var(--vesper-text)] placeholder:text-[var(--vesper-text-subtle)] focus:border-[var(--vesper-accent)] focus:outline-none"
                  />
                  <input
                    type="date"
                    value={reminderDate}
                    onChange={(e) => setReminderDate(e.target.value)}
                    aria-label="Reminder date"
                    className="px-2 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-chrome)]/60 text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
                  />
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    aria-label="Reminder time"
                    className="px-2 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-chrome)]/60 text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
                  />
                  <button type="button" onClick={addReminder} className="px-2.5 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] cursor-pointer">Add</button>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto vesper-scroll">
                  {reminders.length === 0 ? (
                    <p className="text-[11px] text-[var(--vesper-text-subtle)]">No reminders yet.</p>
                  ) : (
                    reminders.map((r) => (
                      <div key={r.id} className="flex items-center gap-2 rounded border border-[var(--vesper-border)] bg-[var(--vesper-chrome)]/40 px-2 py-1.5">
                        <span className={'flex-1 min-w-0 text-xs break-words ' + (r.notified ? 'text-[var(--vesper-text-subtle)]' : 'text-[var(--vesper-text)]')}>{r.text}</span>
                        <span className="text-[11px] tabular-nums text-[var(--vesper-text-muted)] shrink-0">{new Date(r.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                        <span className={'text-[10px] px-1.5 py-0.5 rounded shrink-0 ' + (r.notified ? 'bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-subtle)]' : 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]')}>{r.notified ? 'Sent' : 'Scheduled'}</span>
                        <button type="button" onClick={() => removeReminder(r.id)} aria-label="Remove reminder" className="text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-text)] text-xs cursor-pointer shrink-0">{'\u00D7'}</button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* PAGE 3: 2026 Recap (Local-first) */}
        <div className="w-1/3 h-full overflow-y-auto vesper-scroll">
          <div className="peak-polish relative z-10 max-w-4xl mx-auto px-6 py-10 sm:py-14 flex flex-col gap-6">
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
            onClick={() => setPageIndex((prev) => (prev > 0 ? ((prev - 1) as 0 | 1 | 2) : prev))}
            disabled={pageIndex === 0}
            aria-label="Previous home page"
            className="p-1 rounded-full text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          {([
            { idx: 0 as const, label: 'Home' },
            { idx: 1 as const, label: 'Widgets' },
            { idx: 2 as const, label: 'Recap' },
          ]).map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setPageIndex(p.idx)}
              aria-label={`${p.label} page`}
              className={`px-2.5 py-0.5 text-[11px] font-medium rounded-full transition-all cursor-pointer ${
                pageIndex === p.idx
                  ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)]'
                  : 'text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)]'
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPageIndex((prev) => (prev < 2 ? ((prev + 1) as 0 | 1 | 2) : prev))}
            disabled={pageIndex === 2}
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