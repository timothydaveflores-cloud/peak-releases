import type {
  BookmarkItem,
  BrowserTab,
  EcoSettings,
  ProfileId,
  ProfileState,
  ShieldSettings,
  SocialAccount,
  SocialStatusNote,
  ThemePalette,
  ThemePreferences,
  WallpaperId,
} from '../types/browser';

export const WALLPAPERS: {
  id: WallpaperId;
  label: string;
  description: string;
  src: string | null;
  tone: 'light' | 'dark' | 'neutral';
}[] = [
  {
    id: 'alpine',
    label: 'Alpine Glass',
    description: 'Sunlit limestone and frosted horizon',
    src: '/src/assets/images/wallpaper_alpine_light_1797745668595.jpg',
    tone: 'light',
  },
  {
    id: 'obsidian',
    label: 'Obsidian Night',
    description: 'Quiet basalt planes over still water',
    src: '/src/assets/images/wallpaper_obsidian_night_1797745668669.jpg',
    tone: 'dark',
  },
  {
    id: 'forest',
    label: 'Nordic Cedar',
    description: 'Misty morning pine canopy',
    src: '/src/assets/images/wallpaper_forest_calm_1797745668458.jpg',
    tone: 'neutral',
  },
  {
    id: 'none',
    label: 'Solid Minimal',
    description: 'Zero background imagery for peak focus',
    src: null,
    tone: 'neutral',
  },
];

export const THEME_PALETTES: {
  id: ThemePalette;
  label: string;
  swatchLight: string;
  swatchDark: string;
}[] = [
  { id: 'floresops', label: 'FloresOps Indigo', swatchLight: '#4f46e5', swatchDark: '#818cf8' },
  { id: 'ink', label: 'FloresOps Ink', swatchLight: '#111827', swatchDark: '#f3f4f6' },
  { id: 'slate', label: 'Slate Blue', swatchLight: '#1d4ed8', swatchDark: '#60a5fa' },
  { id: 'nordic', label: 'Nordic Ice', swatchLight: '#0369a1', swatchDark: '#38bdf8' },
  { id: 'pine', label: 'Forest Pine', swatchLight: '#166534', swatchDark: '#4ade80' },
  { id: 'copper', label: 'Sunset Copper', swatchLight: '#b45309', swatchDark: '#fbbf24' },
];

export const SIGNATURE_THEMES: {
  id: ThemePalette;
  label: string;
  description: string;
  defaultMode: 'light' | 'dark';
  swatches: [string, string, string];
}[] = [
  {
    id: 'cream-olive',
    label: 'Cream & Olive',
    description: 'Warm cream pages with grounded olive green accents',
    defaultMode: 'light',
    swatches: ['#f6f1e4', '#586934', '#d8d0b8'],
  },
  {
    id: 'honey-cerulean-mist',
    label: 'Honey, Cerulean & Mist',
    description: 'Soft mist surfaces paired with cerulean blue and honey gold',
    defaultMode: 'light',
    swatches: ['#eaf2f6', '#0e749b', '#d99526'],
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk',
    description: 'Deep purple night with neon hot pink and electric blue',
    defaultMode: 'dark',
    swatches: ['#120a24', '#ff2d95', '#38bdf8'],
  },
  {
    id: 'maroon-beige',
    label: 'Maroon & Beige',
    description: 'Classic warm beige linen with rich deep maroon accents',
    defaultMode: 'light',
    swatches: ['#efe6d8', '#7a1f31', '#cbbba3'],
  },
  {
    id: 'peach-sage',
    label: 'Peach & Sage',
    description: 'Soft apricot surfaces with calm sage green accents',
    defaultMode: 'light',
    swatches: ['#f9ece3', '#5c7a67', '#d8c5b6'],
  },
  {
    id: 'lavender-mist',
    label: 'Lavender Mist',
    description: 'Airy lilac-gray surfaces with muted plum-indigo accents',
    defaultMode: 'light',
    swatches: ['#f2effa', '#6b5ca5', '#cfc8e6'],
  },
];

