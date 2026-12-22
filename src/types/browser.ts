export type ProfileId = 'standard' | 'work';

export type ThemeMode = 'light' | 'dark' | 'system';

export type ThemePalette =
  | 'floresops'
  | 'slate'
  | 'nordic'
  | 'pine'
  | 'copper'
  | 'ink'
  | 'cream-olive'
  | 'honey-cerulean-mist'
  | 'cyberpunk'
  | 'maroon-beige'
  | 'peach-sage'
  | 'lavender-mist';

export type TabLayout = 'horizontal' | 'vertical';

export type DensityMode = 'comfortable' | 'compact';

export type CornerStyle = 'rounded' | 'sharp';

export type WallpaperId = 'alpine' | 'obsidian' | 'forest' | 'custom' | 'none';

export type SocialPlatformId =
  | 'facebook'
  | 'instagram'
  | 'x'
  | 'threads'
  | 'linkedin'
  | 'youtube'
  | 'github'
  | 'discord'
  | 'slack'
  | 'google-meet'
  | 'zoom'
  | 'microsoft-teams';

export type TabGroupId = 'work' | 'media' | 'shopping' | 'social';

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  history: string[];
  historyIndex: number;
  favicon?: string;
  group?: TabGroupId;
  pinned?: boolean;
  isPrivate?: boolean;
  sleeping?: boolean;
  sleptAt?: number;
  keepAwake?: boolean;
  audible?: boolean;
  muted?: boolean;
  lastVisited: number;
}

export type EcoMode = 'eco' | 'balanced' | 'performance';

export interface EcoSettings {
  mode: EcoMode;
  idleTimeoutSeconds: number;
  keepPinnedAwake: boolean;
  autoSleepLoaded: boolean;
  pauseHiddenVideos?: boolean;
  neverSleepDomains: string[];
}

export type BookmarkCategory =
  | 'Development'
  | 'Design'
  | 'Work & Docs'
  | 'News & Reading'
  | 'Social'
  | 'Finance'
  | 'Shopping'
  | 'Entertainment'
  | 'General';

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  category: BookmarkCategory;
  pinnedToBar: boolean;
  favicon?: string;
  addedAt: number;  folder?: string;
  note?: string;
}

export interface CustomFilterRule {
  id: string;
  domain: string;
  type: 'block' | 'allow';
  enabled: boolean;
  addedAt: number;
}

export interface ShieldSettings {
  enabled: boolean;
  youtubeSkipEnabled: boolean;
  dohEnabled: boolean;
  customRules: CustomFilterRule[];
}

export interface SocialStatusNote {
  id: string;
  platformId: SocialPlatformId;
  content: string;
  timestamp: number;
  kind: 'status' | 'reminder' | 'saved-link';
}

export interface SocialAccount {
  id: SocialPlatformId;
  name: string;
  handle: string;
  profileUrl: string;
  baseUrl: string;
  connected: boolean;
  muteNotifications: boolean;
  accentColor: string;
  lastCheckedAt: number | null;
}

export interface ThemePreferences {
  mode: ThemeMode;
  palette: ThemePalette;
  wallpaper: WallpaperId;
  customWallpaper?: string;
  wallpaperDim?: number;
  tabLayout: TabLayout;
  density: DensityMode;
  corners: CornerStyle;
  showBookmarksBar: boolean;
  reduceMotion: boolean;
  simpleMode?: boolean;
  sidebarWallpaper?: boolean;
}

export interface VaultItem {
  id: string;
  title: string;
  category: 'Credential' | 'Note' | 'Recovery Key';
  username?: string;
  secret: string;
  url?: string;
  updatedAt: number;
}

export interface WrappedDekSlot {
  salt: string;
  iv: string;
  wrappedKey: string;
}

export interface EncryptedEnvelope {
  version: 1 | 2;
  algorithm: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA-256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  passphraseSlot?: WrappedDekSlot;
  recoverySlot?: WrappedDekSlot;
  updatedAt: number;
}

