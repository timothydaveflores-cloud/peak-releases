import React, { useEffect, useState } from 'react';
import { Play, Search, ExternalLink } from 'lucide-react';
import { TOUR_STEPS } from '../TourOverlay';

interface GuidePageProps {
  simpleMode: boolean;
  onToggleSimpleMode: () => void;
  onStartTour: () => void;
  onNavigate: (url: string) => void;
}

const GUIDE_TOPICS: {
  id: string;
  title: string;
  summary: string;
  steps: string[];
  linkUrl: string;
  linkLabel: string;
}[] = [
  {
    id: 'multi-window',
    title: 'Multi-Window & Multi-Monitor Profiles',
    summary: 'Run Standard, Work, and Private sessions side-by-side in separate browser windows—ideal for 2 or 3 monitors (e.g. Work center, personal streaming on the side).',
    steps: [
      'Open the Menu (•••) and click "Open Work in new window", "Open Standard in new window", or "New Private window".',
      'Right-click any open tab and choose "Move tab to new window" to pop that single page into its own window without closing your main session.',
      'Press Ctrl+N for a new window in your current profile, or Ctrl+Shift+N for a new Private window. Changes to bookmarks, themes, and Shield rules stay synced across windows automatically (Peak Desktop .exe).',
    ],
    linkUrl: 'peak://newtab',
    linkLabel: 'Return to New Tab',
  },
  {
    id: 'eco',
    title: 'Tabs, Sleep & Never-Sleep Override',
    summary: 'Inactive tabs sleep and unload by default to save RAM—or mark specific tabs as Never Sleep to keep music, streams, calls, and dashboards live in the background.',
    steps: [
      'Open Tabs & Sleep (leaf icon, Menu, or peak://eco) to view real OS RAM usage from Electron (Total, Browser UI, GPU, and Web Tabs).',
      'Choose Eco Hold (1 min), Balanced (5 min), Performance (30 min), or a custom idle timer.',
      'Per-tab override: Right-click any web tab and choose "Keep tab awake (never sleep)" (Sun icon) or "Allow tab to sleep (default)" (Moon icon).',
      'Bulk controls: In Tabs & Sleep, select multiple web tabs with checkboxes to Sleep selected, Wake selected, Keep awake, or Allow sleep—or use Wake All, Keep all live, and Auto-sleep all.',
      'Add trusted domains to Never-Sleep Sites or pin key tabs so Eco Hold never puts them to sleep.',
    ],
    linkUrl: 'peak://eco',
    linkLabel: 'Open Tabs & Sleep',
  },
  {
    id: 'tabs',
    title: 'Right-Click Tabs, Duplicate, Split View & Reopen',
    summary: 'Full Chrome-style tab controls with horizontal top tabs or vertical sidebar tabs, plus real side-by-side Split View.',
    steps: [
      'Right-click any tab to Duplicate it, Move it to a new window, Split view with any other open tab (or Unsplit view when split is active), Pin it, Sleep/Wake or toggle Keep awake, pick a color group, Reopen closed tab, or Close.',
      'Click "Top tabs" / "Side tabs" in the toolbar to switch layouts anytime.',
      'Press Ctrl+F to find text on a page, Ctrl+/−/0 to zoom, and use the bottom Downloads bar to track, open, or reveal saved files.',
    ],
    linkUrl: 'peak://themes',
    linkLabel: 'Customize Tab Layout',
  },
  {
    id: 'shield',
    title: 'Shield, Permissions & Smart Cache Cleaner',
    summary: 'Real network ad blocking, YouTube ad skipper, Cloudflare DoH, camera/mic prompts, and a cache cleaner that keeps you signed in.',
    steps: [
      'Peak blocks known ad/tracker networks, hides YouTube feed ads, auto-skips video ads with an 8s safety fallback, and lets you add custom allow/block rules.',
      'Camera, microphone, screen share, location, and notifications are blocked by default until you approve them inside Peak\'s prompt.',
      'Cache & Cookies Cleaner balance: use "Clear Cache Only (Keeps Logins)" to free disk space without signing out, "Clear Cookies for One Site Only" for one glitchy site, or "Wipe Logins" for a full reset.',
    ],
    linkUrl: 'peak://shield',
    linkLabel: 'Open Shield & Cleaner',
  },
  {
    id: 'vault',
    title: 'Encrypted Password Vault (AES-GCM 256-bit)',
    summary: 'Save logins, emails, notes, and recovery keys encrypted locally on your device—with a password generator and downloadable Recovery Key.',
    steps: [
      'Create a Vault passphrase and save your downloaded peak-recovery-key.txt file somewhere safe (USB drive, cloud notes, or phone).',
      'Auto-Save: while your Vault is unlocked (never in Private mode), Peak prompts to save or update submitted email/password forms.',
      'Autofill: click the Key icon in the address bar (or right-click any input → Fill from Peak Vault) to inject saved credentials safely on matching domains.',
      'Forgot your passphrase? Click Forgot passphrase on the unlock screen to restore access with your Recovery Key and set a new passphrase.',
    ],
    linkUrl: 'peak://vault',
    linkLabel: 'Open Encrypted Vault',
  },
  {
    id: 'themes',
    title: 'Simple Mode, Wallpapers & Bookmarks',
    summary: 'Keep the toolbar calm with Simple Mode, apply wallpapers across every Peak page with readable frosted sheets, and auto-sort bookmarks.',
    steps: [
      'Turn on Simple Mode from the Menu (•••) to hide extra toolbar icons while keeping every feature one click away.',
      'Choose a theme palette, Light/Dark/System mode, and wallpaper in Themes & Layout—all Peak internal pages keep crisp readable text even on Obsidian Night.',
      'Try the 4 Signature Full Themes in Themes & Layout (Cream & Olive, Honey/Cerulean/Mist, Cyberpunk, and Maroon & Beige) to transform the whole browser in one click.',
      'Import & Trim Bookmarks: open Bookmarks → Import to pull straight from Microsoft Edge, Google Chrome, or Brave (desktop) or upload bookmarks.html — filter by folder, skip duplicates, and uncheck anything you don\'t want before importing.',
      'Create custom folders, edit saved links or javascript: bookmarklets, right-click folders/rows for context menus, and use Auto-Sort Bookmarks to organize saved links and remove duplicates, and export/import full backups from Support & Legal.',
      'Set Peak as your default browser on Windows: open Support & Legal (peak://about) and click Open Default Apps to pick Peak Browser for web links and HTML files.',
    ],
    linkUrl: 'peak://themes',
    linkLabel: 'Open Themes & Layout',
  },
  {
    id: 'home-tools-passport',
    title: 'Peak Home Tools, Site Passport & Screenshots',
    summary: 'Everyday built-in tools on Peak Home plus per-site controls, zoom, and one-click screenshots.',
    steps: [
      'Home Page Preference: Peak Home (peak://newtab) is the default Home page. Click Menu (•••) → Settings to pick a custom URL or toggle whether new tabs use it too.',
      'Home Tools: convert °C/°F, lb/kg, oz/g, fl oz/mL, cups/mL, gal/L, in/cm, ft/cm, ft/m, mi/km, mph/km/h, tbsp/tsp/mL, and sq ft/m², or compare global cities with the clickable 24-hour World Time grid.',
      'Site Passport: click the lock icon on the left side of the address bar to toggle Camera/Mic/Location/Notifications/Screen Share, adjust zoom, access Vault logins, or click Forget This Site.',
      'Screenshots: right-click any web page or open Menu (•••) to Save a screenshot as PNG.',
      'Reading & Navigation: click the book icon (or press Alt+R) for Reader Mode, hold Ctrl + scroll mouse wheel to zoom (saved per site), and press Ctrl+Shift+A to search open tabs.',
    ],
    linkUrl: 'peak://newtab',
    linkLabel: 'Open Peak Home',
  },
];

