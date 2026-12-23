import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  PageContextMenuPayload,
  UpdateStatus,
  BookmarkCategory,
  BookmarkItem,
  BrowserTab,
  CustomFilterRule,
  DownloadEntry,
  EcoSettings,
  EncryptedEnvelope,
  PendingPermissionRequest,
  ProfileId,
  ProfileState,
  SitePermissionDecision,
  SitePermissionKey,
  SitePermissionRule,
  SocialAccount,
  SocialPlatformId,
  SocialStatusNote,
  TabGroupId,
  ThemePreferences,
  HomeSettingsState,
  VaultItem,
} from './types/browser';
import {
  INTERNAL_PAGES,
  createDefaultEco,
  createDefaultProfile,
  createDefaultShield,
  createDefaultSocials,
  createNewTab,
  isInternalUrl,
  normalizeInternalUrl,
} from './data/defaults';
import { classifyBookmark, extractDomain, normalizeUrlKey } from './utils/bookmarks';
import { changeVaultPassphrase, reencryptVaultWithDek } from './utils/crypto';
import { BrowserChrome } from './components/BrowserChrome';
import { SocialsDrawer } from './components/SocialsDrawer';
import { NewTabPage } from './components/pages/NewTabPage';
import { WebViewport } from './components/pages/WebViewport';
import { SplitViewPane } from './components/SplitViewPane';
import { TourOverlay } from './components/TourOverlay';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PeakPageBackdrop, useWallpaperState } from './components/PeakPageBackdrop';
import { PermissionPrompt } from './components/PermissionPrompt';
import { DownloadsBar } from './components/DownloadsBar';
import { CommandPalette, type PaletteItem } from './components/CommandPalette';
import { recordNavigation, getHistory } from './utils/history';
import { PageContextMenu } from './components/PageContextMenu';
import { FindInPageBar } from './components/FindInPageBar';
import { TabSearchModal } from './components/TabSearchModal';
import { ReaderModeOverlay, type ReaderArticle } from './components/ReaderModeOverlay';
import { SitePassportModal } from './components/SitePassportModal';
import type { CapturedLoginPayload, VaultFillRequest } from './components/pages/WebViewport';
import { SettingsModal } from './components/SettingsModal';