export type SitePermissionKey =
  | 'camera'
  | 'microphone'
  | 'geolocation'
  | 'notifications'
  | 'display-capture';

export type SitePermissionRequestType = SitePermissionKey | 'camera-microphone';

export type SitePermissionDecision =
  | 'allow-once'
  | 'allow-always'
  | 'block-once'
  | 'block-always';

export interface SitePermissionRule {
  id: string;
  origin: string;
  permission: SitePermissionKey;
  decision: 'allow' | 'block';
  updatedAt: number;
}

export interface PendingPermissionRequest {
  requestId: string;
  partition: string;
  origin: string;
  permission: SitePermissionRequestType;
}

export interface ProfileState {
  id: ProfileId;
  name: string;
  tabs: BrowserTab[];
  activeTabId: string;
  bookmarks: BookmarkItem[];
  pinnedFolders?: BookmarkCategory[];
  socials: SocialAccount[];
  socialNotes: SocialStatusNote[];
  shield: ShieldSettings;
  sitePermissions?: SitePermissionRule[];
  eco: EcoSettings;
  theme: ThemePreferences;
  recentUrls: { url: string; title: string; visitedAt: number }[];
}

export interface PeakMemoryMetrics {
  totalMB: number;
  browserMB: number;
  gpuMB: number;
  rendererMB: number;
  processCount: number;
  processes: { pid: number; type: string; memoryMB: number }[];
}

export interface DownloadEntry {
  id: string;
  filename: string;
  receivedBytes: number;
  totalBytes: number;
  state: 'progressing' | 'completed' | 'cancelled' | 'interrupted';
  canShow: boolean;
}

export interface UpdateStatus {
  state: 'dev' | 'idle' | 'checking' | 'none' | 'downloading' | 'ready' | 'error';
  version: string;
  percent: number;
  error: string;
  checkedAt: number;
  currentVersion: string;
  packaged: boolean;
}

export interface GpuSettingsState {
  highPerformanceGpu: boolean;
  activeAtLaunch: boolean;
  restartRequired: boolean;
}

export interface HomeSettingsState {
  mode: 'peak' | 'custom';
  customUrl: string;
  useForNewTab: boolean;
}

export interface DownloadSettingsState {
  defaultDir: string;
  effectiveDir: string;
  askEveryTime: boolean;
}

export interface PageContextMenuPayload {
  webContentsId: number;
  x: number;
  y: number;
  pageURL?: string;
  linkURL: string;
  linkText?: string;
  srcURL: string;
  mediaType: string;
  selectionText: string;
  misspelledWord?: string;
  dictionarySuggestions?: string[];
  isEditable: boolean;
  editFlags: { canCut: boolean; canCopy: boolean; canPaste: boolean; canSelectAll: boolean };
  canGoBack: boolean;
  canGoForward: boolean;
}