export const INTERNAL_PAGES: { url: string; title: string; subtitle: string }[] = [
  { url: 'peak://newtab', title: 'New Tab', subtitle: 'Start page and speed dial' },
  { url: 'peak://bookmarks', title: 'Bookmarks', subtitle: 'Library and one-click auto-sort' },
  { url: 'peak://shield', title: 'Shield & Ad-Blocker', subtitle: 'Real ad blocker, YouTube skipper & encrypted DNS' },
  { url: 'peak://eco', title: 'Tabs & Sleep', subtitle: 'Pin tabs and auto-sleep idle pages' },
  { url: 'peak://vault', title: 'Encrypted Vault', subtitle: 'AES-GCM 256-bit local storage' },
  { url: 'peak://updates', title: 'Updates', subtitle: 'Version, check for updates, restart to install' },
  { url: 'peak://history', title: 'History', subtitle: 'Pages you visited' },
  { url: 'peak://downloads', title: 'Downloads', subtitle: 'Active transfers and saved file history' },
  { url: 'peak://themes', title: 'Themes & Layout', subtitle: 'Appearance, wallpapers, and tabs' },
  { url: 'peak://guide', title: 'User Guide', subtitle: 'Quick tour and how Peak works' },
  { url: 'peak://about', title: 'Support & Legal', subtitle: 'Donate, Terms, Privacy & backups' },
];

export function isInternalUrl(url: string): boolean {
  return url.startsWith('peak://') || url.startsWith('vesper://');
}

export function normalizeInternalUrl(url: string): string {
  return url.startsWith('vesper://') ? url.replace(/^vesper:\/\//, 'peak://') : url;
}

export function createDefaultEco(): EcoSettings {
  return {
    mode: 'eco',
    idleTimeoutSeconds: 120,
    keepPinnedAwake: true,
    autoSleepLoaded: true,
    neverSleepDomains: ['finance.floresops.com'],
  };
}

export function createNewTab(url: string = 'peak://newtab', isPrivate: boolean = false): BrowserTab {
  const normalized = normalizeInternalUrl(url);
  const internal = INTERNAL_PAGES.find((p) => p.url === normalized);
  let title = internal ? internal.title : normalized;
  if (!internal) {
    try {
      const parsed = new URL(normalized.startsWith('http') ? normalized : `https://${normalized}`);
      title = parsed.hostname.replace(/^www\./, '');
    } catch {
      title = normalized;
    }
  }
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    url: normalized,
    history: [normalized],
    historyIndex: 0,
    isPrivate,
    sleeping: false,
    lastVisited: Date.now(),
  };
}

export function createDefaultShield(): ShieldSettings {
  return {
    enabled: true,
    youtubeSkipEnabled: true,
    dohEnabled: false,
    customRules: [],
  };
}