export function GuidePage({
  simpleMode,
  onToggleSimpleMode,
  onStartTour,
  onNavigate,
}: GuidePageProps) {
  const [query, setQuery] = useState('');
  const [appVersion, setAppVersion] = useState<string>(
    typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '4.0.0'
  );

  useEffect(() => {
    let active = true;
    void window.peakDesktop?.getUpdateStatus?.().then((s) => {
      if (active && s?.currentVersion) setAppVersion(s.currentVersion);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const isMac =
    typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || navigator.userAgent);
  const modKey = isMac ? '⌘' : 'Ctrl';

  const filtered = GUIDE_TOPICS.filter((t) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      t.summary.toLowerCase().includes(q) ||
      t.steps.some((s) => s.toLowerCase().includes(q))
    );
  });

  return (
    <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll bg-[var(--vesper-canvas)]">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--vesper-border)] pb-5">
          <div>
            <p className="text-xs font-medium text-[var(--vesper-accent)] mb-1">
              Peak by FloresOps · v{appVersion}
            </p>
            <h1 className="font-display font-semibold text-2xl tracking-tight">
              User Guide & Interactive Tour
            </h1>
            <p className="text-sm text-[var(--vesper-text-muted)] mt-1">
              Complete guide to Peak v{appVersion}—Signature Full Themes, Edge/Chrome Bookmark Import &amp; Trimmer, pinned bookmark folders, tab audio &amp; mute controls, fuller context menu, multi-window profiles, bulk &amp; per-tab sleep controls, Unsplit view, Windows Default Browser setup, and encrypted Vault.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleSimpleMode}
              className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] whitespace-nowrap cursor-pointer"
            >
              {simpleMode ? 'Show Full Toolbar' : 'Turn On Simple Mode'}
            </button>
            <button
              type="button"
              onClick={onStartTour}
              className="px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Start Tour
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="w-3.5 h-3.5 text-[var(--vesper-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guide (e.g. window, monitor, sleep, cache, vault)..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
          />
        </div>

        {/* Guide Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((topic) => (
            <article
              key={topic.id}
              className="p-5 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <h2 className="font-display font-semibold text-sm text-[var(--vesper-text)]">
                  {topic.title}
                </h2>
                <p className="text-xs text-[var(--vesper-text-muted)] leading-relaxed">
                  {topic.summary}
                </p>
                <ol className="space-y-1.5 pt-1 text-xs text-[var(--vesper-text-muted)] list-decimal list-inside">
                  {topic.steps.map((s) => (
                    <li key={s} className="leading-relaxed">
                      {s}
                    </li>
                  ))}
                </ol>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(topic.linkUrl)}
                className="self-start text-xs font-medium text-[var(--vesper-accent)] hover:underline flex items-center gap-1 cursor-pointer"
              >
                {topic.linkLabel}
                <ExternalLink className="w-3 h-3" />
              </button>
            </article>
          ))}
        </div>

        {/* Keyboard Shortcuts (OS-aware) */}
        <section className="space-y-3">
          <h2 className="font-display font-semibold text-sm">
            Keyboard Shortcuts ({isMac ? 'macOS' : 'Windows / Linux'})
          </h2>
          <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] divide-y divide-[var(--vesper-border)]">
            {[
              { keys: `${modKey} + N`, action: 'Open a new browser window (same profile)' },
              { keys: `${modKey} + Shift + N`, action: 'Open a new Private browser window' },
              { keys: `${modKey} + T`, action: 'Open a new tab' },
              { keys: `${modKey} + Shift + T`, action: 'Reopen last closed tab' },
              { keys: `${modKey} + W`, action: 'Close current tab' },
              { keys: `${modKey} + L`, action: 'Focus and select address bar' },
              { keys: `${modKey} + F`, action: 'Find in page' },
              { keys: `${modKey} + Scroll / + / − / 0`, action: 'Zoom in, zoom out, or reset zoom to 100% (saved per site)' },
              { keys: `${modKey} + Shift + A`, action: 'Quick Tab Search' },
              { keys: 'Alt + R', action: 'Open distraction-free Reader Mode' },
              { keys: `${modKey} + Shift + P`, action: 'Toggle Private mode in current window' },
              { keys: `${modKey} + Shift + S`, action: 'Toggle Web Panels' },
              { keys: `${modKey} + Shift + B`, action: 'Toggle bookmarks bar' },
            ].map((s) => (
              <div
                key={s.keys}
                className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs"
              >
                <span>{s.action}</span>
                <kbd className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--vesper-chrome)] border border-[var(--vesper-border)] text-[var(--vesper-text-muted)] whitespace-nowrap shrink-0">
                  {s.keys}
                </kbd>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