export interface PeakDesktopBridge {
  onOpenInternalPage?: (callback: (url: string) => void) => () => void;
  isElectron: boolean;
  syncShieldConfig: (config: {
    enabled: boolean;
    youtubeSkipEnabled: boolean;
    dohEnabled: boolean;
    customRules: { domain: string; type: 'block' | 'allow'; enabled: boolean }[];
  }) => void;
  getBlockedCount: (partition: string) => Promise<number>;
  onBlockedCountUpdated?: (
    callback: (payload: { partition: string; count: number }) => void
  ) => () => void;
  clearPrivateSession: () => Promise<boolean>;
  openExternal: (url: string) => void;
  onOpenNewTab?: (callback: (url: string, options?: { activate?: boolean }) => void) => () => void;
  syncSitePermissions?: (
    partition: 'persist:standard' | 'persist:work',
    rules: { origin: string; permission: SitePermissionKey; decision: 'allow' | 'block' }[]
  ) => void;
  onPermissionRequest?: (
    callback: (payload: PendingPermissionRequest) => void
  ) => () => void;
  onPermissionExpired?: (callback: (requestId: string) => void) => () => void;
  respondToPermission?: (
    requestId: string,
    decision: SitePermissionDecision
  ) => void;
  getMemoryMetrics?: () => Promise<PeakMemoryMetrics | null>;
  getCacheSize?: (partition: string) => Promise<number>;
  clearCacheOnly?: (partition: string) => Promise<boolean>;
  clearSiteData?: (partition: string, origin: string) => Promise<boolean>;
  clearAllSiteData?: (partition: string) => Promise<boolean>;
  onDownloadUpdated?: (callback: (entry: DownloadEntry) => void) => () => void;
  cancelDownload?: (id: string) => void;
  showDownloadInFolder?: (id: string) => void;
  openDownload?: (id: string) => void;
  onUpdateStatus?: (callback: (status: UpdateStatus) => void) => () => void;
  getUpdateStatus?: () => Promise<UpdateStatus>;
  checkForUpdates?: () => Promise<UpdateStatus>;
  installUpdate?: () => Promise<boolean>;
  onPageContextMenu?: (callback: (payload: PageContextMenuPayload) => void) => () => void;
  contextEditAction?: (webContentsId: number, action: 'cut' | 'copy' | 'paste' | 'selectAll') => void;
  contextDownloadUrl?: (webContentsId: number, url: string) => void;
  contextInspect?: (webContentsId: number, x: number, y: number) => void;
  contextSavePage?: (webContentsId: number) => void;
  contextPrint?: (webContentsId: number) => void;
  capturePage?: (options?: { mode?: 'copy' | 'save'; webContentsId?: number }) => Promise<{
    ok: boolean;
    mode?: 'copy' | 'save';
    filePath?: string;
    canceled?: boolean;
  }>;
  contextViewSource?: (webContentsId: number, url: string) => void;
  contextCopyImage?: (webContentsId: number, x: number, y: number) => void;
  contextReplaceMisspelling?: (webContentsId: number, word: string) => void;
  contextAddToDictionary?: (webContentsId: number, word: string) => void;
  contextMediaAction?: (webContentsId: number, action: 'pip' | 'loop', x: number, y: number) => void;
  getGpuSettings?: () => Promise<GpuSettingsState>;
  clickGoogleVoiceMic?: (webContentsId: number) => Promise<boolean>;
  setGpuSettings?: (highPerformanceGpu: boolean) => Promise<GpuSettingsState>;
  getDownloadSettings?: () => Promise<DownloadSettingsState>;
  setDownloadSettings?: (patch: { defaultDir?: string; askEveryTime?: boolean }) => Promise<DownloadSettingsState>;
  pickDownloadFolder?: () => Promise<DownloadSettingsState>;
  openDownloadFolder?: () => Promise<boolean>;
  onZoomWheel?: (callback: (delta: 1 | -1) => void) => () => void;
  openNewWindow?: (options?: {
    profile?: ProfileId;
    initialUrl?: string;
    isPrivate?: boolean;
    detached?: boolean;
  }) => Promise<boolean>;
  getWindowCount?: () => Promise<number>;
  isDefaultBrowser?: () => Promise<boolean>;
  openDefaultAppsSettings?: () => Promise<boolean>;
  detectBrowserBookmarks?: () => Promise<DetectedBrowserBookmarksSource[]>;
  readBrowserBookmarks?: (
    browserId: 'edge' | 'chrome' | 'brave'
  ) => Promise<{ sourceLabel: string; items: ImportedBookmarkCandidate[] } | null>;
}

export interface DetectedBrowserBookmarksSource {
  id: 'edge' | 'chrome' | 'brave';
  label: string;
  count: number;
}

export interface ImportedBookmarkCandidate {
  title: string;
  url: string;
  folder: string;
}

declare global {
  const __APP_VERSION__: string;
  interface Window {
    peakDesktop?: PeakDesktopBridge;
  }
}
