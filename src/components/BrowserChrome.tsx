import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Plus,
  X,
  Lock,
  Shield,
  ShieldOff,
  Star,
  Bookmark,
  MessageSquare,
  Briefcase,
  User,
  EyeOff,
  Palette,
  KeyRound,
  Info,
  PanelLeft,
  PanelTop,
  Leaf,
  Moon,
  Sun,
  Pin,
  Columns2,
  MoreHorizontal,
  BookOpen,
  Minimize2,
  Copy,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
  ExternalLink,
  AppWindow,
  History as HistoryIcon,
  RefreshCw,
  FolderOpen,
  ChevronDown,
  Volume2,
  VolumeX,
  Settings,
  Home,
  Camera,
  Mic,
} from 'lucide-react';
import type {
  BookmarkCategory,
  BookmarkItem,
  BrowserTab,
  EcoSettings,
  ProfileId,
  ShieldSettings,
  TabGroupId,
  ThemePreferences,
} from '../types/browser';

const TAB_GROUP_META: Record<TabGroupId, { label: string; dot: string; bar: string }> = {
  work: { label: 'Work', dot: 'bg-indigo-500', bar: 'border-t-2 border-t-indigo-500' },
  media: { label: 'Media', dot: 'bg-rose-500', bar: 'border-t-2 border-t-rose-500' },
  shopping: { label: 'Shopping', dot: 'bg-amber-500', bar: 'border-t-2 border-t-amber-500' },
  social: { label: 'Social', dot: 'bg-sky-500', bar: 'border-t-2 border-t-sky-500' },
};
import { INTERNAL_PAGES, WALLPAPERS, isInternalUrl } from '../data/defaults';
import { getHistory } from '../utils/history';
import { EcoPopover, ShieldPopover } from './Popovers';
import { PWAInstallButton } from './PWAInstallButton';

interface BrowserChromeProps {
  profileId: ProfileId;
  isPrivate: boolean;
  tabs: BrowserTab[];
  activeTab: BrowserTab;
  bookmarks: BookmarkItem[];
  pinnedFolders?: BookmarkCategory[];
  shield: ShieldSettings;
  eco: EcoSettings;
  theme: ThemePreferences;
  sessionBlocked: number;
  isDesktop: boolean;
  socialsOpen: boolean;
  addressFocusSignal: number;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onDuplicateTab?: (id: string) => void;
  onSplitWithTab?: (leftTabId: string, rightTabId: string) => void;
  onToggleTabPin?: (id: string) => void;
  onToggleTabMute?: (id: string) => void;
  onToggleTabSleep?: (id: string) => void;
  onToggleTabKeepAwake?: (id: string) => void;
  onMoveTabToNewWindow?: (id: string) => void;
  onReorderTab?: (fromId: string, toId: string) => void;
  onNewWindow?: () => void;
  onOpenProfileWindow?: (profile: ProfileId) => void;
  onNewPrivateWindow?: () => void;
  onSetTabGroup?: (id: string, group: TabGroupId | undefined) => void;
  onCycleTabGroup?: (id: string) => void;
  closedTabCount?: number;
  onReopenClosedTab?: () => void;
  zoomFactor?: number;
  onZoomChange?: (next: number) => void;
  onOpenFind?: () => void;
  onOpenTabSearch?: () => void;
  onOpenReaderMode?: () => void;
  onOpenSitePassport?: () => void;
  vaultUnlocked?: boolean;
  vaultMatchCount?: number;
  onOpenSettings?: () => void;
  onGoHome?: () => void;
  onTakeScreenshot?: (mode: 'copy' | 'save') => void;
  onNewTab: (url?: string) => void;
  onOpenPage?: (url: string) => void;
  onNavigate: (url: string) => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onSwitchProfile: (profile: ProfileId) => void;
  onTogglePrivate: () => void;
  onToggleBookmarkCurrent: () => void;
  onAddCurrentToBar?: () => void;
  onUpdateBookmark?: (id: string, patch: Partial<BookmarkItem>) => void;
  onDeleteBookmark?: (id: string) => void;
  onTogglePinnedFolder?: (category: BookmarkCategory) => void;
  onOpenBookmarkFolder?: (category: BookmarkCategory) => void;
  onToggleBookmarksBar: () => void;
  onToggleShield: () => void;
  onToggleYoutubeSkip: () => void;
  onToggleDoh: () => void;
  onUpdateEco: (patch: Partial<EcoSettings>) => void;
  onSleepAllIdle: () => void;
  onWakeAllTabs?: () => void;
  onToggleSocials: () => void;
  onSendToWebPanel?: (url: string, title?: string) => void;
  onToggleTabLayout: () => void;
  onToggleSimpleMode: () => void;
  onOpenDownloads?: () => void;
  updateReady?: boolean;
  onOpenUpdates?: () => void;
  activeDownloadCount?: number;
  onStartTour: () => void;
  splitViewOpen: boolean;
  splitPair?: { left: string; right: string } | null;
  onUnsplit?: () => void;
  onToggleSplitView: () => void;
  children: React.ReactNode;
}