export function createDefaultSocials(profile: ProfileId): SocialAccount[] {
  const isWork = profile === 'work';
  return [
    {
      id: 'facebook',
      name: 'Facebook',
      handle: '',
      profileUrl: 'https://www.facebook.com',
      baseUrl: 'https://www.facebook.com',
      connected: false,
      muteNotifications: false,
      accentColor: '#1877F2',
      lastCheckedAt: null,
    },
    {
      id: 'instagram',
      name: 'Instagram',
      handle: '',
      profileUrl: 'https://www.instagram.com',
      baseUrl: 'https://www.instagram.com',
      connected: false,
      muteNotifications: false,
      accentColor: '#E4405F',
      lastCheckedAt: null,
    },
    {
      id: 'x',
      name: 'X',
      handle: '',
      profileUrl: 'https://x.com',
      baseUrl: 'https://x.com',
      connected: true,
      muteNotifications: false,
      accentColor: '#52525B',
      lastCheckedAt: Date.now() - 1000 * 60 * 42,
    },
    {
      id: 'threads',
      name: 'Threads',
      handle: '',
      profileUrl: 'https://www.threads.net',
      baseUrl: 'https://www.threads.net',
      connected: false,
      muteNotifications: false,
      accentColor: '#6B7280',
      lastCheckedAt: null,
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      handle: '',
      profileUrl: 'https://www.linkedin.com',
      baseUrl: 'https://www.linkedin.com',
      connected: isWork,
      muteNotifications: false,
      accentColor: '#0A66C2',
      lastCheckedAt: isWork ? Date.now() - 1000 * 60 * 18 : null,
    },
    {
      id: 'youtube',
      name: 'YouTube',
      handle: '',
      profileUrl: 'https://www.youtube.com',
      baseUrl: 'https://www.youtube.com',
      connected: !isWork,
      muteNotifications: false,
      accentColor: '#DC2626',
      lastCheckedAt: !isWork ? Date.now() - 1000 * 60 * 65 : null,
    },
  {
    id: 'github',
    name: 'GitHub',
    handle: '',
    profileUrl: 'https://github.com',
    baseUrl: 'https://github.com',
    connected: isWork,
    muteNotifications: false,
    accentColor: '#24292F',
    lastCheckedAt: null,
  },
  {
    id: 'discord',
    name: 'Discord',
    handle: '',
    profileUrl: 'https://discord.com/app',
    baseUrl: 'https://discord.com/app',
    connected: false,
    muteNotifications: false,
    accentColor: '#5865F2',
    lastCheckedAt: null,
  },
  {
    id: 'slack',
    name: 'Slack',
    handle: '',
    profileUrl: 'https://app.slack.com',
    baseUrl: 'https://app.slack.com',
    connected: false,
    muteNotifications: false,
    accentColor: '#611F69',
    lastCheckedAt: null,
  },
  {
    id: 'google-meet',
    name: 'Google Meet',
    handle: '',
    profileUrl: 'https://meet.google.com',
    baseUrl: 'https://meet.google.com',
    connected: false,
    muteNotifications: false,
    accentColor: '#00897B',
    lastCheckedAt: null,
  },
  {
    id: 'zoom',
    name: 'Zoom',
    handle: '',
    profileUrl: 'https://zoom.us',
    baseUrl: 'https://zoom.us',
    connected: false,
    muteNotifications: false,
    accentColor: '#2D8CFF',
    lastCheckedAt: null,
  },
  {
    id: 'microsoft-teams',
    name: 'Microsoft Teams',
    handle: '',
    profileUrl: 'https://teams.microsoft.com',
    baseUrl: 'https://teams.microsoft.com',
    connected: false,
    muteNotifications: false,
    accentColor: '#6264A7',
    lastCheckedAt: null,
  },

  ];
}

// New profiles start clean with no pre-added clutter bookmarks
const EMPTY_BOOKMARKS: BookmarkItem[] = [];

export function createDefaultTheme(profile: ProfileId): ThemePreferences {
  if (profile === 'work') {
    return {
      mode: 'light',
      palette: 'floresops',
      wallpaper: 'none',
      tabLayout: 'vertical',
      density: 'compact',
      corners: 'rounded',
      showBookmarksBar: false,
      reduceMotion: false,
      simpleMode: false,
      sidebarWallpaper: true,
    };
  }
  return {
    mode: 'light',
    palette: 'floresops',
    wallpaper: 'none',
    tabLayout: 'horizontal',
    density: 'comfortable',
    corners: 'rounded',
    showBookmarksBar: false,
    reduceMotion: false,
    simpleMode: false,
  };
}

function createInitialSocialNotes(profile: ProfileId): SocialStatusNote[] {
  const now = Date.now();
  if (profile === 'work') {
    return [
      {
        id: 'sn-w1',
        platformId: 'linkedin',
        content: 'Draft reminder: share quarterly open-source security notes on Tuesday morning.',
        timestamp: now - 1000 * 60 * 90,
        kind: 'reminder',
      },
    ];
  }
  return [
    {
      id: 'sn-s1',
      platformId: 'youtube',
      content: 'Watch later: short talk on local-first encryption architectures.',
      timestamp: now - 1000 * 60 * 140,
      kind: 'saved-link',
    },
  ];
}

export function createDefaultProfile(profile: ProfileId): ProfileState {
  const initialTab = createNewTab('peak://newtab');
  return {
    id: profile,
    name: profile === 'work' ? 'Work' : 'Standard',
    tabs: [initialTab],
    activeTabId: initialTab.id,
    bookmarks: [...EMPTY_BOOKMARKS],
    socials: createDefaultSocials(profile),
    socialNotes: createInitialSocialNotes(profile),
    shield: createDefaultShield(),
    eco: createDefaultEco(),
    theme: createDefaultTheme(profile),
    recentUrls: [],
  };
}