// Internal pages load only when opened (faster startup)
const BookmarksPage = React.lazy(() =>
  import('./components/pages/BookmarksPage').then((m) => ({ default: m.BookmarksPage }))
);
const ShieldPage = React.lazy(() =>
  import('./components/pages/ShieldPage').then((m) => ({ default: m.ShieldPage }))
);
const EcoPage = React.lazy(() =>
  import('./components/pages/EcoPage').then((m) => ({ default: m.EcoPage }))
);
const VaultPage = React.lazy(() =>
  import('./components/pages/VaultPage').then((m) => ({ default: m.VaultPage }))
);
const ThemesPage = React.lazy(() =>
  import('./components/pages/ThemesPage').then((m) => ({ default: m.ThemesPage }))
);
const GuidePage = React.lazy(() =>
  import('./components/pages/GuidePage').then((m) => ({ default: m.GuidePage }))
);
const AboutPage = React.lazy(() =>
  import('./components/pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const DownloadsPage = React.lazy(() =>
  import('./components/pages/DownloadsPage').then((m) => ({ default: m.DownloadsPage }))
);
const HistoryPage = React.lazy(() =>
  import('./components/pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const UpdatesPage = React.lazy(() =>
  import('./components/pages/UpdatesPage').then((m) => ({ default: m.UpdatesPage }))
);

const PROFILES_STORAGE_KEY = 'peak_profiles_v1';
const LEGACY_PROFILES_KEY = 'vesper_profiles_v2';
const PROFILE_STORAGE_KEYS: Record<ProfileId, string> = {
  standard: 'peak_profile_standard_v1',
  work: 'peak_profile_work_v1',
};
const ACTIVE_PROFILE_KEY = 'peak_active_profile_v1';
const VAULT_STORAGE_KEY = 'vesper_vault_envelope_v1';
const VAULT_AUTOLOCK_KEY = 'peak_vault_autolock_min_v1';
const SITE_ZOOM_KEY = 'peak_site_zoom_v1';
const SESSION_SNAPSHOTS_KEY = 'peak_session_snapshots_v1';

interface SessionSnapshotTab {
  id: string;
  title: string;
  url: string;
  pinned: boolean;
  sleeping?: boolean;
}

interface SessionSnapshot {
  id: string;
  name: string;
  createdAt: number;
  activeTabId: string;
  tabs: SessionSnapshotTab[];
}

type SessionSnapshotMap = Record<string, SessionSnapshot[]>;


const PEAK_SITE_VISITS_KEY = 'peak_site_visits_v1';
function recordPeakSiteVisit(rawUrl: string) {
  try {
    if (!rawUrl || typeof rawUrl !== 'string') return;
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
    const domain = u.hostname.toLowerCase().replace(/^www\./, '');
    if (!domain) return;
    const raw = JSON.parse(window.localStorage.getItem(PEAK_SITE_VISITS_KEY) || '{}');
    const map = raw && typeof raw === 'object' ? raw : {};
    const prev = map[domain];
    map[domain] = {
      domain,
      url: u.toString(),
      count: (prev && typeof prev.count === 'number' ? prev.count : 0) + 1,
    };
    window.localStorage.setItem(PEAK_SITE_VISITS_KEY, JSON.stringify(map));
  } catch {}
}

function loadSessionSnapshots(): SessionSnapshotMap {
  try {
    const raw = JSON.parse(localStorage.getItem(SESSION_SNAPSHOTS_KEY) || '{}') as SessionSnapshotMap;
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

function saveSessionSnapshots(next: SessionSnapshotMap): void {
  try {
    localStorage.setItem(SESSION_SNAPSHOTS_KEY, JSON.stringify(next));
  } catch {}
}

function loadSiteZoomMap(): Record<string, number> {
  try {
    const raw = JSON.parse(localStorage.getItem(SITE_ZOOM_KEY) || '{}') as Record<string, unknown>;
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === 'number' && v >= 0.5 && v <= 2.5) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

interface LaunchOptions {
  profile: ProfileId | null;
  initialUrl: string | null;
  isPrivate: boolean;
  detached: boolean;
}

function readLaunchOptions(): LaunchOptions {
  if (typeof window === 'undefined') {
    return { profile: null, initialUrl: null, isPrivate: false, detached: false };
  }
  const params = new URLSearchParams(window.location.search);
  const rawProfile = params.get('profile');
  const profile: ProfileId | null =
    rawProfile === 'work' || rawProfile === 'standard' ? rawProfile : null;
  const rawUrl = params.get('url');
  let initialUrl: string | null = null;
  if (rawUrl && (/^https?:\/\//i.test(rawUrl) || /^peak:\/\/[a-z0-9-]+$/i.test(rawUrl))) {
    initialUrl = rawUrl;
  }
  return {
    profile,
    initialUrl,
    isPrivate: params.get('private') === '1',
    detached: params.get('detached') === '1',
  };
}

function mergeSharedProfilePrefs(target: ProfileState, incoming: ProfileState): ProfileState {
  return {
    ...target,
    bookmarks: incoming.bookmarks,
    pinnedFolders: incoming.pinnedFolders,
    socials: (() => {
      const existing = Array.isArray(incoming.socials) ? incoming.socials : [];
      const seen = new Set(existing.map((a) => a.id));
      const defaults = createDefaultSocials(incoming.id);
      const missing = defaults.filter((d) => !seen.has(d.id));
      return [...existing, ...missing];
    })(),
    socialNotes: incoming.socialNotes,
    shield: incoming.shield,
    sitePermissions: incoming.sitePermissions,
    eco: incoming.eco,
    theme: incoming.theme,
  };
}

function hydrateProfile(raw: ProfileState | undefined, id: ProfileId): ProfileState {
  if (!raw || !raw.tabs?.length) {
    return createDefaultProfile(id);
  }
  const normalizedTabs = raw.tabs.map((t) => ({
    ...t,
    url: normalizeInternalUrl(t.url),
    history: t.history.map(normalizeInternalUrl),
  }));
  const rawShield = (raw.shield ?? {}) as Partial<ProfileState['shield']>;
  const defaults = createDefaultShield();
  const cleanTabs = normalizedTabs.map((t) => {
    const cleaned =
      t.url === 'peak://vpn' || t.url === 'peak://lab'
        ? { ...t, url: 'peak://newtab', title: 'New Tab' }
        : t;
    return { ...cleaned, audible: false };
  });
  return {
    ...raw,
    tabs: cleanTabs,
    pinnedFolders: Array.isArray(raw.pinnedFolders) ? raw.pinnedFolders : [],
    socials: (() => {
      const existing = Array.isArray(raw.socials) ? raw.socials : [];
      const seen = new Set(existing.map((a) => a.id));
      const defaults = createDefaultSocials(id);
      const missing = defaults.filter((d) => !seen.has(d.id));
      return [...existing, ...missing];
    })(),
    shield: {
      enabled: typeof rawShield.enabled === 'boolean' ? rawShield.enabled : defaults.enabled,
      youtubeSkipEnabled:
        typeof rawShield.youtubeSkipEnabled === 'boolean'
          ? rawShield.youtubeSkipEnabled
          : defaults.youtubeSkipEnabled,
      dohEnabled:
        typeof rawShield.dohEnabled === 'boolean' ? rawShield.dohEnabled : defaults.dohEnabled,
      customRules: Array.isArray(rawShield.customRules) ? rawShield.customRules : [],
    },
    sitePermissions: Array.isArray(raw.sitePermissions) ? raw.sitePermissions : [],
    eco: raw.eco ? raw.eco : createDefaultEco(),
  };
}

const UI_MIGRATION_KEY = 'peak_ui_mig_v23';
const LEGACY_SEEDED_BOOKMARK_IDS = new Set([
  'bm-1', 'bm-2', 'bm-3', 'bm-4', 'bm-5', 'bm-6', 'bm-7', 'bm-8', 'bm-9', 'bm-10',
  'wbm-1', 'wbm-2', 'wbm-3', 'wbm-4', 'wbm-5', 'wbm-6', 'wbm-7',
]);

function applyOneTimeMigration(profiles: Record<ProfileId, ProfileState>): Record<ProfileId, ProfileState> {
  try {
    if (localStorage.getItem(UI_MIGRATION_KEY) === '1') return profiles;
    localStorage.setItem(UI_MIGRATION_KEY, '1');
  } catch {
    return profiles;
  }
  const clean = (p: ProfileState): ProfileState => ({
    ...p,
    theme: { ...p.theme, showBookmarksBar: false },
    bookmarks: p.bookmarks.filter((b) => !LEGACY_SEEDED_BOOKMARK_IDS.has(b.id)),
  });
  return { standard: clean(profiles.standard), work: clean(profiles.work) };
}

function loadInitialProfiles(): Record<ProfileId, ProfileState> {
  try {
    const stdRaw = localStorage.getItem(PROFILE_STORAGE_KEYS.standard);
    const workRaw = localStorage.getItem(PROFILE_STORAGE_KEYS.work);
    if (stdRaw || workRaw) {
      let legacy: Partial<Record<ProfileId, ProfileState>> | null = null;
      if (!stdRaw || !workRaw) {
        const legacyRaw =
          localStorage.getItem(PROFILES_STORAGE_KEY) ??
          localStorage.getItem(LEGACY_PROFILES_KEY);
        if (legacyRaw) legacy = JSON.parse(legacyRaw) as Partial<Record<ProfileId, ProfileState>>;
      }
      return applyOneTimeMigration({
        standard: hydrateProfile(
          stdRaw ? (JSON.parse(stdRaw) as ProfileState) : legacy?.standard,
          'standard'
        ),
        work: hydrateProfile(
          workRaw ? (JSON.parse(workRaw) as ProfileState) : legacy?.work,
          'work'
        ),
      });
    }

    const raw =
      localStorage.getItem(PROFILES_STORAGE_KEY) ??
      localStorage.getItem(LEGACY_PROFILES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<ProfileId, ProfileState>>;
      return applyOneTimeMigration({
        standard: hydrateProfile(parsed.standard, 'standard'),
        work: hydrateProfile(parsed.work, 'work'),
      });
    }
  } catch {
    // ignore corrupt storage
  }
  return {
    standard: createDefaultProfile('standard'),
    work: createDefaultProfile('work'),
  };
}

function loadInitialVaultEnvelope(): EncryptedEnvelope | null {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EncryptedEnvelope;
    if (parsed && parsed.ciphertext && parsed.salt && parsed.iv) {
      return parsed;
    }
  } catch {
    // ignore corrupt storage
  }
  return null;
}

function resolveTabTitle(url: string, fallback?: string): string {
  const normalized = normalizeInternalUrl(url);
  const internal = INTERNAL_PAGES.find((p) => p.url === normalized);
  if (internal) return internal.title;
  if (fallback) return fallback;
  return extractDomain(normalized);
}

function canSleepTab(
  tab: BrowserTab,
  activeTabId: string,
  eco: EcoSettings
): boolean {
  if (tab.id === activeTabId) return false;
  if (tab.keepAwake) return false;
  if (tab.audible) return false;
  if (isInternalUrl(tab.url)) return false;
  if (eco.keepPinnedAwake && tab.pinned) return false;
  const domain = extractDomain(tab.url).toLowerCase();
  if (eco.neverSleepDomains.some((d) => domain.includes(d.toLowerCase()))) {
    return false;
  }
  return true;
}

// PEAK_BOOKMARKLET_RUNNER
function isBookmarkletUrl(raw: string): boolean {
  return /^\s*(?:https?:\/\/)?javascript:/i.test(raw);
}
function decodeBookmarkletPercent(input: string): string {
  return input.replace(/%[0-9A-Fa-f]{2}/g, (hex) => {
    try {
      return decodeURIComponent(hex);
    } catch {
      return hex;
    }
  });
}
function extractBookmarkletCode(raw: string): string {
  const stripped = raw.replace(/^\s*(?:https?:\/\/)?javascript:/i, "").trim();
  if (!/%[0-9A-Fa-f]{2}/.test(stripped)) return stripped;
  const once = decodeBookmarkletPercent(stripped);
  if (!/%[0-9A-Fa-f]{2}/.test(once)) return once;
  return decodeBookmarkletPercent(once);
}
function toBase64Utf8(code: string): string {
  const bytes = new TextEncoder().encode(code);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
export default function App() {
  const launchOpts = useMemo<LaunchOptions>(() => readLaunchOptions(), []);
  const isDetachedWindow = launchOpts.detached;

  const [profiles, setProfiles] = useState<Record<ProfileId, ProfileState>>(() => {
    const loaded = loadInitialProfiles();
    if (launchOpts.initialUrl && !launchOpts.isPrivate) {
      const targetPid: ProfileId = launchOpts.profile ?? 'standard';
      const freshTab = createNewTab(normalizeInternalUrl(launchOpts.initialUrl), false);
      freshTab.title = resolveTabTitle(freshTab.url);
      if (launchOpts.detached) {
        return {
          ...loaded,
          [targetPid]: {
            ...loaded[targetPid],
            tabs: [freshTab],
            activeTabId: freshTab.id,
          },
        };
      }
      return {
        ...loaded,
        [targetPid]: {
          ...loaded[targetPid],
          tabs: [...loaded[targetPid].tabs, freshTab],
          activeTabId: freshTab.id,
        },
      };
    }
    return loaded;
  });
  const [profileId, setProfileId] = useState<ProfileId>(() => {
    if (launchOpts.profile) return launchOpts.profile;
    try {
      const saved = localStorage.getItem(ACTIVE_PROFILE_KEY);
      return saved === 'work' ? 'work' : 'standard';
    } catch {
      return 'standard';
    }
  });

  const lastSavedJsonRef = useRef<Record<ProfileId, string>>({
    standard: '',
    work: '',
  });
  const [windowNotice, setWindowNotice] = useState<string | null>(null);

  // Private tabs exist strictly in memory and are wiped when exiting Private Mode
  const [isPrivate, setIsPrivate] = useState<boolean>(launchOpts.isPrivate);
  const [privateTabs, setPrivateTabs] = useState<BrowserTab[]>(() => {
    if (!launchOpts.isPrivate) return [];
    const tab = createNewTab(
      launchOpts.initialUrl ? normalizeInternalUrl(launchOpts.initialUrl) : 'peak://newtab',
      true
    );
    tab.title = resolveTabTitle(tab.url);
    return [tab];
  });
  const [activePrivateTabId, setActivePrivateTabId] = useState<string>(() => '');
  const [privateNotes, setPrivateNotes] = useState<SocialStatusNote[]>([]);
  const [sessionSnapshots, setSessionSnapshots] = useState<SessionSnapshotMap>(() => loadSessionSnapshots());

  useEffect(() => {
    if (isPrivate && !activePrivateTabId && privateTabs.length > 0) {
      setActivePrivateTabId(privateTabs[0].id);
    }
  }, [isPrivate, activePrivateTabId, privateTabs]);

  // Vault state (encrypted envelope in localStorage; plaintext + DEK in memory only)
  const [vaultEnvelope, setVaultEnvelope] = useState<EncryptedEnvelope | null>(
    loadInitialVaultEnvelope
  );
  const [vaultItems, setVaultItems] = useState<VaultItem[] | null>(null);
  const [vaultDek, setVaultDek] = useState<Uint8Array | null>(null);
  const [vaultLegacyPass, setVaultLegacyPass] = useState<string | null>(null);
  const [vaultRecoveredMode, setVaultRecoveredMode] = useState(false);
  const [vaultAutoLockMinutes, setVaultAutoLockMinutes] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(VAULT_AUTOLOCK_KEY));
      return [0, 5, 15, 30].includes(saved) ? saved : 15;
    } catch {
      return 15;
    }
  });

  // UI transient states
  const [socialsOpen, setSocialsOpen] = useState(false);
  const [panelOverride, setPanelOverride] = useState<{ url: string; title?: string } | null>(null);
  const [splitPair, setSplitPair] = useState<{ left: string; right: string } | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [tabReloadKeys, setTabReloadKeys] = useState<Record<string, number>>({});
  const [addressFocusSignal, setAddressFocusSignal] = useState(0);
  const [desktopBlockedCounts, setDesktopBlockedCounts] = useState<Record<string, number>>({});
  const [permissionQueue, setPermissionQueue] = useState<PendingPermissionRequest[]>([]);
  const [closedTabs, setClosedTabs] = useState<BrowserTab[]>([]);
  const [siteZoomMap, setSiteZoomMap] = useState<Record<string, number>>(loadSiteZoomMap);
  const [zoomFactor, setZoomFactor] = useState<number>(1);
  const [tabSearchOpen, setTabSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sitePassportOpen, setSitePassportOpen] = useState(false);
  const [screenshotToast, setScreenshotToast] = useState<string | null>(null);
  const [homeSettings, setHomeSettings] = useState<HomeSettingsState>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('peak_home_settings_v1') || 'null');
      if (raw && typeof raw === 'object') {
        return {
          mode: raw.mode === 'custom' ? 'custom' : 'peak',
          customUrl: typeof raw.customUrl === 'string' ? raw.customUrl : 'https://www.google.com',
          useForNewTab: Boolean(raw.useForNewTab),
        };
      }
    } catch {
      // ignore storage errors
    }
    return { mode: 'peak', customUrl: 'https://www.google.com', useForNewTab: false };
  });
  const [vaultFillRequest, setVaultFillRequest] = useState<VaultFillRequest | null>(null);
  const [vaultFillNotice, setVaultFillNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [pendingLoginSave, setPendingLoginSave] = useState<(CapturedLoginPayload & { existingId?: string }) | null>(null);
  const [showPendingPw, setShowPendingPw] = useState(false);
  const [readerOpen, setReaderOpen] = useState(false);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [readerArticle, setReaderArticle] = useState<ReaderArticle | null>(null);
  const [readerRequestSeq, setReaderRequestSeq] = useState(0);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findSeq, setFindSeq] = useState(0);
  const [findForward, setFindForward] = useState(true);
  const [findMatches, setFindMatches] = useState<{ active: number; total: number }>({
    active: 0,
    total: 0,
  });
  const [downloads, setDownloads] = useState<DownloadEntry[]>([]);
  const [downloadsVisible, setDownloadsVisible] = useState(false);
  const [pageContextMenu, setPageContextMenu] = useState<PageContextMenuPayload | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null);

  useEffect(() => {
    const bridge = window.peakDesktop;
    if (!bridge?.getUpdateStatus) return;
    void bridge.getUpdateStatus().then((s) => s && setUpdateStatus(s)).catch(() => {});
    const off = bridge.onUpdateStatus?.((s) => setUpdateStatus(s));
    return () => off?.();
  }, []);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  const isDesktop =
    typeof window !== 'undefined' && Boolean(window.peakDesktop?.isElectron);
  const activePartition = isPrivate
    ? 'incognito'
    : profileId === 'work'
    ? 'persist:work'
    : 'persist:standard';
  const activeProfile = profiles[profileId];
  const wallpaper = useWallpaperState(activeProfile.theme, isPrivate);

  // Track OS theme preference for "system" mode
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  // Persist each profile independently so simultaneous Work & Standard windows never overwrite each other
  useEffect(() => {
    if (isDetachedWindow) return;
    const saveTimer = window.setTimeout(() => {
    (['standard', 'work'] as ProfileId[]).forEach((pid) => {
      try {
        const serialized = JSON.stringify(profiles[pid]);
        if (lastSavedJsonRef.current[pid] === '') {
          // Initialize cache from disk on first render without clobbering the other window's profile
          const existingDisk = localStorage.getItem(PROFILE_STORAGE_KEYS[pid]);
          if (pid === profileId || !existingDisk) {
            lastSavedJsonRef.current[pid] = serialized;
            localStorage.setItem(PROFILE_STORAGE_KEYS[pid], serialized);
          } else {
            lastSavedJsonRef.current[pid] = existingDisk;
          }
          return;
        }
        if (serialized !== lastSavedJsonRef.current[pid]) {
          lastSavedJsonRef.current[pid] = serialized;
          localStorage.setItem(PROFILE_STORAGE_KEYS[pid], serialized);
        }
      } catch {
        // storage quota exceeded
      }
    });
    }, 400);
    return () => window.clearTimeout(saveTimer);
  }, [profiles, profileId, isDetachedWindow]);

  // Live cross-window sync via native storage events (bookmarks, shield, theme, vault, other profile)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === VAULT_STORAGE_KEY) {
        setVaultEnvelope(loadInitialVaultEnvelope());
        return;
      }
      if (!e.newValue) return;
      const pid: ProfileId | null =
        e.key === PROFILE_STORAGE_KEYS.standard
          ? 'standard'
          : e.key === PROFILE_STORAGE_KEYS.work
          ? 'work'
          : null;
      if (!pid || e.newValue === lastSavedJsonRef.current[pid]) return;
      try {
        const incoming = hydrateProfile(JSON.parse(e.newValue) as ProfileState, pid);
        lastSavedJsonRef.current[pid] = e.newValue;
        setProfiles((prev) => {
          const nextProfile =
            pid !== profileId && !isDetachedWindow
              ? incoming
              : mergeSharedProfilePrefs(prev[pid], incoming);
          return { ...prev, [pid]: nextProfile };
        });
      } catch {
        // ignore corrupt external update
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [profileId, isDetachedWindow]);

  // Keep OS window title clear across multiple monitors
  useEffect(() => {
    const label = isPrivate
      ? 'Private'
      : profileId === 'work'
      ? 'Work'
      : 'Standard';
    document.title = `Peak (${label}) — Browser by FloresOps`;
  }, [profileId, isPrivate]);

  useEffect(() => {
    if (isDetachedWindow || launchOpts.profile || launchOpts.isPrivate) return;
    try {
      localStorage.setItem(ACTIVE_PROFILE_KEY, profileId);
    } catch {
      // ignore
    }
  }, [profileId, isDetachedWindow, launchOpts.profile, launchOpts.isPrivate]);

  const resolvedDark = useMemo(() => {
    if (isPrivate) return true;
    if (activeProfile.theme.mode === 'system') return systemDark;
    return activeProfile.theme.mode === 'dark';
  }, [isPrivate, activeProfile.theme.mode, systemDark]);

  // Apply semantic theme attributes directly to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedDark);
    root.setAttribute('data-theme', activeProfile.theme.palette);
    root.setAttribute('data-corners', activeProfile.theme.corners);
    root.setAttribute('data-private', isPrivate ? 'true' : 'false');
  }, [resolvedDark, activeProfile.theme.palette, activeProfile.theme.corners, isPrivate]);

  // Sync full Shield config (blocker, YouTube skipper, DoH, custom rules) to Electron
  useEffect(() => {
    window.peakDesktop?.syncShieldConfig({
      enabled: activeProfile.shield.enabled,
      youtubeSkipEnabled: activeProfile.shield.youtubeSkipEnabled,
      dohEnabled: activeProfile.shield.dohEnabled,
      customRules: activeProfile.shield.customRules.map((r) => ({
        domain: r.domain,
        type: r.type,
        enabled: r.enabled,
      })),
    });
  }, [activeProfile.shield]);

  // Read initial real blocked count and subscribe to throttled push updates (zero polling)
  useEffect(() => {
    if (!window.peakDesktop?.isElectron) return;
    let cancelled = false;
    void window.peakDesktop.getBlockedCount(activePartition).then((count) => {
      if (!cancelled) {
        setDesktopBlockedCounts((prev) => ({ ...prev, [activePartition]: count }));
      }
    });
    const unsubscribe = window.peakDesktop.onBlockedCountUpdated?.(({ partition, count }) => {
      setDesktopBlockedCounts((prev) => ({ ...prev, [partition]: count }));
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [activePartition]);

  // Sync saved site permissions for Standard & Work profiles to Electron (Private stays memory-only)
  useEffect(() => {
    const sync = window.peakDesktop?.syncSitePermissions;
    if (!sync) return;
    (['standard', 'work'] as ProfileId[]).forEach((pid) => {
      const partition = pid === 'work' ? 'persist:work' : 'persist:standard';
      const rules = (profiles[pid].sitePermissions ?? []).map((r) => ({
        origin: r.origin,
        permission: r.permission,
        decision: r.decision,
      }));
      sync(partition, rules);
    });
  }, [profiles.standard.sitePermissions, profiles.work.sitePermissions]);

  // Listen for real camera/mic/screen/location/notification permission prompts from Electron
  useEffect(() => {
    const offReq = window.peakDesktop?.onPermissionRequest?.((payload) => {
      setPermissionQueue((prev) =>
        prev.some((item) => item.requestId === payload.requestId)
          ? prev
          : [...prev, payload]
      );
    });
    const offExp = window.peakDesktop?.onPermissionExpired?.((requestId) => {
      setPermissionQueue((prev) => prev.filter((item) => item.requestId !== requestId));
    });
    return () => {
      offReq?.();
      offExp?.();
    };
  }, []);

  // Listen for real Electron downloads
  useEffect(() => {
    const off = window.peakDesktop?.onDownloadUpdated?.((entry) => {
      setDownloadsVisible(true);
      setDownloads((prev) => {
        const idx = prev.findIndex((d) => d.id === entry.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = entry;
          return next;
        }
        return [entry, ...prev].slice(0, 10);
      });
    });
    return () => off?.();
  }, []);

  const updateCurrentProfile = useCallback(
    (updater: (prev: ProfileState) => ProfileState) => {
      setProfiles((prev) => ({
        ...prev,
        [profileId]: updater(prev[profileId]),
      }));
    },
    [profileId]
  );

  const currentTabs = isPrivate ? privateTabs : activeProfile.tabs;
  const currentActiveTabId = isPrivate ? activePrivateTabId : activeProfile.activeTabId;
  const activeTab =
    currentTabs.find((t) => t.id === currentActiveTabId) ?? currentTabs[0] ?? createNewTab();
  const splitLeft = currentTabs.find((t) => t.id === splitPair?.left);
  const splitRight = currentTabs.find((t) => t.id === splitPair?.right);
  const activeSplit = splitLeft && splitRight ? splitPair : null;
  const splitViewOpen = activeSplit?.left === activeTab.id;
  const activeDomainKey = isInternalUrl(activeTab.url)
    ? ''
    : extractDomain(activeTab.url).toLowerCase();

  const activeOrigin = useMemo(() => {
    if (isInternalUrl(activeTab.url)) return '';
    try {
      const parsed = new URL(
        /^https?:\/\//i.test(activeTab.url) ? activeTab.url : `https://${activeTab.url}`
      );
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      return parsed.origin;
    } catch {
      return '';
    }
  }, [activeTab.url]);

  const matchingVaultLogins = useMemo(() => {
    if (!vaultItems || !activeDomainKey) return [];
    const pageHost = activeDomainKey.replace(/^www\./, '');
    if (!pageHost.includes('.')) return [];
    return vaultItems.filter((item) => {
      if (item.category !== 'Credential' || !item.url) return false;
      try {
        const entryHost = new URL(
          /^https?:\/\//i.test(item.url) ? item.url : `https://${item.url}`
        ).hostname
          .toLowerCase()
          .replace(/^www\./, '');
        if (!entryHost.includes('.')) return false;
        return (
          pageHost === entryHost ||
          pageHost.endsWith(`.${entryHost}`) ||
          entryHost.endsWith(`.${pageHost}`)
        );
      } catch {
        return false;
      }
    });
  }, [vaultItems, activeDomainKey]);

  const handleSetSitePermission = useCallback(
    (origin: string, permission: SitePermissionKey, decision: 'ask' | 'allow' | 'block') => {
      updateCurrentProfile((p) => {
        const rest = (p.sitePermissions ?? []).filter(
          (r) => !(r.origin === origin && r.permission === permission)
        );
        if (decision === 'ask') {
          return { ...p, sitePermissions: rest };
        }
        const added: SitePermissionRule = {
          id: `perm-${Date.now()}-${permission}`,
          origin,
          permission,
          decision,
          updatedAt: Date.now(),
        };
        return { ...p, sitePermissions: [added, ...rest] };
      });
    },
    [updateCurrentProfile]
  );

  const handleTriggerVaultAutofill = useCallback(
    (item: VaultItem) => {
      if (!activeOrigin) return;
      setVaultFillNotice(null);
      setVaultFillRequest({
        seq: Date.now(),
        expectedOrigin: activeOrigin,
        username: item.username ?? '',
        password: item.secret,
      });
    },
    [activeOrigin]
  );

  const handleVaultFillResult = useCallback((ok: boolean, message: string) => {
    setVaultFillNotice({ ok, message });
  }, []);

  const handleChangeHomeSettings = useCallback((next: HomeSettingsState) => {
    setHomeSettings(next);
    try {
      localStorage.setItem('peak_home_settings_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const resolveHomeUrl = useCallback(() => {
    if (homeSettings.mode === 'custom' && homeSettings.customUrl.trim()) {
      const trimmed = homeSettings.customUrl.trim();
      return /^https?:\/\//i.test(trimmed) || isInternalUrl(trimmed)
        ? trimmed
        : `https://${trimmed}`;
    }
    return 'peak://newtab';
  }, [homeSettings]);

  const handleTakeScreenshot = useCallback(async (mode: 'copy' | 'save', webContentsId?: number) => {
    const capture = window.peakDesktop?.capturePage;
    if (!capture) {
      setScreenshotToast('Screenshots work inside Peak Desktop (.exe).');
      window.setTimeout(() => setScreenshotToast(null), 3600);
      return;
    }
    let wcId = webContentsId;
    if (typeof wcId !== 'number' && !isInternalUrl(activeTab.url)) {
      const activeEl = document.querySelector('webview:not([style*="display: none"])') as
        | (HTMLElement & { getWebContentsId?: () => number })
        | null;
      if (activeEl && typeof activeEl.getWebContentsId === 'function') {
        try {
          wcId = activeEl.getWebContentsId();
        } catch {
          // fallback to window capture
        }
      }
    }
    const res = await capture({ mode, webContentsId: wcId });
    if (res?.ok) {
      setScreenshotToast(
        mode === 'copy' ? 'Screenshot copied to clipboard.' : 'Screenshot saved as PNG.'
      );
      window.setTimeout(() => setScreenshotToast(null), 3600);
    } else if (!res?.canceled) {
      setScreenshotToast((res as { error?: string } | undefined)?.error || 'Could not capture screenshot.');
      window.setTimeout(() => setScreenshotToast(null), 3600);
    }
  }, [activeTab.url]);

  const handleLoginCaptured = useCallback(
    (payload: CapturedLoginPayload) => {
      // Only prompt when Vault is unlocked (never buffer plaintext while locked or in private mode)
      if (!vaultItems || isPrivate) return;
      const pageHost = payload.domain.toLowerCase().replace(/^www\./, '');
      const matching = vaultItems.filter((item) => {
        if (item.category !== 'Credential' || !item.url) return false;
        try {
          const h = new URL(/^https?:\/\//i.test(item.url) ? item.url : `https://${item.url}`)
            .hostname.toLowerCase()
            .replace(/^www\./, '');
          return h === pageHost || pageHost.endsWith(`.${h}`) || h.endsWith(`.${pageHost}`);
        } catch {
          return false;
        }
      });
      const exactMatch = matching.find(
        (item) => (item.username ?? '').toLowerCase() === payload.username.toLowerCase() && item.secret === payload.password
      );
      if (exactMatch) return;
      const sameUser = payload.username
        ? matching.find((item) => (item.username ?? '').toLowerCase() === payload.username.toLowerCase())
        : undefined;
      setShowPendingPw(false);
      setPendingLoginSave({
        ...payload,
        existingId: sameUser?.id,
      });
    },
    [vaultItems, isPrivate]
  );

  const handleSaveCapturedLogin = async () => {
    if (!pendingLoginSave || !vaultItems) return;
    const { domain, origin, username, password, existingId } = pendingLoginSave;
    if (existingId) {
      const next = vaultItems.map((item) =>
        item.id === existingId
          ? { ...item, username: username || item.username, secret: password, updatedAt: Date.now() }
          : item
      );
      await handleUpdateVaultItems(next);
    } else {
      const title = domain
        .split('.')[0]
        .replace(/^./, (c) => c.toUpperCase());
      const nextItem: VaultItem = {
        id: `vault-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: title || domain,
        category: 'Credential',
        username: username || undefined,
        secret: password,
        url: origin,
        updatedAt: Date.now(),
      };
      await handleUpdateVaultItems([nextItem, ...vaultItems]);
    }
    setPendingLoginSave(null);
    setShowPendingPw(false);
  };

  const handleForgetCurrentSite = useCallback(
    async (origin: string, domain: string): Promise<boolean> => {
      const targetPartition = isPrivate
        ? 'incognito'
        : profileId === 'work'
          ? 'persist:work'
          : 'persist:standard';
      try {
        if (window.peakDesktop?.clearSiteData && targetPartition !== 'incognito') {
          await window.peakDesktop.clearSiteData(targetPartition, origin);
        }
      } catch {
        // continue clearing local Peak records
      }
      const cleanDomain = domain.toLowerCase().replace(/^www\./, '');
      updateCurrentProfile((p) => ({
        ...p,
        sitePermissions: (p.sitePermissions ?? []).filter((r) => r.origin !== origin),
        recentUrls: (p.recentUrls ?? []).filter((entry) => {
          try {
            const h = new URL(entry.url).hostname.toLowerCase().replace(/^www\./, '');
            return h !== cleanDomain && !h.endsWith(`.${cleanDomain}`);
          } catch {
            return true;
          }
        }),
      }));
      if (domain) {
        setSiteZoomMap((prev) => {
          const copy = { ...prev };
          delete copy[domain.toLowerCase()];
          try {
            localStorage.setItem(SITE_ZOOM_KEY, JSON.stringify(copy));
          } catch {
            // ignore storage errors
          }
          return copy;
        });
        if (domain.toLowerCase() === activeDomainKey) {
          setZoomFactor(1);
        }
      }
      return true;
    },
    [isPrivate, profileId, updateCurrentProfile, activeDomainKey]
  );

  // Apply saved per-site zoom whenever switching tabs or navigating domains
  useEffect(() => {
    const target = activeDomainKey ? siteZoomMap[activeDomainKey] ?? 1 : 1;
    setZoomFactor(target);
  }, [activeDomainKey, siteZoomMap]);

  const applySiteZoom = useCallback(
    (nextOrUpdater: number | ((curr: number) => number)) => {
      setZoomFactor((curr) => {
        const rawNext = typeof nextOrUpdater === 'function' ? nextOrUpdater(curr) : nextOrUpdater;
        const clamped = Math.min(2.5, Math.max(0.5, Number(rawNext.toFixed(2))));
        if (activeDomainKey) {
          setSiteZoomMap((prev) => {
            const copy = { ...prev };
            if (Math.abs(clamped - 1) < 0.01) delete copy[activeDomainKey];
            else copy[activeDomainKey] = clamped;
            try {
              localStorage.setItem(SITE_ZOOM_KEY, JSON.stringify(copy));
            } catch {
              // ignore storage errors
            }
            return copy;
          });
        }
        return clamped;
      });
    },
    [activeDomainKey]
  );

  const handleOpenReaderMode = useCallback(() => {
    if (isInternalUrl(activeTab.url)) return;
    setReaderOpen(true);
    setReaderLoading(true);
    setReaderError(null);
    setReaderArticle(null);
    setReaderRequestSeq((n) => n + 1);
  }, [activeTab.url]);

  const handleReaderExtracted = useCallback(
    (article: ReaderArticle | null, error: string | null) => {
      setReaderLoading(false);
      setReaderArticle(article);
      setReaderError(error);
    },
    []
  );

  // Ctrl + Mouse Wheel zoom inside web pages (forwarded from Electron zoom-changed)
  useEffect(() => {
    const offZoom = window.peakDesktop?.onZoomWheel?.((delta) => {
      applySiteZoom((z) => z + delta * 0.1);
    });
    return () => offZoom?.();
  }, [applySiteZoom]);

  // Ctrl + Mouse Wheel zoom over Peak chrome / internal pages
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.deltaY === 0) return;
      e.preventDefault();
      applySiteZoom((z) => z + (e.deltaY < 0 ? 0.1 : -0.1));
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [applySiteZoom]);

  // Inverter-style idle tab sleep scheduler
  useEffect(() => {
    const eco = activeProfile.eco;
    const interval = window.setInterval(() => {
      const now = Date.now();
      const timeoutMs = eco.idleTimeoutSeconds * 1000;

      const sleepEligible = (tabs: BrowserTab[], activeId: string) => {
        let changed = false;
        const next = tabs.map((t) => {
          if (
            !t.sleeping &&
            canSleepTab(t, activeId, eco) &&
            now - t.lastVisited >= timeoutMs
          ) {
            changed = true;
            return { ...t, sleeping: true, sleptAt: now };
          }
          return t;
        });
        return changed ? next : tabs;
      };

      if (isPrivate) {
        setPrivateTabs((prev) => sleepEligible(prev, activePrivateTabId));
      } else {
        setProfiles((prev) => {
          const prof = prev[profileId];
          const nextTabs = sleepEligible(prof.tabs, prof.activeTabId);
          if (nextTabs === prof.tabs) return prev;
          return {
            ...prev,
            [profileId]: { ...prof, tabs: nextTabs },
          };
        });
      }
    }, 10000);

    return () => window.clearInterval(interval);
  }, [activeProfile.eco, isPrivate, activePrivateTabId, profileId]);

  const sessionBlocked = isDesktop ? desktopBlockedCounts[activePartition] ?? 0 : 0;

  const sleepingTabCount = useMemo(
    () => currentTabs.filter((t) => t.sleeping).length,
    [currentTabs]
  );

  const isCurrentBookmarked = useMemo(() => {
    if (isInternalUrl(activeTab.url)) return false;
    const key = normalizeUrlKey(activeTab.url);
    return activeProfile.bookmarks.some((b) => normalizeUrlKey(b.url) === key);
  }, [activeTab.url, activeProfile.bookmarks]);

  // Tab Actions
  const handleNewTab = useCallback(
    (
      url: string = 'peak://newtab',
      explicitTitle?: string,
      options?: { activate?: boolean },
    ) => {
      const shouldActivate = options?.activate ?? true;
      if (isBookmarkletUrl(url)) { runBookmarkletInActiveTab(url); return createNewTab("peak://newtab", isPrivate); }
      const normalized = normalizeInternalUrl(url);
      const tab = createNewTab(normalized, isPrivate);
      if (explicitTitle) tab.title = explicitTitle;
      if (isPrivate) {
        setPrivateTabs((prev) => [...prev, tab]);
        if (shouldActivate) setActivePrivateTabId(tab.id);
      } else {
        updateCurrentProfile((p) => ({
          ...p,
          tabs: [...p.tabs, tab],
          ...(shouldActivate ? { activeTabId: tab.id } : {}),
        }));
      }
      if (shouldActivate && normalized === 'peak://newtab') {
        setAddressFocusSignal((n) => n + 1);
      }
    },
    [isPrivate, updateCurrentProfile]
  );

  // CTRL_CLICK_BACKGROUND_TAB
  useEffect(() => {
    const openBackground = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      const isCtrlLeft = e.type === 'click' && e.button === 0 && (e.ctrlKey || e.metaKey);
      const isMiddle = e.type === 'auxclick' && e.button === 1;
      if (!isCtrlLeft && !isMiddle) return;

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      const href = anchor?.getAttribute('href')?.trim();
      if (!href || href.startsWith('#') || /^javascript:/i.test(href)) return;

      e.preventDefault();
      e.stopPropagation();
      handleNewTab(href, anchor?.textContent?.trim() || undefined, { activate: false });
    };

    document.addEventListener('click', openBackground, true);
    document.addEventListener('auxclick', openBackground, true);
    return () => {
      document.removeEventListener('click', openBackground, true);
      document.removeEventListener('auxclick', openBackground, true);
    };
  }, [handleNewTab]);


  // Focus address bar automatically when launching directly onto New Tab
  useEffect(() => {
    if (activeTab.url === 'peak://newtab') {
      setAddressFocusSignal((n) => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpenInternalPage = useCallback(
    (rawUrl: string) => {
      if (rawUrl === 'peak://command-palette') {
        setPaletteOpen(true);
        return;
      }
      const normalized = normalizeInternalUrl(rawUrl);
      const existing = currentTabs.find(
        (t) => normalizeInternalUrl(t.url) === normalized
      );
      if (existing) {
        if (existing.id !== activeTab.id) {
          const wake = (tabs: BrowserTab[]) =>
            tabs.map((t) =>
              t.id === existing.id
                ? { ...t, sleeping: false, sleptAt: undefined, lastVisited: Date.now() }
                : t
            );
          if (isPrivate) {
            setPrivateTabs(wake);
            setActivePrivateTabId(existing.id);
          } else {
            updateCurrentProfile((p) => ({
              ...p,
              tabs: wake(p.tabs),
              activeTabId: existing.id,
            }));
          }
        }
        return;
      }
      if (activeTab.url === 'peak://newtab') {
        // Replace empty new tab in place (no wasted duplicate blank tab)
        const title = resolveTabTitle(normalized);
        const replaceNewTab = (tabs: BrowserTab[]) =>
          tabs.map((t) =>
            t.id === activeTab.id
              ? { ...t, url: normalized, title, history: [normalized], historyIndex: 0, lastVisited: Date.now() }
              : t
          );
        if (isPrivate) setPrivateTabs(replaceNewTab);
        else updateCurrentProfile((p) => ({ ...p, tabs: replaceNewTab(p.tabs) }));
        return;
      }
      handleNewTab(normalized);
    },
    [currentTabs, activeTab.id, activeTab.url, isPrivate, handleNewTab, updateCurrentProfile]
  );

  // Keep same-origin links from pinned sites in-app; open external/auth links as new Peak tabs
  useEffect(() => {
    if (!window.peakDesktop?.onOpenNewTab) return;
    return window.peakDesktop.onOpenNewTab((url, options) => {
      const authHosts = [
        'accounts.google.com',
        'github.com',
        'login.microsoftonline.com',
        'appleid.apple.com',
      ];
      let isAuthPopup = false;
      let isSameOrigin = false;
      try {
        const target = new URL(url);
        isAuthPopup = authHosts.some(
          (host) => target.hostname === host || target.hostname.endsWith(`.${host}`)
        );
        if (activeTab.pinned && activeTab.url) {
          const current = new URL(activeTab.url);
          isSameOrigin = target.origin === current.origin;
        }
      } catch {
        // Non-standard URLs fall through to handleNewTab
      }

      if (activeTab.pinned && isSameOrigin && !isAuthPopup) {
        updateCurrentProfile((profile) => ({
          ...profile,
          tabs: profile.tabs.map((tab) =>
            tab.id === activeTab.id
              ? { ...tab, url, sleeping: false, lastVisited: Date.now() }
              : tab
          ),
        }));
        return;
      }

      handleNewTab(url, undefined, { activate: options?.activate ?? true });
    });
  }, [activeTab.id, activeTab.pinned, activeTab.url, handleNewTab, updateCurrentProfile]);

// Listen for webview right-click context menu & Ctrl+J from Electron
  useEffect(() => {
    const offCtx = window.peakDesktop?.onPageContextMenu?.((payload) => {
      setPageContextMenu(payload);
    });
    const offPage = window.peakDesktop?.onOpenInternalPage?.((url) => {
      handleOpenInternalPage(url);
    });
    return () => {
      offCtx?.();
      offPage?.();
    };
  }, [handleOpenInternalPage]);

  const handleSelectTab = useCallback(
    (id: string) => {
      const wakeAndTouch = (tabs: BrowserTab[]) =>
        tabs.map((t) =>
          t.id === id
            ? { ...t, sleeping: false, sleptAt: undefined, lastVisited: Date.now() }
            : t
        );
      if (isPrivate) {
        setPrivateTabs(wakeAndTouch);
        setActivePrivateTabId(id);
      } else {
        updateCurrentProfile((p) => ({
          ...p,
          tabs: wakeAndTouch(p.tabs),
          activeTabId: id,
        }));
      }
    },
    [isPrivate, updateCurrentProfile]
  );

  const handleSaveSessionSnapshot = useCallback(
    (customName?: string) => {
      if (isPrivate) return;
      const profileId = activeProfile.id;
      const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const snapshot: SessionSnapshot = {
        id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: (customName || '').trim() || `Snapshot (${stamp})`,
        createdAt: Date.now(),
        activeTabId: activeProfile.activeTabId,
        tabs: activeProfile.tabs.map((t) => ({
          id: t.id,
          title: t.title,
          url: t.url,
          pinned: Boolean(t.pinned),
          sleeping: Boolean(t.sleeping),
        })),
      };
      setSessionSnapshots((prev) => {
        const current = prev[profileId] ?? [];
        const next: SessionSnapshotMap = {
          ...prev,
          [profileId]: [snapshot, ...current].slice(0, 20),
        };
        saveSessionSnapshots(next);
        return next;
      });
    },
    [activeProfile.activeTabId, activeProfile.id, activeProfile.tabs, isPrivate]
  );

  const handleRestoreSessionSnapshot = useCallback(
    (snapshotId: string) => {
      if (isPrivate) return;
      const list = sessionSnapshots[activeProfile.id] ?? [];
      const target = list.find((s) => s.id === snapshotId);
      if (!target || target.tabs.length === 0) return;
      const restoredTabs = target.tabs.map((t, idx) => ({
        ...(activeProfile.tabs[idx] ?? activeProfile.tabs[0]),
        id: t.id || `tab_${Date.now()}_${idx}`,
        title: t.title,
        url: t.url,
        pinned: t.pinned,
        sleeping: false,
        lastVisited: Date.now(),
      }));
      const nextActiveId = restoredTabs.some((t) => t.id === target.activeTabId)
        ? target.activeTabId
        : restoredTabs[0].id;
      updateCurrentProfile((p) => ({
        ...p,
        tabs: restoredTabs,
        activeTabId: nextActiveId,
      }));
    },
    [activeProfile.id, activeProfile.tabs, isPrivate, sessionSnapshots, updateCurrentProfile]
  );

  const handleDeleteSessionSnapshot = useCallback(
    (snapshotId: string) => {
      if (isPrivate) return;
      const profileId = activeProfile.id;
      setSessionSnapshots((prev) => {
        const next: SessionSnapshotMap = {
          ...prev,
          [profileId]: (prev[profileId] ?? []).filter((s) => s.id !== snapshotId),
        };
        saveSessionSnapshots(next);
        return next;
      });
    },
    [activeProfile.id, isPrivate]
  );

  const tabFocusHistoryRef = useRef<Record<string, string[]>>({});
  const focusKey = isPrivate ? 'private' : `profile:${activeProfile.id}`;
  const currentFocusId = isPrivate ? activePrivateTabId : activeProfile.activeTabId;
  useEffect(() => {
    if (!currentFocusId) return;
    const stack = tabFocusHistoryRef.current[focusKey] ?? [];
    const filtered = stack.filter((tid) => tid !== currentFocusId);
    tabFocusHistoryRef.current[focusKey] = [...filtered, currentFocusId].slice(-40);
  }, [focusKey, currentFocusId]);
  const handleCloseTab = useCallback(
    (id: string) => {
      const key = isPrivate ? 'private' : `profile:${activeProfile.id}`;
      const pickPriorTab = (tabs: BrowserTab[], closingId: string, fallbackIdx: number) => {
        const allowed = new Set(tabs.map((t) => t.id));
        const stack = (tabFocusHistoryRef.current[key] ?? []).filter((tid) => tid !== closingId && allowed.has(tid));
        tabFocusHistoryRef.current[key] = stack;
        for (let i = stack.length - 1; i >= 0; i -= 1) {
          if (allowed.has(stack[i])) return stack[i];
        }
        return tabs[Math.max(0, fallbackIdx)]?.id ?? tabs[0]?.id;
      };
      if (isPrivate) {
        setPrivateTabs((prev) => {
          if (prev.length <= 1) return prev;
          const idx = prev.findIndex((t) => t.id === id);
          const next = prev.filter((t) => t.id !== id);
          if (id === activePrivateTabId) {
            const targetId = pickPriorTab(next, id, idx - 1);
            if (targetId) setActivePrivateTabId(targetId);
          }
          return next;
        });
      } else {
        const closing = activeProfile.tabs.find((t) => t.id === id);
        if (closing && activeProfile.tabs.length > 1) {
          setClosedTabs((stack) => [closing, ...stack].slice(0, 15));
        }
        updateCurrentProfile((p) => {
          if (p.tabs.length <= 1) return p;
          const idx = p.tabs.findIndex((t) => t.id === id);
          const next = p.tabs.filter((t) => t.id !== id);
          const nextActive =
            id === p.activeTabId ? pickPriorTab(next, id, idx - 1) : p.activeTabId;
          return {
            ...p,
            tabs: next.map((t) =>
              t.id === nextActive ? { ...t, sleeping: false, lastVisited: Date.now() } : t
            ),
            activeTabId: nextActive,
          };
        });
      }
    },
    [isPrivate, activePrivateTabId, activeProfile.id, activeProfile.tabs, updateCurrentProfile]
  );
  const handleDuplicateTab = useCallback(
    (tabId: string) => {
      const insertCopy = (tabs: BrowserTab[]) => {
        const idx = tabs.findIndex((t) => t.id === tabId);
        if (idx < 0) return { tabs, nextId: '' };
        const src = tabs[idx];
        const copy: BrowserTab = {
          ...src,
          id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          history: [...src.history],
          pinned: false,
          sleeping: false,
          sleptAt: undefined,
          lastVisited: Date.now(),
        };
        const next = [...tabs];
        next.splice(idx + 1, 0, copy);
        return { tabs: next, nextId: copy.id };
      };
      if (isPrivate) {
        setPrivateTabs((prev) => {
          const { tabs, nextId } = insertCopy(prev);
          if (nextId) setActivePrivateTabId(nextId);
          return tabs;
        });
      } else {
        updateCurrentProfile((p) => {
          const { tabs, nextId } = insertCopy(p.tabs);
          return nextId ? { ...p, tabs, activeTabId: nextId } : p;
        });
      }
    },
    [isPrivate, updateCurrentProfile]
  );

  const handleReopenClosedTab = useCallback(() => {
    setClosedTabs((stack) => {
      if (stack.length === 0) return stack;
      const [latest, ...rest] = stack;
      const restored: BrowserTab = {
        ...latest,
        id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sleeping: false,
        sleptAt: undefined,
        lastVisited: Date.now(),
      };
      updateCurrentProfile((p) => ({
        ...p,
        tabs: [...p.tabs, restored],
        activeTabId: restored.id,
      }));
      return rest;
    });
  }, [updateCurrentProfile]);

  const handleSplitWithTab = useCallback(
    (leftTabId: string, rightTabId: string) => {
      const rightTab = currentTabs.find((t) => t.id === rightTabId);
      if (!rightTab) return;
      handleSelectTab(leftTabId);
      setSplitPair({ left: leftTabId, right: rightTabId });
    },
    [currentTabs, handleSelectTab]
  );

  // The right-hand tab lives inside the combined tab: selecting it shows the pair.
  useEffect(() => {
    if (activeSplit && activeTab.id === activeSplit.right) handleSelectTab(activeSplit.left);
  }, [activeSplit, activeTab.id, handleSelectTab]);

  const toggleSplit = () => {
    if (activeSplit) {
      setSplitPair(null);
      return;
    }
    const other = currentTabs.find((t) => t.id !== activeTab.id);
    if (other) setSplitPair({ left: activeTab.id, right: other.id });
  };

  const handleSplitUrlChange = (url: string) => {
    if (!splitRight) return;
    const apply = (tabs: BrowserTab[]) =>
      tabs.map((t) =>
        t.id === splitRight.id ? { ...t, url, title: resolveTabTitle(url) } : t
      );
    if (isPrivate) setPrivateTabs(apply);
    else updateCurrentProfile((p) => ({ ...p, tabs: apply(p.tabs) }));
  };

  const handleSleepAllIdle = useCallback(() => {
    const now = Date.now();
    const sleepAll = (tabs: BrowserTab[], activeId: string) =>
      tabs.map((t) =>
        canSleepTab(t, activeId, activeProfile.eco)
          ? { ...t, sleeping: true, sleptAt: now }
          : t
      );
    if (isPrivate) {
      setPrivateTabs((prev) => sleepAll(prev, activePrivateTabId));
    } else {
      updateCurrentProfile((p) => ({
        ...p,
        tabs: sleepAll(p.tabs, p.activeTabId),
      }));
    }
  }, [activeProfile.eco, isPrivate, activePrivateTabId, updateCurrentProfile]);

  const handleWakeAllTabs = useCallback(() => {
    const now = Date.now();
    const wakeAll = (tabs: BrowserTab[]) =>
      tabs.map((t) =>
        t.sleeping ? { ...t, sleeping: false, sleptAt: undefined, lastVisited: now } : t
      );
    if (isPrivate) {
      setPrivateTabs(wakeAll);
    } else {
      updateCurrentProfile((p) => ({
        ...p,
        tabs: wakeAll(p.tabs),
      }));
    }
  }, [isPrivate, updateCurrentProfile]);

  const handleBulkTabSleepAction = useCallback(
    (tabIds: string[], action: 'sleep' | 'wake' | 'keep-awake' | 'auto-sleep') => {
      const idSet = new Set(tabIds);
      const now = Date.now();
      const apply = (tabs: BrowserTab[], activeId: string) =>
        tabs.map((t) => {
          if (!idSet.has(t.id) || isInternalUrl(t.url)) return t;
          if (action === 'sleep') {
            if (t.id === activeId || t.keepAwake || t.audible) return t;
            return { ...t, sleeping: true, sleptAt: now };
          }
          if (action === 'wake') {
            return { ...t, sleeping: false, sleptAt: undefined, lastVisited: now };
          }
          if (action === 'keep-awake') {
            return {
              ...t,
              keepAwake: true,
              sleeping: false,
              sleptAt: undefined,
              lastVisited: now,
            };
          }
          // auto-sleep
          return { ...t, keepAwake: false };
        });
      if (isPrivate) {
        setPrivateTabs((prev) => apply(prev, activePrivateTabId));
      } else {
        updateCurrentProfile((p) => ({
          ...p,
          tabs: apply(p.tabs, p.activeTabId),
        }));
      }
    },
    [isPrivate, activePrivateTabId, updateCurrentProfile]
  );

  const handleReorderTab = useCallback(
    (fromId: string, toId: string) => {
      if (fromId === toId) return;
      const move = (tabs: BrowserTab[]) => {
        const from = tabs.findIndex((t) => t.id === fromId);
        const to = tabs.findIndex((t) => t.id === toId);
        if (from < 0 || to < 0) return tabs;
        const next = tabs.slice();
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        return next;
      };
      if (isPrivate) setPrivateTabs(move);
      else updateCurrentProfile((p) => ({ ...p, tabs: move(p.tabs) }));
    },
    [isPrivate, updateCurrentProfile]
  );

  const handleToggleTabSleep = useCallback(
    (tabId: string) => {
      const toggle = (tabs: BrowserTab[]) =>
        tabs.map((t) =>
          t.id === tabId && !t.keepAwake
            ? {
                ...t,
                sleeping: !t.sleeping,
                sleptAt: !t.sleeping ? Date.now() : undefined,
                lastVisited: t.sleeping ? Date.now() : t.lastVisited,
              }
            : t
        );
      if (isPrivate) setPrivateTabs(toggle);
      else updateCurrentProfile((p) => ({ ...p, tabs: toggle(p.tabs) }));
    },
    [isPrivate, updateCurrentProfile]
  );

  const handleToggleTabKeepAwake = useCallback(
    (tabId: string) => {
      const toggle = (tabs: BrowserTab[]) =>
        tabs.map((t) => {
          if (t.id !== tabId) return t;
          const nextKeepAwake = !t.keepAwake;
          return {
            ...t,
            keepAwake: nextKeepAwake,
            sleeping: nextKeepAwake ? false : t.sleeping,
            sleptAt: nextKeepAwake ? undefined : t.sleptAt,
            lastVisited: nextKeepAwake ? Date.now() : t.lastVisited,
          };
        });
      if (isPrivate) setPrivateTabs(toggle);
      else updateCurrentProfile((p) => ({ ...p, tabs: toggle(p.tabs) }));
    },
    [isPrivate, updateCurrentProfile]
  );

  const showWindowUnavailableNotice = useCallback(() => {
    setWindowNotice(
      'Separate browser windows are available in Peak Desktop (.exe). Install Peak Desktop on Windows to drag Work, Standard, or individual tabs onto different monitors.'
    );
    window.setTimeout(() => setWindowNotice(null), 4500);
  }, []);

  const handleNewWindow = useCallback(() => {
    if (window.peakDesktop?.openNewWindow) {
      void window.peakDesktop.openNewWindow({
        profile: profileId,
        isPrivate,
      });
    } else {
      showWindowUnavailableNotice();
    }
  }, [profileId, isPrivate, showWindowUnavailableNotice]);

  const handleOpenProfileWindow = useCallback(
    (targetProfile: ProfileId) => {
      if (window.peakDesktop?.openNewWindow) {
        void window.peakDesktop.openNewWindow({ profile: targetProfile });
      } else {
        showWindowUnavailableNotice();
      }
    },
    [showWindowUnavailableNotice]
  );

  const handleNewPrivateWindow = useCallback(() => {
    if (window.peakDesktop?.openNewWindow) {
      void window.peakDesktop.openNewWindow({ isPrivate: true });
    } else {
      showWindowUnavailableNotice();
    }
  }, [showWindowUnavailableNotice]);

  const handleMoveTabToNewWindow = useCallback(
    (tabId: string) => {
      const target = currentTabs.find((t) => t.id === tabId);
      if (!target) return;
      if (!window.peakDesktop?.openNewWindow) {
        showWindowUnavailableNotice();
        return;
      }
      void window.peakDesktop
        .openNewWindow({
          profile: profileId,
          isPrivate,
          initialUrl: target.url,
          detached: true,
        })
        .then((ok) => {
          if (ok && currentTabs.length > 1) {
            handleCloseTab(tabId);
          }
        });
    },
    [currentTabs, profileId, isPrivate, handleCloseTab, showWindowUnavailableNotice]
  );

  const handleToggleTabPin = useCallback(
    (tabId: string) => {
      const toggle = (tabs: BrowserTab[]) =>
        tabs.map((t) =>
          t.id === tabId
            ? {
                ...t,
                pinned: !t.pinned,
                sleeping: !t.pinned ? false : t.sleeping,
              }
            : t
        );
      if (isPrivate) setPrivateTabs(toggle);
      else updateCurrentProfile((p) => ({ ...p, tabs: toggle(p.tabs) }));
    },
    [isPrivate, updateCurrentProfile]
  );

  const handleToggleTabMute = useCallback(
    (tabId: string) => {
      const toggle = (tabs: BrowserTab[]) =>
        tabs.map((t) => (t.id === tabId ? { ...t, muted: !t.muted } : t));
      if (isPrivate) setPrivateTabs(toggle);
      else updateCurrentProfile((p) => ({ ...p, tabs: toggle(p.tabs) }));
    },
    [isPrivate, updateCurrentProfile]
  );

  const handleWebviewAudible = useCallback(
    (tabId: string, audible: boolean) => {
      const update = (tabs: BrowserTab[]) => {
        let changed = false;
        const next = tabs.map((t) => {
          if (t.id !== tabId || Boolean(t.audible) === audible) return t;
          changed = true;
          return { ...t, audible };
        });
        return changed ? next : tabs;
      };
      if (isPrivate) setPrivateTabs(update);
      else {
        setProfiles((prev) => {
          const prof = prev[profileId];
          const nextTabs = update(prof.tabs);
          if (nextTabs === prof.tabs) return prev;
          return { ...prev, [profileId]: { ...prof, tabs: nextTabs } };
        });
      }
    },
    [isPrivate, profileId]
  );

  const runBookmarkletInActiveTab = useCallback((rawCode: string): boolean => {
    if (!isBookmarkletUrl(rawCode) && !rawCode.trim()) return false;
    const code = extractBookmarkletCode(rawCode);
    if (!code) return false;
    const candidates = Array.from(document.querySelectorAll("webview")) as Array<
      HTMLElement & {
        dataset: DOMStringMap;
        executeJavaScript?: (js: string, userGesture?: boolean) => Promise<unknown>;
      }
    >;
    const activeEl =
      candidates.find((el) => el.isConnected && el.dataset.tabId === activeTab.id && getComputedStyle(el).display !== "none") ||
      candidates.find((el) => el.isConnected && el.dataset.tabId === activeTab.id) ||
      candidates.find((el) => el.isConnected && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0) ||
      null;
    if (!activeEl || typeof activeEl.executeJavaScript !== "function") {
      setScreenshotToast("No live webview found for active tab.");
      window.setTimeout(() => setScreenshotToast(null), 3200);
      return false;
    }
    const b64 = toBase64Utf8(code);
    const loader = `(() => { const bin = atob(${JSON.stringify(b64)}); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); const srcCode = new TextDecoder().decode(bytes); (0, eval)(srcCode); })()`;
    void activeEl.executeJavaScript(loader, true).catch((err: unknown) => {
      console.error("[Peak Bookmarklet]", err);
      const msg = err instanceof Error ? err.message : String(err || "Script error");
      setScreenshotToast(`Bookmarklet error: ${msg.slice(0, 140)}`);
      window.setTimeout(() => setScreenshotToast(null), 5000);
    });
    return true;
  }, [activeTab.id]);
  const handleNavigate = useCallback(
    (rawUrl: string, explicitTitle?: string) => {
      if (isBookmarkletUrl(rawUrl)) { runBookmarkletInActiveTab(rawUrl); return; }
      const url = normalizeInternalUrl(rawUrl);
      const title = resolveTabTitle(url, explicitTitle);

      const updateTabList = (tabs: BrowserTab[], targetId: string) =>
        tabs.map((t) => {
          if (t.id !== targetId) return t;
          const trimmedHistory = t.history.slice(0, t.historyIndex + 1);
          const nextHistory =
            trimmedHistory[trimmedHistory.length - 1] === url
              ? trimmedHistory
              : [...trimmedHistory, url];
          return {
            ...t,
            url,
            title,
            sleeping: false,
            sleptAt: undefined,
            history: nextHistory,
            historyIndex: nextHistory.length - 1,
            lastVisited: Date.now(),
          };
        });

      if (isPrivate) {
        setPrivateTabs((prev) => updateTabList(prev, activeTab.id));
      } else {
        updateCurrentProfile((p) => ({
          ...p,
          tabs: updateTabList(p.tabs, activeTab.id),
          recentUrls: isInternalUrl(url)
            ? p.recentUrls
            : [{ url, title, visitedAt: Date.now() }, ...p.recentUrls].slice(0, 20),
        }));
      }
    },
    [isPrivate, activeTab.id, updateCurrentProfile]
  );

  const handleBack = useCallback(() => {
    const moveBack = (tabs: BrowserTab[]) =>
      tabs.map((t) => {
        if (t.id !== activeTab.id || t.historyIndex <= 0) return t;
        const nextIdx = t.historyIndex - 1;
        const nextUrl = t.history[nextIdx];
        return {
          ...t,
          historyIndex: nextIdx,
          url: nextUrl,
          title: resolveTabTitle(nextUrl),
          sleeping: false,
          lastVisited: Date.now(),
        };
      });
    if (isPrivate) setPrivateTabs(moveBack);
    else updateCurrentProfile((p) => ({ ...p, tabs: moveBack(p.tabs) }));
  }, [isPrivate, activeTab.id, updateCurrentProfile]);

  const handleForward = useCallback(() => {
    const moveFwd = (tabs: BrowserTab[]) =>
      tabs.map((t) => {
        if (t.id !== activeTab.id || t.historyIndex >= t.history.length - 1) return t;
        const nextIdx = t.historyIndex + 1;
        const nextUrl = t.history[nextIdx];
        return {
          ...t,
          historyIndex: nextIdx,
          url: nextUrl,
          title: resolveTabTitle(nextUrl),
          sleeping: false,
          lastVisited: Date.now(),
        };
      });
    if (isPrivate) setPrivateTabs(moveFwd);
    else updateCurrentProfile((p) => ({ ...p, tabs: moveFwd(p.tabs) }));
  }, [isPrivate, activeTab.id, updateCurrentProfile]);

  const buildPaletteItems = (): PaletteItem[] => {
    const items: PaletteItem[] = [
      { id: 'a-newtab', group: 'Actions', label: 'New tab', hint: 'Ctrl+T', run: () => handleNewTab('peak://newtab') },
      { id: 'a-newwin', group: 'Actions', label: 'New window', hint: 'Ctrl+N', run: () => handleNewWindow() },
      { id: 'a-private', group: 'Actions', label: 'New private window', hint: 'Ctrl+Shift+N', run: () => handleNewPrivateWindow() },
      { id: 'a-reopen', group: 'Actions', label: 'Reopen closed tab', hint: 'Ctrl+Shift+T', run: () => handleReopenClosedTab() },
      { id: 'a-find', group: 'Actions', label: 'Find in page', hint: 'Ctrl+F', run: () => setFindOpen(true) },
      {
        id: 'a-bar',
        group: 'Actions',
        label: 'Toggle bookmarks bar',
        hint: 'Ctrl+Shift+B',
        run: () => handleUpdateTheme({ showBookmarksBar: !activeProfile.theme.showBookmarksBar }),
      },
      {
        id: 'a-layout',
        group: 'Actions',
        label: activeProfile.theme.tabLayout === 'vertical' ? 'Switch to top tabs' : 'Switch to side tabs',
        run: () =>
          handleUpdateTheme({
            tabLayout: activeProfile.theme.tabLayout === 'vertical' ? 'horizontal' : 'vertical',
          }),
      },
      { id: 'a-split', group: 'Actions', label: 'Toggle split view', run: toggleSplit },
    ];
    for (const p of INTERNAL_PAGES) {
      items.push({ id: `p-${p.url}`, group: 'Pages', label: p.title, hint: p.subtitle, run: () => handleOpenInternalPage(p.url) });
    }
    for (const t of currentTabs) {
      items.push({
        id: `t-${t.id}`,
        group: 'Tabs',
        label: t.title || t.url,
        hint: isInternalUrl(t.url) ? 'Open tab' : `Open tab · ${extractDomain(t.url)}`,
        run: () => handleSelectTab(t.id),
      });
    }
    for (const b of activeProfile.bookmarks) {
      items.push({ id: `b-${b.id}`, group: 'Bookmarks', label: b.title, hint: b.url, run: () => handleNewTab(b.url) });
    }
    if (!isPrivate) {
      items.push({
        id: 'a-snap-save',
        group: 'Actions',
        label: 'Save session snapshot',
        hint: `${currentTabs.length} tabs`,
        run: () => handleSaveSessionSnapshot(),
      });
      const savedSnapshots = sessionSnapshots[profileId] ?? [];
      for (const snap of savedSnapshots) {
        const created = new Date(snap.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        items.push({
          id: `s-restore-${snap.id}`,
          group: 'Actions',
          label: `Restore snapshot: ${snap.name}`,
          hint: `${snap.tabs.length} tabs ? ${created}`,
          run: () => handleRestoreSessionSnapshot(snap.id),
        });
        items.push({
          id: `s-delete-${snap.id}`,
          group: 'Actions',
          label: `Delete snapshot: ${snap.name}`,
          hint: 'Remove saved snapshot',
          run: () => handleDeleteSessionSnapshot(snap.id),
        });
      }
      const seen = new Set<string>();
      for (const h of getHistory(profileId).slice(0, 400)) {
        if (seen.has(h.url)) continue;
        seen.add(h.url);
        items.push({ id: `h-${h.url}`, group: 'History', label: h.title || extractDomain(h.url), hint: h.url, run: () => handleNewTab(h.url) });
      }
    }
    return items;
  };

  const handleWebviewUpdate = useCallback(
    (
      tabId: string,
      patch: { url?: string; title?: string; favicon?: string }
    ) => {
      if (!isPrivate) { recordNavigation(profileId, tabId, patch); if (patch.url) recordPeakSiteVisit(patch.url); }
      const updateTab = (t: BrowserTab) => {
        if (t.id !== tabId) return t;
        const nextUrl = patch.url ?? t.url;
        const nextTitle = patch.title ?? t.title;
        const nextFavicon = patch.favicon ?? t.favicon;
        if (nextUrl === t.url && nextTitle === t.title && nextFavicon === t.favicon) {
          return t;
        }
        let history = t.history;
        let historyIndex = t.historyIndex;
        if (patch.url && patch.url !== t.url) {
          const trimmed = t.history.slice(0, t.historyIndex + 1);
          history =
            trimmed[trimmed.length - 1] === patch.url
              ? trimmed
              : [...trimmed, patch.url].slice(-30);
          historyIndex = history.length - 1;
        }
        return {
          ...t,
          url: nextUrl,
          title: nextTitle,
          favicon: nextFavicon,
          history,
          historyIndex,
        };
      };

      if (isPrivate) {
        setPrivateTabs((prev) => prev.map(updateTab));
      } else {
        updateCurrentProfile((p) => {
          const nextTabs = p.tabs.map(updateTab);
          let nextBookmarks = p.bookmarks;
          if (patch.favicon) {
            const targetTab = nextTabs.find((t) => t.id === tabId);
            const domain = targetTab ? extractDomain(targetTab.url).toLowerCase() : '';
            if (domain) {
              nextBookmarks = p.bookmarks.map((b) =>
                extractDomain(b.url).toLowerCase() === domain && b.favicon !== patch.favicon
                  ? { ...b, favicon: patch.favicon }
                  : b
              );
            }
          }
          return { ...p, tabs: nextTabs, bookmarks: nextBookmarks };
        });
      }
    },
    [isPrivate, updateCurrentProfile]
  );

  const handleSetTabGroup = useCallback(
    (tabId: string, group: TabGroupId | undefined) => {
      const apply = (tabs: BrowserTab[]) =>
        tabs.map((t) => (t.id === tabId ? { ...t, group } : t));
      if (isPrivate) setPrivateTabs(apply);
      else updateCurrentProfile((p) => ({ ...p, tabs: apply(p.tabs) }));
    },
    [isPrivate, updateCurrentProfile]
  );

  const handleCycleTabGroup = useCallback(
    (tabId: string) => {
      const order: (TabGroupId | undefined)[] = [
        undefined,
        'work',
        'media',
        'shopping',
        'social',
      ];
      const cycle = (tabs: BrowserTab[]) =>
        tabs.map((t) => {
          if (t.id !== tabId) return t;
          const idx = order.indexOf(t.group);
          const nextGroup = order[(idx + 1) % order.length];
          return { ...t, group: nextGroup };
        });
      if (isPrivate) setPrivateTabs(cycle);
      else updateCurrentProfile((p) => ({ ...p, tabs: cycle(p.tabs) }));
    },
    [isPrivate, updateCurrentProfile]
  );

  const handleTogglePrivate = useCallback(() => {
    setIsPrivate((prev) => {
      if (!prev) {
        const freshTab = createNewTab('peak://newtab', true);
        setPrivateTabs([freshTab]);
        setActivePrivateTabId(freshTab.id);
        setPrivateNotes([]);
        return true;
      } else {
        setPrivateTabs([]);
        setActivePrivateTabId('');
        setPrivateNotes([]);
        void window.peakDesktop?.clearPrivateSession();
        return false;
      }
    });
  }, []);

  const handleSwitchProfile = useCallback(
    (next: ProfileId) => {
      if (isPrivate) {
        setIsPrivate(false);
        setPrivateTabs([]);
        setActivePrivateTabId('');
        setPrivateNotes([]);
      }
      setProfileId(next);
    },
    [isPrivate]
  );

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'Tab') {
        e.preventDefault();
        const i = currentTabs.findIndex((t) => t.id === activeTab.id);
        const next = currentTabs[(i + (e.shiftKey ? -1 : 1) + currentTabs.length) % currentTabs.length];
        if (next) handleSelectTab(next.id);
        return;
      }
      if (e.key === 'F5') {
        e.preventDefault();
        setTabReloadKeys((prev) => ({ ...prev, [activeTab.id]: (prev[activeTab.id] ?? 0) + 1 }));
        return;
      }
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        handleBack();
        return;
      }
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        handleForward();
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleOpenReaderMode();
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();

      if (key === 'k' && !e.altKey) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (key === 'l') {
        e.preventDefault();
        setAddressFocusSignal((n) => n + 1);
      } else if (key === 'r' && !e.shiftKey) {
        e.preventDefault();
        setTabReloadKeys((prev) => ({ ...prev, [activeTab.id]: (prev[activeTab.id] ?? 0) + 1 }));
      } else if (key === 'h' && !e.shiftKey) {
        e.preventDefault();
        handleOpenInternalPage('peak://history');
      } else if (key === 'j' && !e.shiftKey) {
        e.preventDefault();
        handleOpenInternalPage('peak://downloads');
      } else if (key === 'f' && !e.shiftKey) {
        e.preventDefault();
        setFindOpen(true);
      } else if (key === 'a' && e.shiftKey) {
        e.preventDefault();
        setTabSearchOpen((v) => !v);
      } else if (key === 't' && e.shiftKey) {
        e.preventDefault();
        handleReopenClosedTab();
      } else if (key === 'n' && e.shiftKey) {
        e.preventDefault();
        handleNewPrivateWindow();
      } else if (key === 'n' && !e.shiftKey) {
        e.preventDefault();
        handleNewWindow();
      } else if (key === 't' && !e.shiftKey) {
        e.preventDefault();
        handleNewTab('peak://newtab');
      } else if (key === 'w' && !e.shiftKey) {
        if (currentTabs.length > 1) {
          e.preventDefault();
          handleCloseTab(activeTab.id);
        }
      } else if (key === 'p' && e.shiftKey) {
        e.preventDefault();
        handleTogglePrivate();
      } else if (key === 's' && e.shiftKey) {
        e.preventDefault();
        setSocialsOpen((v) => !v);
      } else if (key === 'b' && e.shiftKey) {
        e.preventDefault();
        updateCurrentProfile((p) => ({
          ...p,
          theme: { ...p.theme, showBookmarksBar: !p.theme.showBookmarksBar },
        }));
      } else if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        applySiteZoom((z) => z + 0.1);
      } else if (e.key === '-') {
        e.preventDefault();
        applySiteZoom((z) => z - 0.1);
      } else if (e.key === '0') {
        e.preventDefault();
        applySiteZoom(1);
      }
    };
    // Mouse side buttons over Peak's own pages and toolbar
    const onSideButton = (e: MouseEvent) => {
      if (e.button !== 3 && e.button !== 4) return;
      e.preventDefault();
      if (e.button === 3) handleBack();
      else handleForward();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mouseup', onSideButton);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mouseup', onSideButton);
    };
  }, [
    currentTabs,
    handleSelectTab,
    handleBack,
    handleForward,
    handleNewTab,
    handleCloseTab,
    handleReopenClosedTab,
    handleNewWindow,
    handleNewPrivateWindow,
    handleTogglePrivate,
    handleOpenReaderMode,
    applySiteZoom,
    updateCurrentProfile,
    currentTabs.length,
    activeTab.id,
  ]);

  // Bookmark handlers
  const handleToggleBookmarkCurrent = () => {
    if (isInternalUrl(activeTab.url)) return;
    const key = normalizeUrlKey(activeTab.url);
    updateCurrentProfile((p) => {
      const exists = p.bookmarks.find((b) => normalizeUrlKey(b.url) === key);
      if (exists) {
        return { ...p, bookmarks: p.bookmarks.filter((b) => b.id !== exists.id) };
      }
      const next: BookmarkItem = {
        id: `bm-${Date.now()}`,
        title: activeTab.title || extractDomain(activeTab.url),
        url: activeTab.url,
        category: classifyBookmark(activeTab.url, activeTab.title),
        pinnedToBar: true,
        favicon: activeTab.favicon,
        addedAt: Date.now(),
      };
      return { ...p, bookmarks: [next, ...p.bookmarks] };
    });
  };

  const handleAddCurrentToBar = () => {
    if (isInternalUrl(activeTab.url)) return;
    const key = normalizeUrlKey(activeTab.url);
    updateCurrentProfile((p) => {
      const exists = p.bookmarks.find((b) => normalizeUrlKey(b.url) === key);
      if (exists) {
        return {
          ...p,
          bookmarks: p.bookmarks.map((b) => (b.id === exists.id ? { ...b, pinnedToBar: true } : b)),
        };
      }
      const next: BookmarkItem = {
        id: `bm-${Date.now()}`,
        title: activeTab.title || extractDomain(activeTab.url),
        url: activeTab.url,
        category: classifyBookmark(activeTab.url, activeTab.title),
        pinnedToBar: true,
        favicon: activeTab.favicon,
        addedAt: Date.now(),
      };
      return { ...p, bookmarks: [next, ...p.bookmarks] };
    });
  };

  const handleAddBookmark = (item: Omit<BookmarkItem, 'id' | 'addedAt'>) => {
    updateCurrentProfile((p) => ({
      ...p,
      bookmarks: [
        { ...item, id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, addedAt: Date.now() },
        ...p.bookmarks,
      ],
    }));
  };

  const handleUpdateBookmark = (id: string, patch: Partial<BookmarkItem>) => {
    updateCurrentProfile((p) => ({
      ...p,
      bookmarks: p.bookmarks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const handleDeleteBookmark = (id: string) => {
    updateCurrentProfile((p) => ({
      ...p,
      bookmarks: p.bookmarks.filter((b) => b.id !== id),
    }));
  };

  const handleTogglePinnedFolder = (category: BookmarkCategory) => {
    updateCurrentProfile((p) => {
      const existing = p.pinnedFolders ?? [];
      const next = existing.includes(category)
        ? existing.filter((c) => c !== category)
        : [...existing, category];
      return { ...p, pinnedFolders: next };
    });
  };

  const handleOpenBookmarkFolder = (category: BookmarkCategory) => {
    const urls = activeProfile.bookmarks
      .filter((b) => b.category === category)
      .map((b) => b.url);
    urls.forEach((u) => handleNewTab(u));
  };

  // Shield handlers
  const handleToggleShield = () => {
    updateCurrentProfile((p) => ({
      ...p,
      shield: { ...p.shield, enabled: !p.shield.enabled },
    }));
  };

  const handleToggleYoutubeSkip = () => {
    updateCurrentProfile((p) => ({
      ...p,
      shield: { ...p.shield, youtubeSkipEnabled: !p.shield.youtubeSkipEnabled },
    }));
  };

  const handleToggleDoh = () => {
    updateCurrentProfile((p) => ({
      ...p,
      shield: { ...p.shield, dohEnabled: !p.shield.dohEnabled },
    }));
  };

  const handleAddRule = (domain: string, type: CustomFilterRule['type']) => {
    updateCurrentProfile((p) => ({
      ...p,
      shield: {
        ...p.shield,
        customRules: [
          { id: `rule-${Date.now()}`, domain, type, enabled: true, addedAt: Date.now() },
          ...p.shield.customRules,
        ],
      },
    }));
  };

  const handleToggleRule = (id: string) => {
    updateCurrentProfile((p) => ({
      ...p,
      shield: {
        ...p.shield,
        customRules: p.shield.customRules.map((r) =>
          r.id === id ? { ...r, enabled: !r.enabled } : r
        ),
      },
    }));
  };

  const handleDeleteRule = (id: string) => {
    updateCurrentProfile((p) => ({
      ...p,
      shield: {
        ...p.shield,
        customRules: p.shield.customRules.filter((r) => r.id !== id),
      },
    }));
  };

  // Site Permission handlers
  const handleRespondPermission = (
    requestId: string,
    decision: SitePermissionDecision
  ) => {
    const req = permissionQueue.find((r) => r.requestId === requestId);
    setPermissionQueue((prev) => prev.filter((r) => r.requestId !== requestId));
    window.peakDesktop?.respondToPermission?.(requestId, decision);

    if (
      req &&
      req.partition !== 'incognito' &&
      (decision === 'allow-always' || decision === 'block-always')
    ) {
      const targetProfile: ProfileId =
        req.partition === 'persist:work' ? 'work' : 'standard';
      const permKeys: SitePermissionKey[] =
        req.permission === 'camera-microphone'
          ? ['camera', 'microphone']
          : [req.permission];
      const savedDecision: 'allow' | 'block' =
        decision === 'allow-always' ? 'allow' : 'block';
      const now = Date.now();
      setProfiles((prev) => {
        const prof = prev[targetProfile];
        const existing = (prof.sitePermissions ?? []).filter(
          (rule) =>
            !(rule.origin === req.origin && permKeys.includes(rule.permission))
        );
        const added: SitePermissionRule[] = permKeys.map((permission) => ({
          id: `perm-${now}-${permission}-${Math.random().toString(36).slice(2, 5)}`,
          origin: req.origin,
          permission,
          decision: savedDecision,
          updatedAt: now,
        }));
        return {
          ...prev,
          [targetProfile]: {
            ...prof,
            sitePermissions: [...added, ...existing],
          },
        };
      });
    }
  };

  const handleToggleSitePermission = (id: string) => {
    updateCurrentProfile((p) => ({
      ...p,
      sitePermissions: (p.sitePermissions ?? []).map((rule) =>
        rule.id === id
          ? {
              ...rule,
              decision: rule.decision === 'allow' ? 'block' : 'allow',
              updatedAt: Date.now(),
            }
          : rule
      ),
    }));
  };

  const handleRemoveSitePermission = (id: string) => {
    updateCurrentProfile((p) => ({
      ...p,
      sitePermissions: (p.sitePermissions ?? []).filter((rule) => rule.id !== id),
    }));
  };

  // Eco & Theme handlers

  const handleUpdateEco = (patch: Partial<EcoSettings>) => {
    updateCurrentProfile((p) => ({ ...p, eco: { ...p.eco, ...patch } }));
  };

  const handleUpdateTheme = (patch: Partial<ThemePreferences>) => {
    updateCurrentProfile((p) => ({ ...p, theme: { ...p.theme, ...patch } }));
  };

  // Socials handlers
  const handleUpdateSocial = (id: SocialPlatformId, patch: Partial<SocialAccount>) => {
    updateCurrentProfile((p) => ({
      ...p,
      socials: p.socials.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const handleAddSocialNote = (note: Omit<SocialStatusNote, 'id' | 'timestamp'>) => {
    const entry: SocialStatusNote = {
      ...note,
      id: `sn-${Date.now()}`,
      timestamp: Date.now(),
    };
    if (isPrivate) {
      setPrivateNotes((prev) => [entry, ...prev]);
    } else {
      updateCurrentProfile((p) => ({ ...p, socialNotes: [entry, ...p.socialNotes] }));
    }
  };

  const handleDeleteSocialNote = (id: string) => {
    if (isPrivate) {
      setPrivateNotes((prev) => prev.filter((n) => n.id !== id));
    } else {
      updateCurrentProfile((p) => ({
        ...p,
        socialNotes: p.socialNotes.filter((n) => n.id !== id),
      }));
    }
  };

  // Vault handlers
  const handleSaveVaultEnvelope = useCallback((envelope: EncryptedEnvelope) => {
    setVaultEnvelope(envelope);
    try {
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(envelope));
    } catch {
      // ignore
    }
  }, []);

  const handleLockVault = useCallback(() => {
    setVaultItems(null);
    setVaultDek(null);
    setVaultLegacyPass(null);
    setVaultRecoveredMode(false);
    setVaultFillRequest(null);
    setVaultFillNotice(null);
    setPendingLoginSave(null);
    setShowPendingPw(false);
  }, []);

  const handleUnlockVault = (
    items: VaultItem[],
    nextEnvelope: EncryptedEnvelope,
    dekBytes: Uint8Array,
    recovered: boolean,
    legacyPassphrase?: string
  ) => {
    setVaultEnvelope(nextEnvelope);
    setVaultItems(items);
    setVaultDek(dekBytes);
    setVaultRecoveredMode(recovered);
    setVaultLegacyPass(legacyPassphrase ?? null);
  };

  const handleChangeVaultAutoLock = (mins: number) => {
    setVaultAutoLockMinutes(mins);
    try {
      localStorage.setItem(VAULT_AUTOLOCK_KEY, String(mins));
    } catch {
      // ignore
    }
  };

  // Auto-lock Vault after inactivity when unlocked
  useEffect(() => {
    if (vaultItems === null || vaultAutoLockMinutes <= 0) return;
    let timer = 0;
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        handleLockVault();
      }, vaultAutoLockMinutes * 60 * 1000);
    };
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'mousemove'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [vaultItems, vaultAutoLockMinutes, handleLockVault]);

  const handleUpdateVaultItems = async (items: VaultItem[]) => {
    if (!vaultEnvelope || !vaultDek) return;
    setVaultItems(items);
    if (vaultEnvelope.version === 2 && vaultEnvelope.passphraseSlot) {
      const nextEnvelope = await reencryptVaultWithDek(vaultEnvelope, items, vaultDek);
      handleSaveVaultEnvelope(nextEnvelope);
    } else if (vaultLegacyPass) {
      // Safely migrate legacy v1 envelope into v2 when saving edits
      const upgraded = await changeVaultPassphrase(
        vaultEnvelope,
        items,
        vaultDek,
        vaultLegacyPass
      );
      handleSaveVaultEnvelope(upgraded);
    }
  };

  const handleResetVault = () => {
    setVaultEnvelope(null);
    handleLockVault();
    try {
      localStorage.removeItem(VAULT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleResetWorkspace = () => {
    const fresh = {
      standard: createDefaultProfile('standard'),
      work: createDefaultProfile('work'),
    };
    setProfiles(fresh);
    setProfileId('standard');
    setIsPrivate(false);
    setPrivateTabs([]);
    setActivePrivateTabId('');
    setPrivateNotes([]);
    handleResetVault();
  };

  const handleSwapSplit = () => {
    if (!activeSplit) return;
    setSplitPair({ left: activeSplit.right, right: activeSplit.left });
    handleSelectTab(activeSplit.right);
  };

  const handleImportProfileBackup = (data: Record<ProfileId, ProfileState>) => {
    setProfiles({
      standard: hydrateProfile(data.standard, 'standard'),
      work: hydrateProfile(data.work, 'work'),
    });
  };

  const renderInternalPageByUrl = (targetUrl: string): React.ReactNode | null => {
    const route = normalizeInternalUrl(targetUrl);
    let page: React.ReactNode = null;
    switch (route) {
      case 'peak://newtab':
        page = (
          <NewTabPage
            profileId={profileId}
            isPrivate={isPrivate}
            bookmarks={activeProfile.bookmarks}
            shield={activeProfile.shield}
            openTabCount={currentTabs.length}
            sleepingTabCount={sleepingTabCount}
            sessionBlocked={sessionBlocked}
            isDesktop={isDesktop}
            theme={activeProfile.theme}
            vaultUnlocked={vaultItems !== null}
            hasPhoto={wallpaper.hasPhoto}
            isDarkPhoto={wallpaper.isDarkPhoto}
            onNavigate={(u) => handleNavigate(u)}
            onOpenLink={(u) => handleNewTab(u)}
            onOpenSocials={() => setSocialsOpen(true)}
            onSwitchProfile={handleSwitchProfile}
            onToggleTabLayout={() =>
              handleUpdateTheme({
                tabLayout: activeProfile.theme.tabLayout === 'vertical' ? 'horizontal' : 'vertical',
              })
            }
            onStartTour={() => {
              setTourStep(0);
              setTourOpen(true);
            }}
          />
        );
        break;
      case 'peak://bookmarks':
        page = (
          <BookmarksPage
            bookmarks={activeProfile.bookmarks}
            pinnedFolders={activeProfile.pinnedFolders ?? []}
            showBookmarksBar={activeProfile.theme.showBookmarksBar}
            onToggleBookmarksBar={() =>
              handleUpdateTheme({ showBookmarksBar: !activeProfile.theme.showBookmarksBar })
            }
            onTogglePinnedFolder={handleTogglePinnedFolder}
            onReplaceBookmarks={(items) =>
              updateCurrentProfile((p) => ({ ...p, bookmarks: items }))
            }
            onAddBookmark={handleAddBookmark}
            onUpdateBookmark={handleUpdateBookmark}
            onDeleteBookmark={handleDeleteBookmark}
            onOpenInTab={(u) => handleNewTab(u)}
          />
        );
        break;
      case 'peak://shield':
        page = (
          <ShieldPage
            shield={activeProfile.shield}
            sitePermissions={activeProfile.sitePermissions ?? []}
            activePartition={activePartition}
            sessionBlocked={sessionBlocked}
            isDesktop={isDesktop}
            onToggleShield={handleToggleShield}
            onToggleYoutubeSkip={handleToggleYoutubeSkip}
            onToggleDoh={handleToggleDoh}
            onAddRule={handleAddRule}
            onToggleRule={handleToggleRule}
            onDeleteRule={handleDeleteRule}
            onToggleSitePermission={handleToggleSitePermission}
            onRemoveSitePermission={handleRemoveSitePermission}
          />
        );
        break;
      case 'peak://eco':
        page = (
          <EcoPage
            eco={activeProfile.eco}
            tabs={currentTabs}
            activeTabId={activeTab.id}
            onUpdateEco={handleUpdateEco}
            onSleepAllIdle={handleSleepAllIdle}
            onWakeAllTabs={handleWakeAllTabs}
            onBulkTabSleepAction={handleBulkTabSleepAction}
            onToggleTabSleep={handleToggleTabSleep}
            onToggleTabKeepAwake={handleToggleTabKeepAwake}
            onToggleTabPin={handleToggleTabPin}
            onSelectTab={handleSelectTab}
          />
        );
        break;
      case 'peak://vault':
        page = (
          <VaultPage
            envelope={vaultEnvelope}
            unlockedItems={vaultItems}
            unlockedDek={vaultDek}
            recoveredMode={vaultRecoveredMode}
            autoLockMinutes={vaultAutoLockMinutes}
            onChangeAutoLockMinutes={handleChangeVaultAutoLock}
            onSaveEnvelope={handleSaveVaultEnvelope}
            onUnlock={handleUnlockVault}
            onClearRecoveredMode={() => setVaultRecoveredMode(false)}
            onLock={handleLockVault}
            onUpdateItems={handleUpdateVaultItems}
            onResetVault={handleResetVault}
            onOpenInTab={(u) => handleNewTab(u)}
            legacyPassphrase={vaultLegacyPass}
          />
        );
        break;
      case 'peak://updates':
        page = <UpdatesPage status={updateStatus} onStatus={setUpdateStatus} />;
        break;
      case 'peak://history':
        page = <HistoryPage profileId={profileId} onOpenInTab={(u) => handleNewTab(u)} />;
        break;
      case 'peak://downloads':
        page = (
          <DownloadsPage
            downloads={downloads}
            onCancel={(id) => window.peakDesktop?.cancelDownload?.(id)}
            onShowInFolder={(id) => window.peakDesktop?.showDownloadInFolder?.(id)}
            onOpenFile={(id) => window.peakDesktop?.openDownload?.(id)}
            onRemove={(id) => setDownloads((prev) => prev.filter((d) => d.id !== id))}
            onClearCompleted={() => setDownloads((prev) => prev.filter((d) => d.state === 'progressing'))}
          />
        );
        break;
      case 'peak://themes':
        page = (
          <ThemesPage
            profileId={profileId}
            theme={activeProfile.theme}
            resolvedDark={resolvedDark}
            onUpdateTheme={handleUpdateTheme}
          />
        );
        break;
      case 'peak://guide':
        page = (
          <GuidePage
            simpleMode={Boolean(activeProfile.theme.simpleMode)}
            onToggleSimpleMode={() =>
              handleUpdateTheme({ simpleMode: !activeProfile.theme.simpleMode })
            }
            onStartTour={() => {
              setTourStep(0);
              setTourOpen(true);
            }}
            onNavigate={(u) => handleNavigate(u)}
          />
        );
        break;
      case 'peak://about':
        page = (
          <AboutPage
            profiles={profiles}
            onImportBackup={handleImportProfileBackup}
            onResetWorkspace={handleResetWorkspace}
            onOpenGuide={() => handleNavigate('peak://guide')}
            onOpenUpdates={() => handleOpenInternalPage('peak://updates')}
          />
        );
        break;
      default:
        return null;
    }
    return (
      <PeakPageBackdrop
        wallpaper={wallpaper}
        variant={route === 'peak://newtab' ? 'newtab' : 'sheet'}
      >
        <React.Suspense fallback={<div className="flex-1 min-h-0" />}>{page}</React.Suspense>
      </PeakPageBackdrop>
    );
  };

  const handleFoundInPage = useCallback((active: number, total: number) => {
    setFindMatches({ active, total });
  }, []);

  const findRequest = useMemo(
    () => ({
      query: findQuery,
      forward: findForward,
      seq: findSeq,
      active: findOpen,
    }),
    [findQuery, findForward, findSeq, findOpen]
  );

  // Mount only the active tab PLUS any web tabs explicitly set to Never Sleep (Keep Awake)
  // Plus up to 5 recently used awake tabs, so switching back is instant (no reload)
  const warmTabIdsRef = useRef<Set<string>>(new Set());
  const bgPreloadIdsRef = useRef<string[]>([]);
  const mountedWebTabs = useMemo(() => {
    warmTabIdsRef.current.add(activeTab.id);
    const webTabs = currentTabs.filter((t) => !isInternalUrl(t.url));
    const liveIds = new Set(webTabs.map((t) => t.id));

    // Prune closed/sleeping tabs and promote newly seen awake background tabs (cap at 4)
    const nextBg = bgPreloadIdsRef.current.filter((id) => {
      if (id === activeTab.id || !liveIds.has(id)) return false;
      const tab = webTabs.find((t) => t.id === id);
      return Boolean(tab && !tab.sleeping);
    });
    for (const t of webTabs) {
      if (
        t.id !== activeTab.id &&
        !t.sleeping &&
        !warmTabIdsRef.current.has(t.id) &&
        !nextBg.includes(t.id) &&
        nextBg.length < 4
      ) {
        nextBg.push(t.id);
      }
    }
    bgPreloadIdsRef.current = nextBg;

    const warmIds = webTabs
      .filter(
        (t) =>
          t.id !== activeTab.id &&
          !t.keepAwake &&
          !t.sleeping &&
          warmTabIdsRef.current.has(t.id)
      )
      .sort((a, b) => b.lastVisited - a.lastVisited)
      .slice(0, 5)
      .map((t) => t.id);

    const keepIds = new Set([...warmIds, ...nextBg]);
    return webTabs.filter(
      (t) =>
        t.id === activeTab.id ||
        Boolean(t.keepAwake) ||
        Boolean(t.audible) ||
        keepIds.has(t.id)
    );
  }, [currentTabs, activeTab.id]);

  const renderActiveViewport = () => {
    const internal = renderInternalPageByUrl(activeTab.url);
    return (
      <>
        {internal}
        {mountedWebTabs.map((tab) => {
          const isTabActive = tab.id === activeTab.id;
          return (
            <WebViewport
              key={tab.id}
              tabId={tab.id}
              url={tab.url}
              reloadKey={tabReloadKeys[tab.id] ?? 0}
              profileId={profileId}
              isPrivate={isPrivate}
              shield={activeProfile.shield}
              isBookmarked={isTabActive ? isCurrentBookmarked : false}
              zoomFactor={zoomFactor}
              isActive={isTabActive}
              muted={Boolean(tab.muted)}
              pauseHiddenVideos={Boolean(activeProfile.eco.pauseHiddenVideos)}
              onAudibleChange={handleWebviewAudible}
              readerRequestSeq={isTabActive ? readerRequestSeq : 0}
              onReaderExtracted={isTabActive ? handleReaderExtracted : undefined}
              vaultFillRequest={isTabActive ? vaultFillRequest : null}
              onVaultFillResult={isTabActive ? handleVaultFillResult : undefined}
              onLoginCaptured={isPrivate ? undefined : handleLoginCaptured}
              findRequest={isTabActive ? findRequest : null}
              onFoundInPage={isTabActive ? handleFoundInPage : undefined}
              onToggleBookmark={handleToggleBookmarkCurrent}
              onWebviewUpdate={handleWebviewUpdate}
            />
          );
        })}
      </>
    );
  };

  return (
    <BrowserChrome
      profileId={profileId}
      isPrivate={isPrivate}
      tabs={currentTabs}
      activeTab={activeTab}
      bookmarks={activeProfile.bookmarks}
      pinnedFolders={activeProfile.pinnedFolders ?? []}
      shield={activeProfile.shield}
      eco={activeProfile.eco}
      theme={activeProfile.theme}
      sessionBlocked={sessionBlocked}
      isDesktop={isDesktop}
      socialsOpen={socialsOpen}
      addressFocusSignal={addressFocusSignal}
      onSelectTab={handleSelectTab}
      onCloseTab={handleCloseTab}
      onDuplicateTab={handleDuplicateTab}
      onSplitWithTab={handleSplitWithTab}
      onToggleTabPin={handleToggleTabPin}
      onToggleTabMute={handleToggleTabMute}
      onToggleTabSleep={handleToggleTabSleep}
      onToggleTabKeepAwake={handleToggleTabKeepAwake}
      onMoveTabToNewWindow={handleMoveTabToNewWindow}
      onReorderTab={handleReorderTab}
      onNewWindow={handleNewWindow}
      onOpenProfileWindow={handleOpenProfileWindow}
      onNewPrivateWindow={handleNewPrivateWindow}
      onSetTabGroup={handleSetTabGroup}
      onCycleTabGroup={handleCycleTabGroup}
      closedTabCount={closedTabs.length}
      onReopenClosedTab={handleReopenClosedTab}
      zoomFactor={zoomFactor}
      onZoomChange={(next) => applySiteZoom(next)}
      onOpenFind={() => setFindOpen(true)}
      onOpenTabSearch={() => setTabSearchOpen(true)}
      onOpenReaderMode={handleOpenReaderMode}
      onOpenSitePassport={() => {
        setVaultFillNotice(null);
        setSitePassportOpen(true);
      }}
      vaultUnlocked={vaultItems !== null}
      vaultMatchCount={matchingVaultLogins.length}
      onOpenSettings={() => setSettingsOpen(true)}
      onGoHome={() => handleNavigate(resolveHomeUrl())}
      onTakeScreenshot={(mode) => void handleTakeScreenshot(mode)}
      onNewTab={(u) =>
        handleNewTab(
          u ?? (homeSettings.mode === 'custom' && homeSettings.useForNewTab ? resolveHomeUrl() : 'peak://newtab')
        )
      }
      onOpenPage={handleOpenInternalPage}
      onNavigate={(u) => handleNavigate(u)}
      onBack={handleBack}
      onForward={handleForward}
      onReload={() => setTabReloadKeys((prev) => ({ ...prev, [activeTab.id]: (prev[activeTab.id] ?? 0) + 1 }))}
      onSwitchProfile={handleSwitchProfile}
      onTogglePrivate={handleTogglePrivate}
      onToggleBookmarkCurrent={handleToggleBookmarkCurrent}
      onAddCurrentToBar={handleAddCurrentToBar}
      onUpdateBookmark={handleUpdateBookmark}
      onDeleteBookmark={handleDeleteBookmark}
      onTogglePinnedFolder={handleTogglePinnedFolder}
      onOpenBookmarkFolder={handleOpenBookmarkFolder}
      onToggleBookmarksBar={() =>
        handleUpdateTheme({ showBookmarksBar: !activeProfile.theme.showBookmarksBar })
      }
      onToggleShield={handleToggleShield}
      onToggleYoutubeSkip={handleToggleYoutubeSkip}
      onToggleDoh={handleToggleDoh}
      onUpdateEco={handleUpdateEco}
      onSleepAllIdle={handleSleepAllIdle}
      onWakeAllTabs={handleWakeAllTabs}
      onToggleSocials={() => setSocialsOpen((v) => !v)}
      onSendToWebPanel={(url, title) => {
        setPanelOverride({ url, title });
        setSocialsOpen(true);
        const tabToClose = currentTabs.find((t) => t.url === url) ?? activeTab;
        if (tabToClose?.id) handleCloseTab(tabToClose.id);
      }}
      onToggleTabLayout={() =>
        handleUpdateTheme({
          tabLayout: activeProfile.theme.tabLayout === 'vertical' ? 'horizontal' : 'vertical',
        })
      }
      onToggleSimpleMode={() =>
        handleUpdateTheme({ simpleMode: !activeProfile.theme.simpleMode })
      }
      onStartTour={() => {
        setTourStep(0);
        setTourOpen(true);
      }}
      onOpenDownloads={() => handleOpenInternalPage('peak://downloads')}
      updateReady={updateStatus?.state === 'ready'}
      onOpenUpdates={() => handleOpenInternalPage('peak://updates')}
      activeDownloadCount={downloads.filter((d) => d.state === 'progressing').length}
      splitViewOpen={splitViewOpen}
      splitPair={activeSplit}
      onUnsplit={() => setSplitPair(null)}
      onToggleSplitView={toggleSplit}
    >
      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        <div className="flex-1 min-w-0 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
            {renderActiveViewport()}
          </main>

          {activeSplit && splitRight && (
            // Stays mounted while hidden so the right side does not reload.
            <div className={splitViewOpen ? 'contents' : 'hidden'}>
              <SplitViewPane
                key={splitRight.id}
                url={splitRight.url}
                partition={activePartition}
                onChangeUrl={handleSplitUrlChange}
                onSwap={handleSwapSplit}
                onClose={() => setSplitPair(null)}
                renderInternal={renderInternalPageByUrl}
              />
            </div>
          )}
        </div>

        {windowNotice && (
          <div className="px-4 py-2 text-xs bg-[var(--vesper-surface)] border-t border-[var(--vesper-border)] flex items-center justify-between gap-3 shrink-0">
            <span className="text-[var(--vesper-text)]">{windowNotice}</span>
            <button
              type="button"
              onClick={() => setWindowNotice(null)}
              className="text-[var(--vesper-accent)] hover:underline whitespace-nowrap cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {downloadsVisible && downloads.length > 0 && (
          <DownloadsBar
            downloads={downloads}
            onCancel={(id) => window.peakDesktop?.cancelDownload?.(id)}
            onShowInFolder={(id) => window.peakDesktop?.showDownloadInFolder?.(id)}
            onOpenFile={(id) => window.peakDesktop?.openDownload?.(id)}
            onDismiss={() => setDownloadsVisible(false)}
          />
        )}
      </div>

      <FindInPageBar
        open={findOpen}
        query={findQuery}
        activeMatch={findMatches.active}
        totalMatches={findMatches.total}
        isDesktop={isDesktop}
        onChangeQuery={(value) => {
          setFindQuery(value);
          setFindForward(true);
          setFindSeq(0);
        }}
        onFindNext={(forward) => {
          setFindForward(forward);
          setFindSeq((n) => n + 1);
        }}
        onClose={() => {
          setFindOpen(false);
          setFindMatches({ active: 0, total: 0 });
        }}
      />

      <SocialsDrawer
        open={socialsOpen}
        onClose={() => setSocialsOpen(false)}
        accounts={activeProfile.socials}
        notes={isPrivate ? privateNotes : activeProfile.socialNotes}
        profileId={profileId}
        isPrivate={isPrivate}
        onUpdateAccount={handleUpdateSocial}
        onAddNote={handleAddSocialNote}
        onDeleteNote={handleDeleteSocialNote}
        onOpenInTab={(u, title) => handleNewTab(u, title)}
                activeTabTitle={activeTab.title}
                activeTabUrl={activeTab.url}
                onRunBookmarklet={(code) => runBookmarkletInActiveTab(code)}
        panelOverride={panelOverride}
        onClearPanelOverride={() => setPanelOverride(null)}
      />

      <TourOverlay
        open={tourOpen}
        stepIndex={tourStep}
        onChangeStep={setTourStep}
        onClose={() => setTourOpen(false)}
        onNavigate={(u) => handleNavigate(u)}
      />

      <PermissionPrompt
        request={permissionQueue[0] ?? null}
        queueCount={permissionQueue.length}
        onRespond={handleRespondPermission}
      />

      <CommandPalette
        open={paletteOpen}
        items={paletteOpen ? buildPaletteItems() : []}
        onClose={() => setPaletteOpen(false)}
        onSearchWeb={(q) =>
          handleNewTab(`https://www.google.com/search?q=${encodeURIComponent(q)}`)
        }
      />
      <PageContextMenu
        menu={pageContextMenu}
        isPageBookmarked={isCurrentBookmarked}
        onClose={() => setPageContextMenu(null)}
        onBack={handleBack}
        onForward={handleForward}
        onReload={() => setTabReloadKeys((prev) => ({ ...prev, [activeTab.id]: (prev[activeTab.id] ?? 0) + 1 }))}
        onToggleBookmarkCurrent={handleToggleBookmarkCurrent}
        onOpenInNewTab={(u) => handleNewTab(u)}
        onOpenInNewWindow={(u) => window.peakDesktop?.openNewWindow ? void window.peakDesktop.openNewWindow({ profile: profileId, isPrivate, initialUrl: u, detached: true }) : handleNewTab(u)}
        onOpenInPrivateWindow={(u) => window.peakDesktop?.openNewWindow ? void window.peakDesktop.openNewWindow({ isPrivate: true, initialUrl: u, detached: true }) : handleNewTab(u)}
        onSearchGoogle={(q) => handleNewTab(`https://www.google.com/search?q=${encodeURIComponent(q)}`)}
        onSearchImage={(u) => handleNewTab(`https://lens.google.com/uploadbyurl?url=${encodeURIComponent(u)}`)}
        onEditAction={(wcId, action) => window.peakDesktop?.contextEditAction?.(wcId, action)}
        onDownloadUrl={(wcId, u) => window.peakDesktop?.contextDownloadUrl?.(wcId, u)}
        onSavePage={(wcId) => window.peakDesktop?.contextSavePage?.(wcId)}
        onPrint={(wcId) => window.peakDesktop?.contextPrint?.(wcId)}
        onViewSource={(wcId, u) => window.peakDesktop?.contextViewSource?.(wcId, u)}
        onCopyImage={(wcId, x, y) => window.peakDesktop?.contextCopyImage?.(wcId, x, y)}
        onReplaceMisspelling={(wcId, word) => window.peakDesktop?.contextReplaceMisspelling?.(wcId, word)}
        onAddToDictionary={(wcId, word) => window.peakDesktop?.contextAddToDictionary?.(wcId, word)}
        onMediaAction={(wcId, action, x, y) => window.peakDesktop?.contextMediaAction?.(wcId, action, x, y)}
        onOpenVaultAutofill={() => {
          setVaultFillNotice(null);
          setSitePassportOpen(true);
        }}
        vaultUnlocked={vaultItems !== null}
        vaultMatchCount={matchingVaultLogins.length}
        onTakeScreenshot={(mode, wcId) => void handleTakeScreenshot(mode, wcId)}
        onInspect={(wcId, x, y) => window.peakDesktop?.contextInspect?.(wcId, x, y)}
      />
      <TabSearchModal
        open={tabSearchOpen}
        tabs={currentTabs}
        activeTabId={activeTab.id}
        onSelectTab={handleSelectTab}
        onCloseTab={handleCloseTab}
        onToggleTabMute={handleToggleTabMute}
        onClose={() => setTabSearchOpen(false)}
      />

      <ReaderModeOverlay
        open={readerOpen}
        loading={readerLoading}
        error={readerError}
        article={readerArticle}
        onClose={() => setReaderOpen(false)}
      />

      <SitePassportModal
        open={sitePassportOpen}
        origin={activeOrigin}
        domain={activeDomainKey}
        isPrivate={isPrivate}
        profileName={activeProfile.name}
        isDesktop={isDesktop}
        sitePermissions={activeProfile.sitePermissions ?? []}
        zoomFactor={zoomFactor}
        vaultUnlocked={vaultItems !== null}
        matchingLogins={matchingVaultLogins}
        vaultFillNotice={vaultFillNotice}
        onSetPermission={handleSetSitePermission}
        onZoomChange={(next) => applySiteZoom(next)}
        onAutofillLogin={handleTriggerVaultAutofill}
        onOpenVault={() => handleOpenInternalPage('peak://vault')}
        onForgetSite={handleForgetCurrentSite}
        onReloadSite={() => setTabReloadKeys((prev) => ({ ...prev, [activeTab.id]: (prev[activeTab.id] ?? 0) + 1 }))}
        onClose={() => setSitePassportOpen(false)}
      />
      <SettingsModal
        open={settingsOpen}
        homeSettings={homeSettings}
        onChangeHomeSettings={handleChangeHomeSettings}
        siteZoomMap={siteZoomMap}
        sitePermissions={activeProfile.sitePermissions ?? []}
        onToggleSitePermission={handleToggleSitePermission}
        onRemoveSitePermission={handleRemoveSitePermission}
        onChangeSiteZoom={(domain, nextZoom) => {
          const clamped = Math.min(2.5, Math.max(0.5, Number(nextZoom.toFixed(2))));
          setSiteZoomMap((prev) => {
            const copy = { ...prev };
            if (Math.abs(clamped - 1) < 0.01) delete copy[domain];
            else copy[domain] = clamped;
            try {
              localStorage.setItem(SITE_ZOOM_KEY, JSON.stringify(copy));
            } catch {
              // ignore storage errors
            }
            return copy;
          });
          if (domain === activeDomainKey) {
            setZoomFactor(clamped);
          }
        }}
        onResetAllZoom={() => {
          setSiteZoomMap({});
          setZoomFactor(1);
          try {
            localStorage.removeItem(SITE_ZOOM_KEY);
          } catch {
            // ignore storage errors
          }
        }}
        onClose={() => setSettingsOpen(false)}
      />

      {pendingLoginSave && vaultItems !== null && (
        <div
          role="dialog"
          aria-label="Save login to Peak Vault"
          className="fixed top-24 right-5 z-[130] w-80 rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-2xl p-4 space-y-3"
        >
          <div className="space-y-0.5">
            <p className="font-display font-semibold text-xs">
              {pendingLoginSave.existingId
                ? `Update password for ${pendingLoginSave.domain}?`
                : `Save login for ${pendingLoginSave.domain}?`}
            </p>
            <p className="text-[11px] text-[var(--vesper-text-muted)]">
              Stored encrypted inside your Peak Vault.
            </p>
          </div>
          <div className="space-y-1.5 text-xs">
            {pendingLoginSave.username && (
              <div className="px-2.5 py-1.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] font-mono text-[11px] truncate">
                {pendingLoginSave.username}
              </div>
            )}
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] font-mono text-[11px]">
              <span className="truncate">
                {showPendingPw ? pendingLoginSave.password : '•'.repeat(Math.min(18, Math.max(8, pendingLoginSave.password.length)))}
              </span>
              <button
                type="button"
                onClick={() => setShowPendingPw((v) => !v)}
                className="text-[10px] font-sans text-[var(--vesper-accent)] hover:underline shrink-0 cursor-pointer"
              >
                {showPendingPw ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingLoginSave(null);
                setShowPendingPw(false);
              }}
              className="px-2.5 py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
            >
              Not now
            </button>
            <button
              type="button"
              onClick={() => void handleSaveCapturedLogin()}
              className="px-3 py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] cursor-pointer"
            >
              {pendingLoginSave.existingId ? 'Update Password' : 'Save to Vault'}
            </button>
          </div>
        </div>
      )}
      {screenshotToast && (
        <div
          role="status"
          className="fixed bottom-12 right-5 z-[140] px-3.5 py-2 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] text-xs shadow-xl"
        >
          {screenshotToast}
        </div>
      )}
      <OfflineIndicator />
    </BrowserChrome>
  );
}

// context-menu listener hook marker