function getTabDomainLabel(url: string): string {
  if (isInternalUrl(url)) {
    return url.replace(/^(peak|vesper):\/\//, '');
  }
  try {
    return new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function BrowserChrome({
  profileId,
  isPrivate,
  tabs,
  activeTab,
  bookmarks,
  pinnedFolders = [],
  shield,
  eco,
  theme,
  sessionBlocked,
  isDesktop,
  socialsOpen,
  addressFocusSignal,
  onSelectTab,
  onCloseTab,
  onDuplicateTab,
  onSplitWithTab,
  onToggleTabPin,
  onToggleTabMute,
  onToggleTabSleep,
  onToggleTabKeepAwake,
  onMoveTabToNewWindow,
  onReorderTab,
  onNewWindow,
  onOpenProfileWindow,
  onNewPrivateWindow,
  onSetTabGroup,
  onCycleTabGroup,
  closedTabCount = 0,
  onReopenClosedTab,
  zoomFactor = 1,
  onZoomChange,
  onOpenFind,
  onOpenTabSearch,
  onOpenReaderMode,
  onOpenSitePassport,
  vaultUnlocked = false,
  vaultMatchCount = 0,
  onOpenSettings,
  onGoHome,
  onTakeScreenshot,
  onNewTab,
  onOpenPage,
  onNavigate,
  onBack,
  onForward,
  onReload,
  onSwitchProfile,
  onTogglePrivate,
  onToggleBookmarkCurrent,
  onAddCurrentToBar,
  onUpdateBookmark,
  onDeleteBookmark,
  onTogglePinnedFolder,
  onOpenBookmarkFolder,
  onToggleBookmarksBar,
  onToggleShield,
  onToggleYoutubeSkip,
  onToggleDoh,
  onUpdateEco,
  onSleepAllIdle,
  onWakeAllTabs,
  onToggleSocials,
  onSendToWebPanel,
  onToggleTabLayout,
  onToggleSimpleMode,
  onOpenDownloads,
  updateReady = false,
  onOpenUpdates,
  activeDownloadCount = 0,
  onStartTour,
  splitViewOpen,
  splitPair,
  onUnsplit,
  onToggleSplitView,
  children,
}: BrowserChromeProps) {
  const [addressValue, setAddressValue] = useState(activeTab.url);
  const [addressFocused, setAddressFocused] = useState(false);
  const [addressDirty, setAddressDirty] = useState(false);
  const activeUrlRef = useRef(activeTab.url);
  activeUrlRef.current = activeTab.url;
  const [suggestIdx, setSuggestIdx] = useState(-1);
  const [shieldPopoverOpen, setShieldPopoverOpen] = useState(false);
  const [ecoPopoverOpen, setEcoPopoverOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tabMenu, setTabMenu] = useState<{ tabId: string; x: number; y: number } | null>(null);
  const [barMenu, setBarMenu] = useState<{ x: number; y: number; bookmarkId: string | null } | null>(null);
  const [openFolderMenu, setOpenFolderMenu] = useState<{ category: BookmarkCategory; x: number; y: number } | null>(null);
  const [renamingBarId, setRenamingBarId] = useState<string | null>(null);
  const [hoverCard, setHoverCard] = useState<{ tab: BrowserTab; x: number; y: number } | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const [splitPickerOpen, setSplitPickerOpen] = useState(false);
  const addressRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const tabMenuRef = useRef<HTMLDivElement>(null);
  const selectOnMouseUpRef = useRef(false);
  const [googleVoiceOpen, setGoogleVoiceOpen] = useState(false);
  const googleVoiceRef = useRef<(HTMLElement & {
    executeJavaScript?: (code: string, userGesture?: boolean) => Promise<unknown>;
    focus?: () => void;
  }) | null>(null);
  const googleVoicePartition = isPrivate
    ? 'incognito'
    : profileId === 'work'
    ? 'persist:work'
    : 'persist:standard';

  const isSimple = Boolean(theme.simpleMode);
  const openPage = onOpenPage ?? onNavigate;

  useEffect(() => {
    if (!googleVoiceOpen) return;
    const el = googleVoiceRef.current as (HTMLElement & { getWebContentsId?: () => number }) | null;
    if (!el) return;
    let disposed = false;

    const getWcId = () => {
      try {
        return typeof el.getWebContentsId === 'function' ? el.getWebContentsId() : undefined;
      } catch {
        return undefined;
      }
    };

    const triggerTrustedClick = () => {
      if (disposed) return;
      const wcId = getWcId();
      if (typeof wcId === 'number' && window.peakDesktop?.clickGoogleVoiceMic) {
        void window.peakDesktop.clickGoogleVoiceMic(wcId);
      }
    };

    const onLoad = () => {
      if (disposed) return;
      window.setTimeout(triggerTrustedClick, 150);
    };

    const onNav = (event: Event) => {
      const navEv = event as Event & { url?: string; isMainFrame?: boolean };
      if (navEv.isMainFrame === false) return;
      const nextUrl = navEv.url || '';
      try {
        const parsed = new URL(nextUrl);
        if (parsed.hostname.endsWith('google.com') || parsed.hostname.endsWith('google.com.ph')) {
          if (parsed.pathname === '/search') {
            const q = parsed.searchParams.get('q');
            if (q && q.trim()) {
              setGoogleVoiceOpen(false);
              navigateFromQuery(q.trim());
            }
          }
          return;
        }
        // Google voice navigated directly to a site (e.g. facebook.com)
        setGoogleVoiceOpen(false);
        navigateFromQuery(nextUrl);
      } catch {
        // ignore
      }
    };

    el.addEventListener('dom-ready', onLoad);
    el.addEventListener('did-finish-load', onLoad);
    el.addEventListener('did-stop-loading', onLoad);
    el.addEventListener('did-navigate', onNav);
    el.addEventListener('did-navigate-in-page', onNav);

    const initialTimer = window.setTimeout(triggerTrustedClick, 500);

    return () => {
      disposed = true;
      window.clearTimeout(initialTimer);
      el.removeEventListener('dom-ready', onLoad);
      el.removeEventListener('did-finish-load', onLoad);
      el.removeEventListener('did-stop-loading', onLoad);
      el.removeEventListener('did-navigate', onNav);
      el.removeEventListener('did-navigate-in-page', onNav);
    };
  }, [googleVoiceOpen]);

  useEffect(() => {
    if (!addressFocused) {
      setAddressValue(activeTab.url === 'peak://newtab' ? '' : activeTab.url);
    }
  }, [activeTab.url, activeTab.id, addressFocused]);

  // Only focus the address bar when a NEW focus request arrives (Ctrl+L, new tab).
  // It used to re-run on every page URL change and steal focus from web pages.
  useEffect(() => {
    if (addressFocusSignal <= 0) return;
    const raf = window.requestAnimationFrame(() => {
      if (activeUrlRef.current === 'peak://newtab') {
        setAddressValue('');
      }
      addressRef.current?.focus();
      addressRef.current?.select();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [addressFocusSignal]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!openFolderMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenFolderMenu(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openFolderMenu]);

  useEffect(() => {
    if (!tabMenu) return;
    const onDown = (e: MouseEvent) => {
      if (tabMenuRef.current && !tabMenuRef.current.contains(e.target as Node)) {
        setTabMenu(null);
        setSplitPickerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTabMenu(null);
        setSplitPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [tabMenu]);

  const isBookmarked = useMemo(
    () =>
      !isInternalUrl(activeTab.url) &&
      bookmarks.some(
        (b) => b.url.toLowerCase().replace(/\/+$/, '') === activeTab.url.toLowerCase().replace(/\/+$/, '')
      ),
    [bookmarks, activeTab.url]
  );

  const pinnedBookmarks = useMemo(
    () => bookmarks.filter((b) => b.pinnedToBar),
    [bookmarks]
  );

  const sleepingTabCount = useMemo(
    () => tabs.filter((t) => t.sleeping).length,
    [tabs]
  );

  const suggestions = useMemo(() => {
    if (!addressFocused || !addressDirty) return [];
    const q = addressValue.trim().toLowerCase();
    const internalMatches = INTERNAL_PAGES.filter(
      (p) => !q || p.url.includes(q) || p.title.toLowerCase().includes(q)
    ).map((p) => ({ kind: 'internal' as const, title: p.title, url: p.url, subtitle: p.subtitle }));

    const bmMatches = q
      ? bookmarks
          .filter((b) => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q))
          .slice(0, 4)
          .map((b) => ({ kind: 'bookmark' as const, title: b.title, url: b.url, subtitle: b.category }))
      : [];

    const seen = new Set<string>(bmMatches.map((b) => b.url));
    const histMatches: { kind: 'history'; title: string; url: string; subtitle: string }[] = [];
    if (q.length >= 2 && !isPrivate) {
      for (const h of getHistory(profileId).slice(0, 1500)) {
        if (histMatches.length >= 4) break;
        if (seen.has(h.url)) continue;
        if (h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)) {
          seen.add(h.url);
          histMatches.push({ kind: 'history', title: h.title || h.url, url: h.url, subtitle: 'History' });
        }
      }
    }

    return [...internalMatches, ...bmMatches, ...histMatches].slice(0, 10);
  }, [addressFocused, addressDirty, addressValue, bookmarks, isPrivate, profileId]);

  const isCompact = theme.density === 'compact';
  const sidebarBgSrc =
    !isPrivate && theme.wallpaper !== 'none' && (theme.sidebarWallpaper ?? true)
      ? theme.wallpaper === 'custom'
        ? theme.customWallpaper ?? null
        : WALLPAPERS.find((w) => w.id === theme.wallpaper)?.src ?? null
      : null;
  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.history.length - 1;

  const navigateFromQuery = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    let target = trimmed;
    if (isInternalUrl(trimmed) || /^https?:\/\//i.test(trimmed)) {
      target = trimmed;
    } else if (/^[^\s]+\.[^\s]{2,}$/.test(trimmed)) {
      target = `https://${trimmed}`;
    } else {
      target = `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
    }
    setAddressFocused(false);
    addressRef.current?.blur();
    onNavigate(target);
  };

  const submitAddress = (e: React.FormEvent) => {
    e.preventDefault();
    const picked = suggestIdx >= 0 ? suggestions[suggestIdx] : undefined;
    if (picked) {
      setSuggestIdx(-1);
      setAddressFocused(false);
      addressRef.current?.blur();
      onNavigate(picked.url);
      return;
    }
    navigateFromQuery(addressValue);
  };

  const toggleVoiceSearch = () => {
    setGoogleVoiceOpen((v) => !v);
    setAddressFocused(false);
  };

  const closeAllPopovers = () => {
    setShieldPopoverOpen(false);
    setEcoPopoverOpen(false);
    setMenuOpen(false);
    setGoogleVoiceOpen(false);
  };

  const renderTabButton = (tab: BrowserTab, vertical: boolean) => {
    if (tab.id === splitPair?.right) return null;
    const partner =
      tab.id === splitPair?.left ? tabs.find((t) => t.id === splitPair?.right) : undefined;
    const active = tab.id === activeTab.id;
    const isSleeping = Boolean(tab.sleeping && !active);
    const isKeptAwake = Boolean(tab.keepAwake && !isInternalUrl(tab.url));
    const groupMeta = tab.group ? TAB_GROUP_META[tab.group] : null;
    const hoverTip = [
      tab.title,
      groupMeta ? `[${groupMeta.label}]` : '',
      !isInternalUrl(tab.url) ? `· ${getTabDomainLabel(tab.url)}` : '',
      isKeptAwake ? '(Never sleep — live in background)' : '',
      isSleeping ? '(Sleeping — click to wake)' : '',
      onCycleTabGroup ? '· Right-click for options' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <div
        key={tab.id}
        role="tab"
        aria-selected={active}
        onClick={() => {
          if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
          setHoverCard(null);
          onSelectTab(tab.id);
        }}
        onAuxClick={(e) => {
          if (e.button !== 1 || tabs.length <= 1) return;
          e.preventDefault();
          e.stopPropagation();
          onCloseTab(tab.id);
        }}
        onMouseEnter={(e) => {
          if (dragTabId || tabMenu) return;
          const rect = e.currentTarget.getBoundingClientRect();
          if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = window.setTimeout(() => {
            const x = vertical
              ? Math.min(rect.right + 8, window.innerWidth - 292)
              : Math.max(8, Math.min(rect.left, window.innerWidth - 292));
            const y = vertical
              ? Math.max(8, Math.min(rect.top, window.innerHeight - 130))
              : rect.bottom + 6;
            setHoverCard({ tab, x, y });
          }, 380);
        }}
        onMouseLeave={() => {
          if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = null;
          setHoverCard(null);
        }}
        draggable={Boolean(onReorderTab)}
        onDragStart={(e) => {
          setDragTabId(tab.id);
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', tab.id);
        }}
        onDragOver={(e) => {
          if (!dragTabId) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverTabId !== tab.id) setDragOverTabId(tab.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (dragTabId && onReorderTab) onReorderTab(dragTabId, tab.id);
          setDragTabId(null);
          setDragOverTabId(null);
        }}
        onDragEnd={() => {
          setDragTabId(null);
          setDragOverTabId(null);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          const x = Math.min(e.clientX, window.innerWidth - 252);
          const y = Math.min(e.clientY, window.innerHeight - 380);
          setSplitPickerOpen(false);
          setTabMenu({ tabId: tab.id, x: Math.max(8, x), y: Math.max(8, y) });
        }}
        title={hoverTip}
        className={`group flex items-center gap-1.5 cursor-pointer select-none ${
          dragTabId === tab.id ? 'opacity-40' : ''
        } ${
          dragOverTabId === tab.id && dragTabId && dragTabId !== tab.id
            ? 'ring-1 ring-inset ring-[var(--vesper-accent)]'
            : ''
        } ${
          theme.reduceMotion ? '' : 'transition-all duration-150'
        } ${
          vertical
            ? `w-full px-2.5 ${isCompact ? 'py-1.5' : 'py-2'} rounded-[var(--vesper-radius-sm)]`
            : `${isCompact ? 'h-8 px-2.5' : 'h-9 px-3'} max-w-[220px] ${active ? 'min-w-[160px]' : 'min-w-[44px]'} flex-1 basis-0 overflow-hidden rounded-t-[var(--vesper-radius-sm)] border-r border-[var(--vesper-border)]/70 ${groupMeta ? groupMeta.bar : ''}`
        } ${
          active
            ? 'bg-[var(--vesper-surface-hover)] text-[var(--vesper-text)] font-semibold shadow-md ring-2 ring-inset ring-[var(--vesper-accent)]'
            : isSleeping
            ? 'text-[var(--vesper-text-subtle)] opacity-75 hover:opacity-100 hover:bg-[var(--vesper-surface-hover)]'
            : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
        }`}
      >
        {groupMeta && vertical && (
          <span className={`w-2 h-2 rounded-full ${groupMeta.dot} shrink-0`} />
        )}
        {isSleeping ? (
          <Moon
            className="w-3 h-3 text-[var(--vesper-success)] shrink-0"
            aria-label="Sleeping tab"
          />
        ) : isKeptAwake ? (
          <Sun
            className="w-3 h-3 text-[var(--vesper-warning)] shrink-0"
            aria-label="Kept awake tab"
          />
        ) : tab.pinned ? (
          <Pin
            className="w-3 h-3 text-[var(--vesper-accent)] shrink-0"
            aria-label="Pinned tab"
          />
        ) : tab.favicon ? (
          <img
            src={tab.favicon}
            alt=""
            className="w-3.5 h-3.5 rounded-[3px] shrink-0 object-contain"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : groupMeta && !vertical ? (
          <span className={`w-2 h-2 rounded-full ${groupMeta.dot} shrink-0`} />
        ) : null}
        <span className="truncate text-xs flex-1">
          {tab.title || getTabDomainLabel(tab.url)}
          {partner ? ` | ${partner.title || getTabDomainLabel(partner.url)}` : ''}
        </span>
        {(tab.audible || tab.muted) && onToggleTabMute && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleTabMute(tab.id);
            }}
            title={tab.muted ? 'Unmute tab' : 'Mute tab'}
            aria-label={tab.muted ? `Unmute ${tab.title}` : `Mute ${tab.title}`}
            className={`p-0.5 rounded shrink-0 cursor-pointer transition-colors ${
              tab.muted
                ? 'text-[var(--vesper-warning)] hover:bg-[var(--vesper-border)]/60'
                : 'text-[var(--vesper-accent)] hover:bg-[var(--vesper-border)]/60'
            }`}
          >
            {tab.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
          </button>
        )}
        {tabs.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCloseTab(tab.id);
            }}
            aria-label={`Close ${tab.title}`}
            className="p-0.5 rounded opacity-60 group-hover:opacity-100 hover:bg-[var(--vesper-border)]/60 transition-opacity shrink-0 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      className="flex flex-col h-[100dvh] w-full overflow-hidden bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {/* Top Horizontal Tab Bar (always visible on mobile; desktop when horizontal) */}
      <div
        className={`${
          theme.tabLayout === 'vertical' ? 'flex md:hidden' : 'flex'
        } items-end gap-2 px-3 pt-2 bg-[var(--vesper-chrome)] border-b border-[var(--vesper-border)] shrink-0`}
      >
        <button
          type="button"
          onClick={() => openPage('peak://newtab')}
          className="font-display font-bold text-sm tracking-tight text-[var(--vesper-text)] pb-2 pr-3 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img
            src="/pwa-192x192.png"
            alt=""
            className="w-4 h-4 rounded-[4px] shrink-0"
          />
          Peak
        </button>

        <div
          role="tablist"
          aria-label="Open browser tabs"
          className="flex items-end flex-1 min-w-0 overflow-x-auto no-scrollbar gap-0.5"
        >
          {tabs.map((t) => renderTabButton(t, false))}
          {onOpenTabSearch && (
            <button
              type="button"
              onClick={onOpenTabSearch}
              title="Search open tabs (Ctrl+Shift+A)"
              aria-label="Search open tabs"
              className={`${isCompact ? 'h-8 w-8' : 'h-9 w-9'} flex items-center justify-center rounded-t-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] shrink-0 cursor-pointer`}
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNewTab('peak://newtab')}
            title="New tab"
            aria-label="New tab"
            className={`${isCompact ? 'h-8 w-8' : 'h-9 w-9'} flex items-center justify-center rounded-t-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] shrink-0 cursor-pointer`}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Profile + Private Mode */}
        <div className="flex items-center gap-1.5 pb-1.5 shrink-0">
          {!isSimple && (
            <div className="hidden sm:flex items-center rounded-[var(--vesper-radius-sm)] p-0.5 bg-[var(--vesper-canvas)] border border-[var(--vesper-border)]">
              <button
                type="button"
                onClick={() => onSwitchProfile('standard')}
                className={`px-2 py-1 text-[11px] font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  profileId === 'standard' && !isPrivate
                    ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-sm'
                    : 'text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)]'
                }`}
              >
                <User className="w-3 h-3" />
                Standard
              </button>
              <button
                type="button"
                onClick={() => onSwitchProfile('work')}
                className={`px-2 py-1 text-[11px] font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  profileId === 'work' && !isPrivate
                    ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-sm'
                    : 'text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)]'
                }`}
              >
                <Briefcase className="w-3 h-3" />
                Work
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onTogglePrivate}
            title="Toggle Private mode"
            className={`px-2.5 py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isPrivate
                ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)]'
                : 'border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)]'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            {isPrivate ? 'Exit Private' : 'Private'}
          </button>
        </div>
      </div>

      {/* Main Toolbar / Omnibox */}
      <div
        className={`flex items-center gap-2 px-3 ${
          isCompact ? 'py-1.5' : 'py-2'
        } bg-[var(--vesper-surface)] border-b border-[var(--vesper-border)] shrink-0 z-30`}
      >
        {/* Navigation Controls */}
        <div className="flex items-center gap-0.5 shrink-0">
          {theme.tabLayout === 'vertical' && (
            <button
              type="button"
              onClick={() => openPage('peak://newtab')}
              className="hidden md:inline font-display font-bold text-sm tracking-tight text-[var(--vesper-text)] pr-2.5 mr-1 border-r border-[var(--vesper-border)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Peak
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            aria-label="Back"
            className="p-2 sm:p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onForward}
            disabled={!canGoForward}
            aria-label="Forward"
            className="p-2 sm:p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onReload}
            aria-label="Reload"
            className="p-2 sm:p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          {onGoHome && (
            <button
              type="button"
              onClick={onGoHome}
              title="Home"
              aria-label="Home"
              className="p-2 sm:p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Omnibox / Address Bar */}
        <div className="relative flex-1 min-w-0">
          <form onSubmit={submitAddress} className="relative flex items-center">
            {isInternalUrl(activeTab.url) ? (
              <span className="absolute left-3 text-[var(--vesper-text-subtle)] pointer-events-none flex items-center">
                <KeyRound className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onOpenSitePassport?.()}
                title="Site Passport — Permissions, Vault Autofill & Forget This Site"
                aria-label="Open Site Passport"
                className="absolute left-2 p-1 rounded hover:bg-[var(--vesper-surface-hover)] flex items-center cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-[var(--vesper-success)]" />
              </button>
            )}
            <input
              ref={addressRef}
              type="text"
              value={addressValue}
              onFocus={(e) => {
                setAddressFocused(true);
                setAddressDirty(false);
                closeAllPopovers();
                if (activeTab.url === 'peak://newtab') {
                  setAddressValue('');
                } else {
                  selectOnMouseUpRef.current = true;
                  e.currentTarget.select();
                }
              }}
              onMouseUp={(e) => {
                if (selectOnMouseUpRef.current) {
                  e.preventDefault();
                  selectOnMouseUpRef.current = false;
                }
              }}
              onBlur={() => {
                selectOnMouseUpRef.current = false;
                setTimeout(() => {
                  setAddressFocused(false);
                  setAddressDirty(false);
                }, 150);
              }}
              onChange={(e) => {
                setAddressValue(e.target.value);
                setAddressDirty(true);
                setSuggestIdx(-1);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && suggestions.length > 0) {
                  e.preventDefault();
                  setSuggestIdx((i) => Math.min(i + 1, suggestions.length - 1));
                } else if (e.key === 'ArrowUp' && suggestions.length > 0) {
                  e.preventDefault();
                  setSuggestIdx((i) => Math.max(i - 1, -1));
                }
              }}
              placeholder="Search Google or enter URL"
              aria-label="Address bar"
              className={`w-full pl-9 ${
                isInternalUrl(activeTab.url)
                  ? 'pr-10'
                  : onZoomChange
                    ? Math.abs(zoomFactor - 1) > 0.01
                      ? 'pr-60'
                      : 'pr-52'
                    : 'pr-32'
              } ${
                isCompact ? 'py-1.5 text-xs' : 'py-2 text-[13px]'
              } font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)] placeholder:text-[var(--vesper-text-subtle)] focus:border-[var(--vesper-accent)] focus:bg-[var(--vesper-surface)] focus:outline-none transition-colors`}
            />
            <div className="absolute right-2 flex items-center gap-0.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={toggleVoiceSearch}
                title={googleVoiceOpen ? 'Close Google voice search' : 'Search with voice (Google)'}
                aria-label={googleVoiceOpen ? 'Close Google voice search' : 'Search with voice'}
                aria-pressed={googleVoiceOpen}
                className={`p-1 rounded cursor-pointer transition-colors ${
                  googleVoiceOpen
                    ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                    : 'hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-accent)]'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
              </button>
              {!isInternalUrl(activeTab.url) && (
                <>
                {onZoomChange && (
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onZoomChange(Math.max(0.5, Number((zoomFactor - 0.1).toFixed(2))))}
                      title="Zoom out (Ctrl+- or Ctrl+Scroll down)"
                      aria-label="Zoom out"
                      className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-text)] cursor-pointer"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onZoomChange(1)}
                      title="Reset zoom to 100% (Ctrl+0)"
                      aria-label="Reset zoom to 100%"
                      className={`min-w-[38px] px-1 py-0.5 text-[10px] font-mono tabular-nums rounded text-center cursor-pointer transition-colors ${
                        Math.abs(zoomFactor - 1) > 0.01
                          ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)] hover:opacity-85'
                          : 'text-[var(--vesper-text-subtle)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
                      }`}
                    >
                      {Math.round(zoomFactor * 100)}%
                    </button>
                    <button
                      type="button"
                      onClick={() => onZoomChange(Math.min(2.5, Number((zoomFactor + 0.1).toFixed(2))))}
                      title="Zoom in (Ctrl++ or Ctrl+Scroll up)"
                      aria-label="Zoom in"
                      className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-text)] cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    {Math.abs(zoomFactor - 1) > 0.01 && (
                      <button
                        type="button"
                        onClick={() => onZoomChange(1)}
                        title="Reset zoom to 100% (Ctrl+0)"
                        aria-label="Reset zoom to 100%"
                        className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-accent)] hover:opacity-85 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                    <span className="w-px h-3.5 bg-[var(--vesper-border)] mx-0.5" aria-hidden="true" />
                  </div>
                )}
                {onOpenSitePassport && (
                  <button
                    type="button"
                    onClick={onOpenSitePassport}
                    title={
                      vaultUnlocked && vaultMatchCount > 0
                        ? `${vaultMatchCount} saved Vault login${vaultMatchCount === 1 ? '' : 's'} — click to autofill`
                        : vaultUnlocked
                          ? 'Vault Autofill & Site Passport'
                          : 'Unlock Vault / Site Passport'
                    }
                    aria-label="Vault Autofill and Site Passport"
                    className="relative p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-accent)] cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {vaultUnlocked && vaultMatchCount > 0 && (
                      <span
                        className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-[var(--vesper-accent)]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                )}
                {onOpenReaderMode && (
                  <button
                    type="button"
                    onClick={onOpenReaderMode}
                    title="Reader Mode (Alt+R)"
                    aria-label="Open Reader Mode"
                    className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-accent)] cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onToggleBookmarkCurrent}
                  aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
                  className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      isBookmarked
                        ? 'fill-[var(--vesper-warning)] text-[var(--vesper-warning)]'
                        : 'text-[var(--vesper-text-subtle)]'
                    }`}
                  />
                </button>
                </>
              )}
            </div>
          </form>

          {googleVoiceOpen && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-2xl overflow-hidden">
              <div className="px-3 py-2 border-b border-[var(--vesper-border)] flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-medium">
                  <Mic className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                  Speak now — Google voice search
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setGoogleVoiceOpen(false)}
                  className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                  aria-label="Close voice search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="h-[260px] bg-white">
                {isDesktop ? (
                  React.createElement('webview', {
                    key: `google-voice-${profileId}-${isPrivate ? 'p' : 'n'}`,
                    ref: googleVoiceRef,
                    src: 'https://www.google.com/',
                    partition: googleVoicePartition,
                    allowpopups: 'true',
                    style: { width: '100%', height: '100%' },
                  })
                ) : (
                  <iframe
                    title="Google voice search"
                    src="https://www.google.com/"
                    allow="microphone"
                    className="w-full h-full border-0"
                  />
                )}
              </div>
            </div>
          )}

          {addressFocused && !googleVoiceOpen && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] shadow-xl overflow-hidden divide-y divide-[var(--vesper-border)]">
              {suggestions.map((s, si) => (
                <button
                  key={`${s.kind}-${s.url}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setAddressFocused(false);
                    onNavigate(s.url);
                  }}
                  className={`w-full px-3.5 py-2 flex items-center justify-between gap-3 text-left hover:bg-[var(--vesper-surface-hover)] cursor-pointer ${
                    si === suggestIdx ? 'bg-[var(--vesper-accent-soft)]' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[var(--vesper-text)] truncate">
                      {s.title}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--vesper-text-subtle)] truncate">
                      {s.url}
                    </p>
                  </div>
                  <span className="text-[11px] text-[var(--vesper-text-muted)] whitespace-nowrap shrink-0">
                    {s.subtitle}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Toolbar Actions (decluttered automatically in Simple Mode!) */}
        <div className="flex items-center gap-1 shrink-0 relative">
          {!isSimple && (
            <>
              {/* Eco Memory Saver */}
              <div className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => {
                    setEcoPopoverOpen((v) => !v);
                    setShieldPopoverOpen(false);
                    setMenuOpen(false);
                  }}
                  aria-label="Tabs and idle sleep"
                  title="Tabs & Sleep"
                  className={`px-2 py-1.5 rounded-[var(--vesper-radius-sm)] text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    eco.mode === 'eco'
                      ? 'text-[var(--vesper-success)] hover:bg-[var(--vesper-surface-hover)]'
                      : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
                  }`}
                >
                  <Leaf className="w-4 h-4" />
                  {sleepingTabCount > 0 && (
                    <span className="hidden xl:inline font-mono tabular-nums text-[11px]">
                      {sleepingTabCount}
                    </span>
                  )}
                </button>
                <EcoPopover
                  open={ecoPopoverOpen}
                  onClose={() => setEcoPopoverOpen(false)}
                  eco={eco}
                  tabs={tabs}
                  onUpdateEco={onUpdateEco}
                  onSleepAllIdle={onSleepAllIdle}
                  onWakeAllTabs={onWakeAllTabs}
                  onOpenFullEco={() => openPage('peak://eco')}
                />
              </div>
            </>
          )}

          {/* Shield stays visible even in Simple Mode */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShieldPopoverOpen((v) => !v);
                setEcoPopoverOpen(false);
                setMenuOpen(false);
              }}
              aria-label="Ad-blocker and shield"
              className={`px-2 py-1.5 rounded-[var(--vesper-radius-sm)] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                shield.enabled
                  ? 'text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)]'
                  : 'text-[var(--vesper-text-subtle)] hover:bg-[var(--vesper-surface-hover)]'
              }`}
            >
              {shield.enabled ? (
                <Shield className="w-4 h-4 text-[var(--vesper-success)]" />
              ) : (
                <ShieldOff className="w-4 h-4 text-[var(--vesper-text-subtle)]" />
              )}
              {!isSimple && isDesktop && (
                <span className="hidden md:inline font-mono tabular-nums text-[11px]">
                  {shield.enabled ? sessionBlocked : 'Off'}
                </span>
              )}
            </button>
            <ShieldPopover
              open={shieldPopoverOpen}
              onClose={() => setShieldPopoverOpen(false)}
              shield={shield}
              currentUrl={activeTab.url}
              sessionBlocked={sessionBlocked}
              isDesktop={isDesktop}
              onToggleShield={onToggleShield}
              onToggleYoutubeSkip={onToggleYoutubeSkip}
              onToggleDoh={onToggleDoh}
              onOpenFullShield={() => openPage('peak://shield')}
            />
          </div>

          {!isSimple && (
            <>

              {updateReady && onOpenUpdates && (
                <button
                  type="button"
                  onClick={onOpenUpdates}
                  title="An update is ready to install"
                  className="flex px-2.5 py-1.5 rounded-[var(--vesper-radius-sm)] text-xs font-semibold items-center gap-1.5 bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:opacity-90 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Update ready
                </button>
              )}
              {onOpenDownloads && (
                <button type="button" onClick={onOpenDownloads} title="Downloads (Ctrl+J)" className="hidden sm:flex px-2 py-1.5 rounded-[var(--vesper-radius-sm)] text-xs font-medium items-center gap-1 text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer">
                  <span>Downloads</span>
                  {activeDownloadCount > 0 && <span className="px-1.5 rounded-full text-[10px] font-mono bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]">{activeDownloadCount}</span>}
                </button>
              )}
              <button
                type="button"
                onClick={onToggleSplitView}
                title="Toggle side-by-side Split View"
                aria-label="Toggle Split View"
                className={`hidden md:flex px-2 py-1.5 rounded-[var(--vesper-radius-sm)] text-[11px] font-medium items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  splitViewOpen
                    ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                    : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Split</span>
              </button>

              <button
                type="button"
                onClick={onToggleTabLayout}
                title={
                  theme.tabLayout === 'vertical'
                    ? 'Switch to horizontal top tabs'
                    : 'Switch to vertical sidebar tabs'
                }
                aria-label={
                  theme.tabLayout === 'vertical'
                    ? 'Switch to horizontal top tabs'
                    : 'Switch to vertical sidebar tabs'
                }
                className="hidden md:flex px-2.5 py-1.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[11px] font-medium text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {theme.tabLayout === 'vertical' ? (
                  <>
                    <PanelTop className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                    <span>Top tabs</span>
                  </>
                ) : (
                  <>
                    <PanelLeft className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                    <span>Side tabs</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleBookmarksBar}
                title={
                  theme.showBookmarksBar
                    ? 'Hide bookmarks bar (Ctrl+Shift+B)'
                    : 'Show bookmarks bar (Ctrl+Shift+B)'
                }
                aria-label={theme.showBookmarksBar ? 'Hide bookmarks bar' : 'Show bookmarks bar'}
                className={`hidden sm:flex p-1.5 rounded-[var(--vesper-radius-sm)] transition-colors shrink-0 cursor-pointer ${
                  theme.showBookmarksBar
                    ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                    : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
                }`}
              >
                <Bookmark className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleSocials}
                title="Web Panels"
                aria-label="Toggle Web Panels"
                className={`hidden sm:flex px-2.5 py-1.5 rounded-[var(--vesper-radius-sm)] text-xs font-medium items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  socialsOpen
                    ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)]'
                    : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                <span className="hidden lg:inline">Panels</span>
              </button>
            </>
          )}

          {/* Unified Menu (holds every feature in Simple Mode and on mobile) */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => {
                setMenuOpen((v) => !v);
                setShieldPopoverOpen(false);
                setEcoPopoverOpen(false);
              }}
              aria-label="Open Peak menu"
              title="All tools, Simple Mode & Help"
              className={`p-2 sm:p-1.5 rounded-[var(--vesper-radius-sm)] transition-colors cursor-pointer ${
                menuOpen
                  ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                  : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
              }`}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="fixed sm:absolute right-3 sm:right-0 top-[96px] sm:top-full sm:mt-2 w-[264px] max-w-[calc(100vw-24px)] max-h-[75dvh] overflow-y-auto vesper-scroll z-50 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-xl py-1.5"
              >
                {/* Simple Mode & Layout */}
                <div className="px-3 py-1.5 border-b border-[var(--vesper-border)] space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      onToggleSimpleMode();
                      setMenuOpen(false);
                    }}
                    className="w-full px-2 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Minimize2 className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                      Simple Mode
                    </span>
                    <span className="text-[11px] font-medium text-[var(--vesper-text-muted)]">
                      {isSimple ? 'On' : 'Off'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleTabLayout();
                      setMenuOpen(false);
                    }}
                    className="w-full px-2 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      {theme.tabLayout === 'vertical' ? (
                        <PanelTop className="w-3.5 h-3.5" />
                      ) : (
                        <PanelLeft className="w-3.5 h-3.5" />
                      )}
                      {theme.tabLayout === 'vertical' ? 'Switch to Top Tabs' : 'Switch to Side Tabs'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleBookmarksBar();
                      setMenuOpen(false);
                    }}
                    className="w-full px-2 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Bookmark className="w-3.5 h-3.5" />
                      {theme.showBookmarksBar ? 'Hide Bookmarks Bar' : 'Show Bookmarks Bar'}
                    </span>
                    <span className="text-[11px] font-medium text-[var(--vesper-text-muted)]">
                      {theme.showBookmarksBar ? 'On' : 'Off'}
                    </span>
                  </button>
                </div>

                {/* Profiles & Multi-Window (great for multiple monitors) */}
                <div className="px-3 py-1.5 border-b border-[var(--vesper-border)] space-y-1.5">
                  <p className="px-2 text-[11px] text-[var(--vesper-text-subtle)]">
                    Profile (switch in this window)
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSwitchProfile('standard');
                        setMenuOpen(false);
                      }}
                      className={`py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] cursor-pointer ${
                        profileId === 'standard' && !isPrivate
                          ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                          : 'hover:bg-[var(--vesper-surface-hover)]'
                      }`}
                    >
                      Standard
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSwitchProfile('work');
                        setMenuOpen(false);
                      }}
                      className={`py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] cursor-pointer ${
                        profileId === 'work' && !isPrivate
                          ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                          : 'hover:bg-[var(--vesper-surface-hover)]'
                      }`}
                    >
                      Work
                    </button>
                  </div>

                  {(onNewWindow || onOpenProfileWindow || onNewPrivateWindow) && (
                    <div className="pt-1 border-t border-[var(--vesper-border)]/70 space-y-0.5 text-xs">
                      {onNewWindow && (
                        <button
                          type="button"
                          onClick={() => {
                            onNewWindow();
                            setMenuOpen(false);
                          }}
                          className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center justify-between gap-2 text-left cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <AppWindow className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                            New window
                          </span>
                          <span className="text-[10px] font-mono text-[var(--vesper-text-subtle)]">Ctrl+N</span>
                        </button>
                      )}
                      {onOpenProfileWindow && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onOpenProfileWindow('standard');
                              setMenuOpen(false);
                            }}
                            className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                            Open Standard in new window
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onOpenProfileWindow('work');
                              setMenuOpen(false);
                            }}
                            className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                            Open Work in new window
                          </button>
                        </>
                      )}
                      {onNewPrivateWindow && (
                        <button
                          type="button"
                          onClick={() => {
                            onNewPrivateWindow();
                            setMenuOpen(false);
                          }}
                          className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center justify-between gap-2 text-left cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <EyeOff className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                            New Private window
                          </span>
                          <span className="text-[10px] font-mono text-[var(--vesper-text-subtle)]">Ctrl+Shift+N</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Tools */}
                <div className="px-3 py-1.5 border-b border-[var(--vesper-border)] space-y-0.5 text-xs">
                  {[
                    { label: 'Bookmarks & Auto-Sort', url: 'peak://bookmarks', icon: Bookmark },
                    { label: 'Shield & Ad-Blocker', url: 'peak://shield', icon: Shield },
                    { label: 'Tabs & Sleep', url: 'peak://eco', icon: Leaf },
                    { label: 'Encrypted Vault (E2EE)', url: 'peak://vault', icon: KeyRound },
                    { label: 'History (Ctrl+H)', url: 'peak://history', icon: HistoryIcon },
                    { label: 'Updates', url: 'peak://updates', icon: RefreshCw },
                    { label: 'Command palette (Ctrl+K)', url: 'peak://command-palette', icon: Search },
                    { label: 'Themes & Wallpapers', url: 'peak://themes', icon: Palette },
                  ].map(({ label, url, icon: Icon }) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => {
                        openPage(url);
                        setMenuOpen(false);
                      }}
                      className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Icon className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                      {label}
                    </button>
                  ))}

                  {onTakeScreenshot && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onTakeScreenshot('save');
                          setMenuOpen(false);
                        }}
                        className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                        Save screenshot (PNG)…
                      </button>
                    </>
                  )}
                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenSettings();
                        setMenuOpen(false);
                      }}
                      className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                      Settings (Home, Downloads &amp; Zoom)
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onToggleSplitView();
                      setMenuOpen(false);
                    }}
                    className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
                  >
                    <Columns2 className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                    {splitViewOpen ? 'Close Split View' : 'Open Split View'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleSocials();
                      setMenuOpen(false);
                    }}
                    className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                    {socialsOpen ? 'Hide Web Panels' : 'Open Web Panels'}
                  </button>

                  {onOpenFind && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenFind();
                        setMenuOpen(false);
                      }}
                      className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Search className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                        Find in page
                      </span>
                      <span className="text-[10px] font-mono text-[var(--vesper-text-subtle)]">Ctrl+F</span>
                    </button>
                  )}

                  {onReopenClosedTab && (
                    <button
                      type="button"
                      disabled={closedTabCount === 0}
                      onClick={() => {
                        onReopenClosedTab();
                        setMenuOpen(false);
                      }}
                      className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center justify-between gap-2 text-left disabled:opacity-40 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <RotateCcw className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                        Reopen closed tab
                      </span>
                      <span className="text-[10px] font-mono text-[var(--vesper-text-subtle)]">
                        Ctrl+Shift+T
                      </span>
                    </button>
                  )}

                  {onZoomChange && (
                    <div className="px-2 py-1.5 flex items-center justify-between gap-2">
                      <span className="text-[var(--vesper-text-muted)]">Zoom</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onZoomChange(Math.max(0.5, Number((zoomFactor - 0.1).toFixed(2))))}
                          aria-label="Zoom out"
                          className="p-1 rounded border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                        >
                          <ZoomOut className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onZoomChange(1)}
                          title="Reset zoom"
                          className="px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded hover:bg-[var(--vesper-surface-hover)] cursor-pointer min-w-[42px] text-center"
                        >
                          {Math.round(zoomFactor * 100)}%
                        </button>
                        <button
                          type="button"
                          onClick={() => onZoomChange(Math.min(2.5, Number((zoomFactor + 0.1).toFixed(2))))}
                          aria-label="Zoom in"
                          className="p-1 rounded border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                        >
                          <ZoomIn className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Help, Tour & Legal */}
                <div className="px-3 py-1.5 space-y-0.5 text-xs">
                  <PWAInstallButton
                    variant="menu"
                    onAction={() => setMenuOpen(false)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onStartTour();
                      setMenuOpen(false);
                    }}
                    className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                    Take Quick Tour
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openPage('peak://guide');
                      setMenuOpen(false);
                    }}
                    className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                    User Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openPage('peak://about');
                      setMenuOpen(false);
                    }}
                    className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                    Support, Donate &amp; Legal
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bookmarks Bar (hidden automatically in Simple Mode for calm chrome) */}
      {theme.showBookmarksBar && !isSimple && (
        <div
          onContextMenu={(e) => {
            e.preventDefault();
            setBarMenu({ x: e.clientX, y: e.clientY, bookmarkId: null });
          }}
          className="flex items-center gap-1 px-3 py-1 bg-[var(--vesper-chrome)] border-b border-[var(--vesper-border)] overflow-x-auto vesper-scroll shrink-0"
        >
          {pinnedFolders.map((cat) => {
            const count = bookmarks.filter((b) => b.category === cat).length;
            const isOpen = openFolderMenu?.category === cat;
            return (
              <button
                key={`folder-${cat}`}
                type="button"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setOpenFolderMenu((prev) =>
                    prev?.category === cat
                      ? null
                      : {
                          category: cat,
                          x: Math.max(8, Math.min(rect.left, window.innerWidth - 280)),
                          y: rect.bottom + 4,
                        }
                  );
                }}
                className={`px-2 py-0.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isOpen
                    ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                    : 'text-[var(--vesper-text)] bg-[var(--vesper-surface)]/60 hover:bg-[var(--vesper-surface)] border border-[var(--vesper-border)]/70'
                }`}
              >
                <FolderOpen className="w-3 h-3 text-[var(--vesper-accent)] shrink-0" />
                <span>{cat}</span>
                <span className="text-[10px] font-mono text-[var(--vesper-text-subtle)]">{count}</span>
                <ChevronDown className="w-3 h-3 text-[var(--vesper-text-subtle)] shrink-0" />
              </button>
            );
          })}
          {pinnedFolders.length > 0 && pinnedBookmarks.length > 0 && (
            <span className="mx-0.5 text-[var(--vesper-border-strong)] select-none">|</span>
          )}
          {pinnedBookmarks.length === 0 && pinnedFolders.length === 0 && (
            <span className="text-[11px] text-[var(--vesper-text-subtle)] whitespace-nowrap px-1">
              Pin sites or folders from Bookmarks to keep them here.
            </span>
          )}
          {pinnedBookmarks.map((bm) =>
            renamingBarId === bm.id ? (
              <input
                key={bm.id}
                autoFocus
                defaultValue={bm.title}
                maxLength={80}
                onFocus={(e) => e.currentTarget.select()}
                onBlur={(e) => {
                  const v = e.currentTarget.value.trim();
                  if (v && v !== bm.title) onUpdateBookmark?.(bm.id, { title: v });
                  setRenamingBarId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                  if (e.key === 'Escape') {
                    e.currentTarget.value = bm.title;
                    e.currentTarget.blur();
                  }
                }}
                className="w-36 px-2 py-0.5 text-[11px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-accent)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] outline-none shrink-0"
              />
            ) : (
            <button
              key={bm.id}
              type="button"
              onClick={() => onNewTab(bm.url)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setBarMenu({ x: e.clientX, y: e.clientY, bookmarkId: bm.id });
              }}
              className="px-2 py-0.5 text-[11px] font-medium text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] hover:bg-[var(--vesper-surface)] rounded-[var(--vesper-radius-sm)] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {bm.favicon && (
                <img
                  src={bm.favicon}
                  alt=""
                  className="w-3.5 h-3.5 rounded-[3px] shrink-0 object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              )}
              {bm.title}
            </button>
            )
          )}
          <span className="mx-1 text-[var(--vesper-border-strong)] select-none">|</span>
          <button
            type="button"
            onClick={() => openPage('peak://bookmarks')}
            className="px-2 py-0.5 text-[11px] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-accent)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            All bookmarks
          </button>
          <button
            type="button"
            onClick={onToggleBookmarksBar}
            className="ml-auto px-2 py-0.5 text-[11px] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-text)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Hide bar
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {theme.tabLayout === 'vertical' && (
          <aside data-peak-sidebar-wallpaper={(theme.sidebarWallpaper ?? true) ? 'true' : 'false'} className="relative isolate hidden md:flex flex-col w-[236px] shrink-0 bg-[var(--vesper-chrome)] border-r border-[var(--vesper-border)] overflow-hidden">
            {sidebarBgSrc && (
              <>
                <div
                  aria-hidden
                  className="absolute inset-0 -z-10 pointer-events-none"
                  style={{
                    backgroundImage: `url("${sidebarBgSrc}")`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'left center',
                    filter: 'blur(10px)',
                    transform: 'scale(1.2)',
                  }}
                />
                <div
                  aria-hidden
                  className="absolute inset-0 -z-10 pointer-events-none"
                  style={{ background: 'color-mix(in srgb, var(--vesper-chrome) 70%, transparent)' }}
                />
              </>
            )}
            <div className="p-2.5 border-b border-[var(--vesper-border)] space-y-2">
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)]">
                <button
                  type="button"
                  onClick={() => onSwitchProfile('standard')}
                  className={`py-1 text-[11px] font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] flex items-center justify-center gap-1 cursor-pointer ${
                    profileId === 'standard' && !isPrivate
                      ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-sm'
                      : 'text-[var(--vesper-text-muted)]'
                  }`}
                >
                  <User className="w-3 h-3" />
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchProfile('work')}
                  className={`py-1 text-[11px] font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] flex items-center justify-center gap-1 cursor-pointer ${
                    profileId === 'work' && !isPrivate
                      ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-sm'
                      : 'text-[var(--vesper-text-muted)]'
                  }`}
                >
                  <Briefcase className="w-3 h-3" />
                  Work
                </button>
              </div>
              <button
                type="button"
                onClick={onTogglePrivate}
                className={`w-full py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isPrivate
                    ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)]'
                    : 'border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)]'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                {isPrivate ? 'Exit Private Mode' : 'Private Window'}
              </button>

              <button
                type="button"
                onClick={onToggleTabLayout}
                className="w-full py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <PanelTop className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                Switch to horizontal tabs
              </button>
            </div>

            <div className="flex-1 overflow-y-auto vesper-scroll p-2 space-y-1">
              <div className="flex items-center justify-between px-1.5 pb-1">
                <span className="text-[11px] font-medium text-[var(--vesper-text-subtle)] tabular-nums">
                  Tabs · {tabs.length}
                  {sleepingTabCount > 0 ? ` (${sleepingTabCount} asleep)` : ''}
                </span>
                <div className="flex items-center gap-0.5">
                  {onOpenTabSearch && (
                    <button
                      type="button"
                      onClick={onOpenTabSearch}
                      title="Search open tabs (Ctrl+Shift+A)"
                      aria-label="Search open tabs"
                      className="p-1 rounded text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNewTab('peak://newtab')}
                    aria-label="New tab"
                  className="p-1 rounded text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {tabs.map((t) => renderTabButton(t, true))}
            </div>

            {!isSimple && (
              <div className="p-2 border-t border-[var(--vesper-border)] space-y-0.5">
                {INTERNAL_PAGES.slice(1).map((page) => (
                  <button
                    key={page.url}
                    type="button"
                    onClick={() => openPage(page.url)}
                    className={`w-full px-2.5 py-1.5 text-left text-xs rounded-[var(--vesper-radius-sm)] transition-colors cursor-pointer ${
                      activeTab.url === page.url
                        ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)] font-medium'
                        : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
                    }`}
                  >
                    {page.title}
                  </button>
                ))}
              </div>
            )}
          </aside>
        )}

        {children}
      </div>

      {/* Right-Click Tab Context Menu (Chrome-style: Duplicate, Split with..., Pin, Sleep, Group, Reopen, Close) */}
      {barMenu && (() => {
        const bm = barMenu.bookmarkId ? bookmarks.find((b) => b.id === barMenu.bookmarkId) : null;
        const close = () => setBarMenu(null);
        type Item = { label: string; run: () => void; danger?: boolean; disabled?: boolean } | 'sep';
        const items: Item[] = bm
          ? [
              { label: 'Open in new tab', run: () => onNewTab(bm.url) },
              {
                label: 'Open in new window',
                run: () => {
                  void window.peakDesktop?.openNewWindow?.({ profile: profileId, initialUrl: bm.url, isPrivate });
                },
              },
              { label: 'Copy link', run: () => void navigator.clipboard?.writeText(bm.url).catch(() => {}) },
              'sep',
              { label: 'Rename', run: () => setRenamingBarId(bm.id) },
              { label: 'Remove from bar', run: () => onUpdateBookmark?.(bm.id, { pinnedToBar: false }) },
              { label: 'Delete bookmark', run: () => onDeleteBookmark?.(bm.id), danger: true },
            ]
          : [
              {
                label: 'Add this page to bookmarks bar',
                run: () => onAddCurrentToBar?.(),
                disabled: isInternalUrl(activeTab.url) || !onAddCurrentToBar,
              },
              { label: 'All bookmarks', run: () => openPage('peak://bookmarks') },
              'sep',
              { label: 'Hide bookmarks bar', run: onToggleBookmarksBar },
            ];
        return (
          <div
            className="fixed inset-0 z-[90]"
            onMouseDown={close}
            onContextMenu={(e) => {
              e.preventDefault();
              close();
            }}
          >
            <div
              role="menu"
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                left: Math.max(4, Math.min(barMenu.x, window.innerWidth - 240)),
                top: Math.max(4, Math.min(barMenu.y, window.innerHeight - 220)),
              }}
              className="fixed min-w-[220px] py-1.5 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-2xl text-xs"
            >
              {items.map((item, i) =>
                item === 'sep' ? (
                  <div key={`s${i}`} className="my-1 border-t border-[var(--vesper-border)]" />
                ) : (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      close();
                      item.run();
                    }}
                    className={`w-full px-3 py-1.5 text-left hover:bg-[var(--vesper-surface-hover)] disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer ${
                      item.danger ? 'text-[var(--vesper-danger)]' : ''
                    }`}
                  >
                    {item.label}
                  </button>
                )
              )}
            </div>
          </div>
        );
      })()}

      {openFolderMenu && (() => {
        const items = bookmarks.filter((b) => b.category === openFolderMenu.category);
        const closeFolder = () => setOpenFolderMenu(null);
        return (
          <div className="fixed inset-0 z-[90]" onMouseDown={closeFolder}>
            <div
              role="menu"
              onMouseDown={(e) => e.stopPropagation()}
              style={{ left: openFolderMenu.x, top: openFolderMenu.y }}
              className="fixed w-[272px] max-h-[65dvh] flex flex-col rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-2xl overflow-hidden text-xs"
            >
              <div className="px-3 py-2 border-b border-[var(--vesper-border)] flex items-center justify-between gap-2 shrink-0">
                <span className="font-semibold flex items-center gap-1.5 truncate">
                  <FolderOpen className="w-3.5 h-3.5 text-[var(--vesper-accent)] shrink-0" />
                  {openFolderMenu.category}
                </span>
                <span className="text-[11px] font-mono text-[var(--vesper-text-subtle)] shrink-0">
                  {items.length}
                </span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll py-1">
                {items.length === 0 ? (
                  <p className="px-3 py-4 text-[11px] text-[var(--vesper-text-muted)] text-center">
                    No bookmarks in this folder yet.
                  </p>
                ) : (
                  items.map((bm) => (
                    <button
                      key={bm.id}
                      type="button"
                      onClick={() => {
                        onNewTab(bm.url);
                        closeFolder();
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 cursor-pointer"
                    >
                      {bm.favicon ? (
                        <img
                          src={bm.favicon}
                          alt=""
                          className="w-3.5 h-3.5 rounded-[3px] shrink-0 object-contain"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <Bookmark className="w-3 h-3 text-[var(--vesper-text-subtle)] shrink-0" />
                      )}
                      <span className="truncate flex-1">{bm.title}</span>
                    </button>
                  ))
                )}
              </div>
              <div className="border-t border-[var(--vesper-border)] py-1 shrink-0 bg-[var(--vesper-canvas)]/60">
                {items.length > 0 && onOpenBookmarkFolder && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenBookmarkFolder(openFolderMenu.category);
                      closeFolder();
                    }}
                    className="w-full px-3 py-1.5 text-left font-medium text-[var(--vesper-accent)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                  >
                    Open all in tabs ({items.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    openPage('peak://bookmarks');
                    closeFolder();
                  }}
                  className="w-full px-3 py-1.5 text-left text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                >
                  Manage in Bookmarks
                </button>
                {onTogglePinnedFolder && (
                  <button
                    type="button"
                    onClick={() => {
                      onTogglePinnedFolder(openFolderMenu.category);
                      closeFolder();
                    }}
                    className="w-full px-3 py-1.5 text-left text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                  >
                    Unpin folder from bar
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {hoverCard && !tabMenu && !dragTabId && (() => {
        const t = hoverCard.tab;
        const isInternal = isInternalUrl(t.url);
        const statuses: string[] = [];
        if (t.id === activeTab.id) statuses.push('Active');
        if (t.pinned) statuses.push('Pinned');
        if (t.audible) statuses.push('Playing audio');
        if (t.muted) statuses.push('Muted');
        if (t.sleeping && t.id !== activeTab.id) statuses.push('Sleeping');
        else if (t.keepAwake && !isInternal) statuses.push('Kept awake');
        if (t.group) statuses.push(TAB_GROUP_META[t.group].label);
        return (
          <div
            style={{ left: hoverCard.x, top: hoverCard.y }}
            className="fixed z-[85] w-[280px] pointer-events-none rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-xl p-3 space-y-1.5"
          >
            <div className="flex items-start gap-2">
              {t.favicon && (
                <img
                  src={t.favicon}
                  alt=""
                  className="w-4 h-4 rounded-[3px] shrink-0 mt-0.5 object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              )}
              <p className="text-xs font-semibold leading-snug line-clamp-2 break-words">
                {t.title || getTabDomainLabel(t.url)}
              </p>
            </div>
            <p className="text-[11px] font-mono text-[var(--vesper-text-subtle)] truncate">
              {isInternal ? t.url : getTabDomainLabel(t.url)}
            </p>
            {statuses.length > 0 && (
              <p className="text-[11px] text-[var(--vesper-accent)] font-medium">
                {statuses.join(' · ')}
              </p>
            )}
          </div>
        );
      })()}

      {tabMenu && (() => {
        const targetTab = tabs.find((t) => t.id === tabMenu.tabId);
        if (!targetTab) return null;
        const otherTabs = tabs.filter((t) => t.id !== targetTab.id);
        return (
          <div
            ref={tabMenuRef}
            role="menu"
            style={{ left: tabMenu.x, top: tabMenu.y }}
            className="fixed z-50 w-[240px] max-h-[calc(100dvh-16px)] overflow-y-auto vesper-scroll rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-xl py-1.5 text-xs"
          >
            {onDuplicateTab && (
              <button
                type="button"
                onClick={() => {
                  onDuplicateTab(targetTab.id);
                  setTabMenu(null);
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                Duplicate tab
              </button>
            )}

            {onMoveTabToNewWindow && (
              <button
                type="button"
                onClick={() => {
                  onMoveTabToNewWindow(targetTab.id);
                  setTabMenu(null);
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                Move tab to new window
              </button>
            )}

            {onSplitWithTab && (
              <div>
                <button
                  type="button"
                  disabled={otherTabs.length === 0}
                  onClick={() => setSplitPickerOpen((v) => !v)}
                  className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center justify-between gap-2 text-left disabled:opacity-40 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Columns2 className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                    Split view with…
                  </span>
                  <span className="text-[10px] text-[var(--vesper-text-subtle)]">
                    {splitPickerOpen ? '▾' : '▸'}
                  </span>
                </button>
                {splitPickerOpen && otherTabs.length > 0 && (
                  <div className="mx-1.5 my-1 max-h-40 overflow-y-auto vesper-scroll rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] py-1">
                    {otherTabs.map((other) => (
                      <button
                        key={other.id}
                        type="button"
                        onClick={() => {
                          onSplitWithTab(targetTab.id, other.id);
                          setTabMenu(null);
                          setSplitPickerOpen(false);
                        }}
                        className="w-full px-2.5 py-1.5 text-[11px] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left truncate cursor-pointer"
                        title={other.url}
                      >
                        <span className="truncate flex-1">
                          {other.title || getTabDomainLabel(other.url)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {splitPair?.left === targetTab.id && (
              <button
                type="button"
                onClick={() => {
                  onUnsplit?.();
                  setTabMenu(null);
                  setSplitPickerOpen(false);
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-accent)] flex items-center gap-2 text-left cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Unsplit view
              </button>
            )}

            {onToggleTabPin && (
              <button
                type="button"
                onClick={() => {
                  onToggleTabPin(targetTab.id);
                  setTabMenu(null);
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
              >
                <Pin className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                {targetTab.pinned ? 'Unpin tab' : 'Pin tab'}
              </button>
            )}

            {onToggleTabMute && !isInternalUrl(targetTab.url) && (
              <button
                type="button"
                onClick={() => {
                  onToggleTabMute(targetTab.id);
                  setTabMenu(null);
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
              >
                {targetTab.muted ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                    Unmute tab
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                    Mute tab
                  </>
                )}
              </button>
            )}

            {onToggleTabKeepAwake && !isInternalUrl(targetTab.url) && (
              <button
                type="button"
                onClick={() => {
                  onToggleTabKeepAwake(targetTab.id);
                  setTabMenu(null);
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
              >
                {targetTab.keepAwake ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                    Allow tab to sleep (default)
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-[var(--vesper-warning)]" />
                    Keep tab awake (never sleep)
                  </>
                )}
              </button>
            )}

            {onToggleTabSleep &&
              !targetTab.keepAwake &&
              targetTab.id !== activeTab.id &&
              !isInternalUrl(targetTab.url) && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleTabSleep(targetTab.id);
                    setTabMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
                >
                  {targetTab.sleeping ? (
                    <>
                      <Sun className="w-3.5 h-3.5 text-[var(--vesper-warning)]" />
                      Wake tab
                    </>
                  ) : (
                    <>
                      <Moon className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                      Sleep tab now
                    </>
                  )}
                </button>
              )}

            {(onSetTabGroup || onCycleTabGroup) && (
              <div className="px-3 py-1.5 border-y border-[var(--vesper-border)] my-1">
                <p className="text-[10px] text-[var(--vesper-text-subtle)] mb-1.5">Color group</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (onSetTabGroup) onSetTabGroup(targetTab.id, undefined);
                      setTabMenu(null);
                    }}
                    title="No group"
                    className={`w-5 h-5 rounded-full border flex items-center justify-center text-[10px] cursor-pointer ${
                      !targetTab.group
                        ? 'border-[var(--vesper-accent)] text-[var(--vesper-accent)]'
                        : 'border-[var(--vesper-border-strong)] text-[var(--vesper-text-subtle)]'
                    }`}
                  >
                    ×
                  </button>
                  {(['work', 'media', 'shopping', 'social'] as TabGroupId[]).map((gid) => (
                    <button
                      key={gid}
                      type="button"
                      title={TAB_GROUP_META[gid].label}
                      onClick={() => {
                        if (onSetTabGroup) onSetTabGroup(targetTab.id, gid);
                        else if (onCycleTabGroup) onCycleTabGroup(targetTab.id);
                        setTabMenu(null);
                      }}
                      className={`w-5 h-5 rounded-full ${TAB_GROUP_META[gid].dot} cursor-pointer ${
                        targetTab.group === gid
                          ? 'ring-2 ring-offset-1 ring-[var(--vesper-text)]'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {onReopenClosedTab && (
              <button
                type="button"
                disabled={closedTabCount === 0}
                onClick={() => {
                  onReopenClosedTab();
                  setTabMenu(null);
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center justify-between gap-2 text-left disabled:opacity-40 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <RotateCcw className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                  Reopen closed tab
                </span>
                <span className="text-[10px] font-mono text-[var(--vesper-text-subtle)]">
                  Ctrl+Shift+T
                </span>
              </button>
            )}

            {onSendToWebPanel && targetTab.url && (
              <button
                type="button"
                onClick={() => {
                  onSendToWebPanel(targetTab.url, targetTab.title);
                  setTabMenu(null);
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
              >
                <PanelLeft className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                Send to Web Panel
              </button>
            )}

            {tabs.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  onCloseTab(targetTab.id);
                  setTabMenu(null);
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-danger)] flex items-center gap-2 text-left cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Close tab
              </button>
            )}
          </div>
        );
      })()}
    </div>
  );
}
