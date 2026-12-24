// PEAK_BLOCK_HOVERCARD_NAV
function isBlockedGoogleHovercardUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ""));
    return u.hostname === "contacts.google.com" && u.pathname.includes("/widget/hovercard");
  } catch {
    return false;
  }
}
const { app, BrowserWindow, clipboard, desktopCapturer, dialog, ipcMain, Menu, session, shell, net, nativeTheme, webContents, Notification, components } = require('electron');
const http = require('http');
const fs = require('fs');
const crypto = require('crypto');
const { readLogins } = require('./sqlite-lite.cjs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

// Performance: GPU raster + zero-copy make scrolling/animation smoother
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
if (process.platform === 'win32') {
  try { app.setAppUserModelId('com.floresops.peak'); } catch {}
}
app.commandLine.appendSwitch('disable-features', 'WebAuthentication,WebAuthenticationUseNativeWinApi,WebAuthenticationUI,WebAuthenticationConditionalUI');

function gpuSettingsPath() {
  return path.join(app.getPath('userData'), 'peak-gpu-settings.json');
}
function loadGpuSettings() {
  try {
    const s = JSON.parse(fs.readFileSync(gpuSettingsPath(), 'utf8'));
    return { highPerformanceGpu: Boolean(s && s.highPerformanceGpu) };
  } catch {
    return { highPerformanceGpu: false };
  }
}
const initialGpuSettings = loadGpuSettings();
let currentHighPerformanceGpu = initialGpuSettings.highPerformanceGpu;
if (initialGpuSettings.highPerformanceGpu) {
  app.commandLine.appendSwitch('force_high_performance_gpu');
}

function downloadSettingsPath() {
  return path.join(app.getPath('userData'), 'peak-download-settings.json');
}
function isExistingDir(dir) {
  try {
    return typeof dir === 'string' && dir.length > 0 && fs.existsSync(dir) && fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}
function loadDownloadSettings() {
  try {
    const s = JSON.parse(fs.readFileSync(downloadSettingsPath(), 'utf8'));
    return {
      defaultDir: typeof s?.defaultDir === 'string' && isExistingDir(s.defaultDir) ? s.defaultDir : '',
      askEveryTime: Boolean(s && s.askEveryTime),
    };
  } catch {
    return { defaultDir: '', askEveryTime: false };
  }
}
function saveDownloadSettings(next) {
  const clean = {
    defaultDir: typeof next.defaultDir === 'string' && isExistingDir(next.defaultDir) ? next.defaultDir : '',
    askEveryTime: Boolean(next.askEveryTime),
  };
  try {
    fs.writeFileSync(downloadSettingsPath(), JSON.stringify(clean), 'utf8');
  } catch {
    // ignore write error
  }
  return clean;
}
function publicDownloadSettings(cfg) {
  const effectiveDir = isExistingDir(cfg.defaultDir) ? cfg.defaultDir : app.getPath('downloads');
  return {
    defaultDir: cfg.defaultDir,
    effectiveDir,
    askEveryTime: Boolean(cfg.askEveryTime),
  };
}
function uniqueDownloadPath(dir, filename) {
  const safeBase = path.basename(filename || 'download').replace(/[<>:"/\|?*]/g, '_').trim() || 'download';
  const ext = path.extname(safeBase);
  const stem = ext ? safeBase.slice(0, -ext.length) : safeBase;
  let candidate = path.join(dir, safeBase);
  let i = 1;
  while (fs.existsSync(candidate) && i < 1000) {
    candidate = path.join(dir, `${stem} (${i})${ext}`);
    i += 1;
  }
  return candidate;
}
let downloadSettings = { defaultDir: '', askEveryTime: false };
try {
  downloadSettings = loadDownloadSettings();
} catch {
  // default fallback
}

const HOST = '127.0.0.1';
const DEFAULT_PORT = 47832;
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

// Balanced network-level ad & tracker blocklist (skips site CDNs & login scripts so YouTube/Facebook load cleanly)
const AD_TRACKER_PATTERNS = [
  '*://*.doubleclick.net/*',
  '*://*.googlesyndication.com/*',
  '*://*.googleadservices.com/*',
  '*://*.adservice.google.com/*',
  '*://*.scorecardresearch.com/*',
  '*://*.taboola.com/*',
  '*://*.outbrain.com/*',
  '*://*.adnxs.com/*',
  '*://*.criteo.com/*',
  '*://*.criteo.net/*',
  '*://*.pubmatic.com/*',
  '*://*.rubiconproject.com/*',
  '*://*.openx.net/*',
  '*://*.casalemedia.com/*',
  '*://*.moatads.com/*',
  '*://*.hotjar.com/*',
  '*://*.ads-twitter.com/*',
  '*://*.analytics.tiktok.com/*',
  '*://*.bat.bing.com/*',
  '*://*.quantserve.com/*',
  '*://*.zedo.com/*',
  '*://*.popads.net/*',
  '*://*.propellerads.com/*',
  '*://*.exoclick.com/*',
  '*://*.youtube.com/api/stats/ads*',
  '*://*.youtube.com/pagead/*',
  '*://*.youtube.com/ptracking*',
  '*://*.youtube.com/get_midroll_*',
];


// ---------- Peak Shield v2: big blocklist engine ----------
// Extra ad / popup networks always blocked (even with no internet for list download)
const EXTRA_AD_HOSTS = [
  'adsafeprotected.com','amazon-adsystem.com','2mdn.net','adform.net','advertising.com','adsrvr.org',
  'bidswitch.net','smartadserver.com','sharethrough.com','teads.tv','yieldmo.com','media.net',
  'revcontent.com','mgid.com','adskeeper.com','googletagservices.com','google-analytics.com',
  'clarity.ms','mouseflow.com','fullstory.com','crazyegg.com','adcolony.com','applovin.com',
  'inmobi.com','smaato.net','mopub.com','popcash.net','adsterra.com','hilltopads.net','juicyads.com',
  'trafficjunky.net','clickadu.com','onclickads.net','richads.com','monetag.com','a-ads.com',
  'bidvertiser.com','revenuehits.com','adcash.com','yllix.com','adnxs.com','lijit.com','33across.com',
  'indexww.com','triplelift.com','gumgum.com','sovrn.com','conversantmedia.com','serving-sys.com',
  'everesttech.net','demdex.net','krxd.net','bluekai.com','agkn.com','admaster.cc','tsyndicate.com',
  'ad-maven.com','admaven.com','propellerclick.com','pushwhy.com','notix.io','pushnami.com',
];
// Networks whose pages must never open, even as a new tab / popup
const POPUP_AD_HOSTS = [
  'propellerads.com','propellerclick.com','popads.net','popcash.net','exoclick.com','adsterra.com',
  'hilltopads.net','clickadu.com','juicyads.com','trafficjunky.net','onclickads.net','richads.com',
  'monetag.com','adcash.com','yllix.com','ad-maven.com','admaven.com','tsyndicate.com','bidvertiser.com',
];
const REMOTE_BLOCKLISTS = [
  'https://pgl.yoyo.org/adservers/serverlist.php?hostformat=nohtml&showintro=0&mimetype=plaintext',
  'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/domains/light.txt',
];
const BLOCKLIST_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
let blockHostSet = new Set(EXTRA_AD_HOSTS);
const popupHostSet = new Set(POPUP_AD_HOSTS);
const hostVerdictCache = new Map();

function parseHostList(text) {
  const out = [];
  for (const rawLine of String(text).split(/\r?\n/)) {
    let line = rawLine.replace(/#.*$/, '').trim().toLowerCase();
    if (!line) continue;
    const parts = line.split(/\s+/);
    line = parts.length > 1 ? parts[1] : parts[0];
    if (line === 'localhost' || !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(line)) continue;
    out.push(line);
    if (out.length >= 300000) break;
  }
  return out;
}

function rebuildBlockSet(extraHosts) {
  const next = new Set(EXTRA_AD_HOSTS);
  for (const h of extraHosts) next.add(h);
  blockHostSet = next;
  hostVerdictCache.clear();
}

function hostInSet(set, hostname) {
  if (!hostname) return false;
  let h = hostname;
  while (h) {
    if (set.has(h)) return true;
    const dot = h.indexOf('.');
    if (dot === -1) return false;
    h = h.slice(dot + 1);
  }
  return false;
}

function isBlockedHost(hostname) {
  if (!hostname) return false;
  const cached = hostVerdictCache.get(hostname);
  if (cached !== undefined) return cached;
  const verdict = hostInSet(blockHostSet, hostname);
  if (hostVerdictCache.size > 8000) hostVerdictCache.clear();
  hostVerdictCache.set(hostname, verdict);
  return verdict;
}

function blocklistCachePath() {
  return path.join(app.getPath('userData'), 'peak-adblock-hosts.txt');
}

function loadBlocklistFromCache() {
  try {
    const file = blocklistCachePath();
    if (fs.existsSync(file)) {
      rebuildBlockSet(parseHostList(fs.readFileSync(file, 'utf8')));
    }
  } catch {
    // ignore corrupt cache
  }
}

async function refreshBlocklistIfStale() {
  try {
    const file = blocklistCachePath();
    if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < BLOCKLIST_MAX_AGE_MS) return;
    const all = new Set();
    for (const url of REMOTE_BLOCKLISTS) {
      try {
        const res = await net.fetch(url);
        if (!res.ok) continue;
        for (const h of parseHostList(await res.text())) all.add(h);
      } catch {
        // one list failing is fine
      }
    }
    if (all.size > 1000) {
      fs.writeFileSync(file, Array.from(all).join('\n'), 'utf8');
      rebuildBlockSet(all);
    }
  } catch {
    // offline: keep using cache / built-ins
  }
}

// Generic cosmetic filter for all sites (hides leftover ad boxes)
const GENERIC_AD_CSS = `
  ins.adsbygoogle, .adsbygoogle, [id^="google_ads_iframe"], [id^="div-gpt-ad"],
  iframe[src*="doubleclick.net"], iframe[src*="googlesyndication.com"], iframe[src*="adnxs.com"],
  iframe[src*="amazon-adsystem.com"], div[data-google-query-id], [id^="taboola-"], .trc_rbox_container,
  .OUTBRAIN, [data-widget-id^="AR_"], #ad-slot, .ad-slot, .advert, .ad-banner {
    display: none !important;
  }
`;

// Popup-ad guard: per-webview user gesture tracking
const gestureState = new WeakMap(); // contents -> { lastGestureAt, tracking, lastOpenAt }
function getGestureState(contents) {
  let st = gestureState.get(contents);
  if (!st) {
    st = { lastGestureAt: 0, tracking: false, lastOpenAt: 0 };
    gestureState.set(contents, st);
  }
  return st;
}

const YOUTUBE_AD_CSS = `
  ytd-ad-slot-renderer,
  ytd-in-feed-ad-layout-renderer,
  ytd-promoted-sparkles-web-renderer,
  ytd-display-ad-renderer,
  ytd-banner-promo-renderer,
  ytd-action-companion-ad-renderer,
  ytd-companion-slot-renderer,
  ytd-promoted-video-renderer,
  ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"],
  ytd-ads-engagement-panel-content-renderer,
  #masthead-ad,
  #player-ads,
  .ytd-mealbar-promo-renderer,
  .ytp-ad-overlay-container,
  .video-ads.ytp-ad-module {
    display: none !important;
  }
`;

// Smooth YouTube ad auto-skipper with safety timeout (never gets stuck on a black screen)
const YOUTUBE_AD_SKIPPER_JS = `
(() => {
  if (window.__peakYtSkipperInstalled) return;
  window.__peakYtSkipperInstalled = true;
  let savedMuted = null;
  let pill = null;
  let adStartedAt = 0;
  let lastSeekedDuration = -1;
  let timedOutForThisAd = false;

  const ensurePill = (player) => {
    if (!player) return null;
    if (!pill || !pill.isConnected) {
      pill = document.createElement('div');
      pill.id = 'peak-skip-pill';
      pill.textContent = 'Peak Shield \u00b7 Skipping ad\u2026';
      pill.style.cssText = [
        'position:absolute',
        'top:14px',
        'left:50%',
        'transform:translateX(-50%)',
        'z-index:9999',
        'padding:5px 12px',
        'border-radius:999px',
        'background:rgba(15,23,42,0.84)',
        'color:#fff',
        'font:600 11px/1.2 system-ui,sans-serif',
        'backdrop-filter:blur(8px)',
        'border:1px solid rgba(255,255,255,0.16)',
        'pointer-events:none',
        'opacity:0',
        'transition:opacity 140ms ease',
      ].join(';');
      player.appendChild(pill);
    }
    return pill;
  };

  const restoreVideo = (player, video) => {
    const el = player && pill && pill.isConnected ? pill : null;
    if (el) el.style.opacity = '0';
    if (video) {
      video.style.opacity = '1';
      if (savedMuted !== null) {
        video.muted = savedMuted;
        savedMuted = null;
      }
      if (video.playbackRate > 4) video.playbackRate = 1;
    }
  };

  const tick = () => {
    try {
      const player = document.querySelector('#movie_player');
      const video = document.querySelector('video.html5-main-video');
      const adShowing = Boolean(
        player &&
          (player.classList.contains('ad-showing') ||
            player.classList.contains('ad-interrupting') ||
            document.querySelector(
              '.ytp-ad-player-overlay-layout, .ytp-ad-player-overlay, .ytp-ad-preview-container, .ytp-ad-text, .ytp-ad-persistent-progress-bar-container, .ytp-ad-badge, .ytp-ad-simple-ad-badge, .ytp-ad-duration-remaining, .ytp-ad-skip-button-container, .ytp-ad-image-overlay, .ytp-ad-module .video-ads'
            ))
      );

      // Only click the ad "Skip" button while an ad is really showing, and only inside the player.
      // (A broad selector used to hit YouTube's "Skip navigation" link and steal focus from the search box.)
      if (adShowing && player) {
        const skipBtn = player.querySelector(
          '.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, .ytp-ad-skip-button-slot button, .ytp-ad-skip-button-container button, .ytp-skip-ad button, button[id^="skip-button"]'
        );
        if (skipBtn && skipBtn.offsetParent !== null) {
          skipBtn.click();
        }
      }

      if (adShowing && video) {
        const now = Date.now();
        if (adStartedAt === 0) {
          adStartedAt = now;
          timedOutForThisAd = false;
          lastSeekedDuration = -1;
        }
        // Back-to-back ads: a new ad length restarts the 8s window
        if (lastSeekedDuration > 0 && Number.isFinite(video.duration) && Math.abs(video.duration - lastSeekedDuration) > 0.5) {
          adStartedAt = now;
          timedOutForThisAd = false;
          lastSeekedDuration = -1;
        }
        // Safety fallback: if YouTube holds the ad > 8s (buffering/server-side), show the player normally
        if (now - adStartedAt > 8000) {
          if (!timedOutForThisAd) {
            timedOutForThisAd = true;
            restoreVideo(player, video);
          }
          return;
        }

        if (savedMuted === null) savedMuted = video.muted;
        video.muted = true;
        const el = ensurePill(player);
        if (el) el.style.opacity = '1';
        video.style.opacity = '0.2';
        if (video.playbackRate < 16) video.playbackRate = 16;
        if (
          video.readyState >= 2 &&
          Number.isFinite(video.duration) &&
          video.duration > 0.5 &&
          video.currentTime < video.duration - 0.25
        ) {
          lastSeekedDuration = video.duration;
          video.currentTime = video.duration - 0.1;
        }
      } else {
        adStartedAt = 0;
        lastSeekedDuration = -1;
        timedOutForThisAd = false;
        restoreVideo(player, video);
      }
    } catch {
      // ignore transient DOM changes
    }
  };

  let observedNode = null;
  const observer = new MutationObserver(tick);
  const attachObserver = () => {
    const player = document.querySelector('#movie_player');
    if (!player) return false;
    if (player === observedNode) return true;
    try { observer.disconnect(); } catch {}
    observedNode = player;
    observer.observe(player, {
      attributes: true,
      attributeFilter: ['class'],
      childList: true,
      subtree: false,
    });
    return true;
  };

  attachObserver();
  setInterval(() => {
    attachObserver();
    tick();
  }, 250);
})();
`;

const PARTITIONS = ['persist:standard', 'persist:work', 'incognito'];
const ALLOWED_BENIGN_PERMISSIONS = new Set([
  'fullscreen',
  'clipboard-sanitized-write',
  'pointerLock',
  'protected-media-identifier',
  'mediaKeySystem',
]);
const AUTO_DENY_PERMISSIONS = new Set([
  'midiSysex',
  'midi',
  'usb',
  'hid',
  'serial',
  'openExternal',
]);
const GRANULAR_PERMISSION_KEYS = new Set([
  'camera',
  'microphone',
  'geolocation',
  'notifications',
  'display-capture',
]);

let shieldConfig = {
  enabled: true,
  youtubeSkipEnabled: true,
  dohEnabled: false,
  customRules: [], // { domain: string, type: 'block' | 'allow', enabled: boolean }
};
const blockedCounts = new Map();
// partition -> Map<`${origin}::${permKey}`, 'allow' | 'block'>
const sitePermissions = new Map(PARTITIONS.map((p) => [p, new Map()]));
// requestId -> { callback, timer, webContentsId, windowId, partition, origin, permType }
const pendingPermissions = new Map();
let permSeq = 0;

// downloadId -> { item, savePath }
const downloadRegistry = new Map();
let downloadSeq = 0;

let localServer = null;
let baseAppUrl = '';
const windows = new Set();
let lastFocusedWindow = null;
let windowOffsetStep = 0;
let lastEmitAt = 0;
let emitTimer = null;

function getOwnerWindow(contents) {
  try {
    if (contents && !contents.isDestroyed()) {
      const host = contents.hostWebContents || contents;
      const win = BrowserWindow.fromWebContents(host);
      if (win && !win.isDestroyed()) return win;
    }
  } catch {
    // ignore destroyed contents
  }
  if (lastFocusedWindow && !lastFocusedWindow.isDestroyed()) {
    return lastFocusedWindow;
  }
  for (const win of windows) {
    if (!win.isDestroyed()) return win;
  }
  return null;
}

function broadcastToWindows(channel, payload) {
  for (const win of windows) {
    if (!win.isDestroyed()) {
      win.webContents.send(channel, payload);
    }
  }
}

function isAllowedWindowUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (/^peak:\/\/[a-z0-9-]+$/i.test(trimmed)) return true;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      new URL(trimmed);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function getCleanChromeUserAgent(rawUa) {
  if (!rawUa || typeof rawUa !== 'string') return '';
  return rawUa
    .replace(/\s*Electron\/[^\s]+/gi, '')
    .replace(/\s*(peak-browser|peak|vesper)\/[^\s]+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const AUTH_POPUP_HOSTS = [
  'accounts.google.com',
  'myaccount.google.com',
  'aistudio.google.com',
  'console.cloud.google.com',
  'oauth2.googleapis.com',
  'login.microsoftonline.com',
  'login.live.com',
  'appleid.apple.com',
  'facebook.com',
  'github.com',
  'slack.com',
  'auth0.com',
  'notion.so',
  'notion.com',
  'notion.site',
];

function isAuthPopupRequest(rawUrl, disposition) {
  if (!rawUrl || rawUrl === 'about:blank') {
    return disposition !== 'save-to-disk' && disposition !== 'other';
  }
  if (!/^https?:\/\//i.test(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const pathLower = parsed.pathname.toLowerCase();
    const matchesHost = AUTH_POPUP_HOSTS.some(
      (h) => host === h || host.endsWith('.' + h)
    );
    const looksLikeAuthPath =
      /\/(oauth|oauth2|auth|signin|sign-in|login|log-in|sso|consent|challenge|dialog\/oauth)\b/i.test(
        pathLower
      );
    if (disposition === 'new-window' && (matchesHost || looksLikeAuthPath)) {
      return true;
    }
    return matchesHost && looksLikeAuthPath;
  } catch {
    return false;
  }
}

function extractLaunchUrlFromArgv(argv) {
  if (!Array.isArray(argv)) return null;
  for (const raw of argv.slice(1)) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('--')) continue;
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        new URL(trimmed);
        return trimmed;
      } catch {
        continue;
      }
    }
  }
  return null;
}

function buildWindowUrl({ profile, initialUrl, isPrivate, detached } = {}) {
  if (!baseAppUrl) return '';
  const url = new URL(baseAppUrl);
  const params = new URLSearchParams();
  if (profile === 'standard' || profile === 'work') {
    params.set('profile', profile);
  }
  if (isPrivate) {
    params.set('private', '1');
  }
  if (detached) {
    params.set('detached', '1');
  }
  if (initialUrl && isAllowedWindowUrl(initialUrl)) {
    params.set('url', initialUrl);
  }
  const qs = params.toString();
  url.search = qs ? `?${qs}` : '';
  return url.toString();
}

function getOrigin(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin.toLowerCase();
  } catch {
    return '';
  }
}

function resolveRequestPermissionType(permission, details) {
  if (permission === 'speechRecognition' || permission === 'audioCapture') {
    return 'microphone';
  }
  if (permission === 'media') {
    const types = Array.isArray(details && details.mediaTypes) ? details.mediaTypes : [];
    const hasVideo = types.includes('video');
    const hasAudio = types.includes('audio');
    if (hasVideo && hasAudio) return 'camera-microphone';
    if (hasVideo) return 'camera';
    if (hasAudio) return 'microphone';
    return 'camera-microphone';
  }
  if (
    permission === 'geolocation' ||
    permission === 'notifications' ||
    permission === 'display-capture'
  ) {
    return permission;
  }
  return null;
}

function resolveCheckPermissionKeys(permission, details) {
  if (permission === 'speechRecognition' || permission === 'audioCapture') {
    return ['microphone'];
  }
  if (permission === 'media') {
    const mediaType = details && details.mediaType;
    if (mediaType === 'video') return ['camera'];
    if (mediaType === 'audio') return ['microphone'];
    return ['camera', 'microphone'];
  }
  if (
    permission === 'geolocation' ||
    permission === 'notifications' ||
    permission === 'display-capture'
  ) {
    return [permission];
  }
  return null;
}

function expandPermissionKeys(permType) {
  return permType === 'camera-microphone' ? ['camera', 'microphone'] : [permType];
}

function evaluatePermissionRules(partitionName, origin, keys) {
  const store = sitePermissions.get(partitionName);
  if (!store || !origin || !keys || keys.length === 0) return 'ask';
  let allAllow = true;
  for (const key of keys) {
    const decision = store.get(`${origin}::${key}`);
    if (decision === 'block') return 'block';
    if (decision !== 'allow') allAllow = false;
  }
  return allAllow ? 'allow' : 'ask';
}

function settlePendingPermission(requestId, allowed) {
  const entry = pendingPermissions.get(requestId);
  if (!entry) return false;
  pendingPermissions.delete(requestId);
  clearTimeout(entry.timer);
  try {
    entry.callback(Boolean(allowed));
  } catch {
    // ignore closed webContents
  }
  return true;
}

function clearPendingForWebContents(webContentsId) {
  for (const [id, entry] of pendingPermissions.entries()) {
    if (entry.webContentsId === webContentsId) {
      settlePendingPermission(id, false);
    }
  }
}

function clearPendingForWindow(windowId) {
  for (const [id, entry] of pendingPermissions.entries()) {
    if (entry.windowId === windowId) {
      settlePendingPermission(id, false);
    }
  }
}

function getHostname(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function hostMatchesDomain(hostname, domain) {
  if (!hostname || !domain) return false;
  return hostname === domain || hostname.endsWith('.' + domain);
}

const AD_HOST_SUFFIXES = AD_TRACKER_PATTERNS.map((p) => {
  const m = p.match(/^\*:\/\/\*\.([^/*]+)(\/.*)?$/);
  return m ? { host: m[1].toLowerCase(), pathPrefix: m[2] && m[2] !== '/*' ? m[2].replace(/\*$/, '') : '' } : null;
}).filter(Boolean);

function matchesBuiltInBlocklist(rawUrl, hostname) {
  if (!hostname) return false;
  for (const entry of AD_HOST_SUFFIXES) {
    if (hostMatchesDomain(hostname, entry.host)) {
      if (!entry.pathPrefix) return true;
      try {
        const pathname = new URL(rawUrl).pathname;
        if (pathname.startsWith(entry.pathPrefix)) return true;
      } catch {
        // ignore
      }
    }
  }
  return false;
}

function sanitizeCustomRules(rawRules) {
  if (!Array.isArray(rawRules)) return [];
  return rawRules
    .filter(
      (r) =>
        r &&
        typeof r.domain === 'string' &&
        (r.type === 'block' || r.type === 'allow') &&
        r.enabled === true
    )
    .map((r) => ({
      domain: r.domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
      type: r.type,
    }))
    .filter((r) => r.domain.length > 0 && !/\s/.test(r.domain))
    .slice(0, 200);
}

function applyDohConfig(enabled) {
  try {
    if (typeof app.configureHostResolver !== 'function') return;
    if (enabled) {
      app.configureHostResolver({
        secureDnsMode: 'secure',
        secureDnsServers: ['https://cloudflare-dns.com/dns-query'],
      });
    } else {
      app.configureHostResolver({
        secureDnsMode: 'off',
      });
    }
  } catch {
    // ignore on unsupported Electron builds
  }
}

function emitBlockedCount(partitionName) {
  const send = () => {
    lastEmitAt = Date.now();
    emitTimer = null;
    broadcastToWindows('peak:blocked-count-updated', {
      partition: partitionName,
      count: blockedCounts.get(partitionName) || 0,
    });
  };
  const elapsed = Date.now() - lastEmitAt;
  if (elapsed >= 350) {
    send();
  } else if (!emitTimer) {
    emitTimer = setTimeout(send, 350 - elapsed);
  }
}

const GOOGLE_LOGIN_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:153.0) Gecko/20100101 Firefox/153.0';
app.on('web-contents-created', (_e, wc) => {
  wc.on('did-start-navigation', (d) => {
    if (!d.isMainFrame || d.isSameDocument) return;
    const ua = d.url.startsWith('https://accounts.google.com/') ? GOOGLE_LOGIN_UA : wc.session.getUserAgent();
    if (wc.getUserAgent() !== ua) wc.setUserAgent(ua);
  });
});

function installShieldOnSession(targetSession, partitionName) {
  targetSession.webRequest.onBeforeSendHeaders({ urls: ['https://accounts.google.com/*'] }, (details, callback) => {
    const h = details.requestHeaders;
    for (const k of Object.keys(h)) if (/^(sec-ch-ua|user-agent$)/i.test(k)) delete h[k];
    h['User-Agent'] = GOOGLE_LOGIN_UA;
    callback({ requestHeaders: h });
  });
  try {
    const cleanUa = getCleanChromeUserAgent(targetSession.getUserAgent());
    if (cleanUa) targetSession.setUserAgent(cleanUa);
  } catch {
    // ignore if unsupported
  }

  targetSession.webRequest.onBeforeRequest(
    {
      urls: ['*://*/*'],
      types: ['mainFrame', 'script', 'image', 'subFrame', 'xhr', 'ping', 'media', 'object'],
    },
    (details, callback) => {
      if (!shieldConfig.enabled) {
        callback({ cancel: false });
        return;
      }
      // Top-level pages always open, except known popup-ad networks
      if (details.resourceType === 'mainFrame') {
        const topHost = getHostname(details.url);
        if (hostInSet(popupHostSet, topHost)) {
          blockedCounts.set(partitionName, (blockedCounts.get(partitionName) || 0) + 1);
          emitBlockedCount(partitionName);
          callback({ cancel: true });
          return;
        }
        callback({ cancel: false });
        return;
      }

      const reqHost = getHostname(details.url);
      const refHost = getHostname(details.referrer);

      // Custom allowlist takes precedence (checks both target host & referring site)
      for (const rule of shieldConfig.customRules) {
        if (
          rule.type === 'allow' &&
          (hostMatchesDomain(reqHost, rule.domain) || hostMatchesDomain(refHost, rule.domain))
        ) {
          callback({ cancel: false });
          return;
        }
      }

      // Custom block rules
      let shouldBlock = false;
      for (const rule of shieldConfig.customRules) {
        if (rule.type === 'block' && hostMatchesDomain(reqHost, rule.domain)) {
          shouldBlock = true;
          break;
        }
      }

      // Built-in balanced ad & tracker blocklist
      if (!shouldBlock && matchesBuiltInBlocklist(details.url, reqHost)) {
        shouldBlock = true;
      }

      // Big downloaded blocklist (skip when the page itself is on that host)
      if (
        !shouldBlock &&
        isBlockedHost(reqHost) &&
        !(refHost && (hostMatchesDomain(refHost, reqHost) || hostMatchesDomain(reqHost, refHost)))
      ) {
        shouldBlock = true;
      }

      if (shouldBlock) {
        blockedCounts.set(partitionName, (blockedCounts.get(partitionName) || 0) + 1);
        emitBlockedCount(partitionName);
        callback({ cancel: true });
        return;
      }

      callback({ cancel: false });
    }
  );

  // Explicit permission check handler (Electron auto-allows by default — deny unless saved!)
  targetSession.setPermissionCheckHandler(
    (webContents, permission, requestingOrigin, details) => {
      const isWebview = webContents && !webContents.isDestroyed() && webContents.getType() === 'webview';
      if (!isWebview) {
        return permission === 'clipboard-sanitized-write' || permission === 'fullscreen';
      }
      if (ALLOWED_BENIGN_PERMISSIONS.has(permission)) return true;
      if (AUTO_DENY_PERMISSIONS.has(permission)) return false;

      const keys = resolveCheckPermissionKeys(permission, details);
      if (!keys) return false;
      const origin = getOrigin(requestingOrigin || webContents.getURL());
      const rule = evaluatePermissionRules(partitionName, origin, keys);
      // IMPORTANT: return true for 'ask' so Chromium calls setPermissionRequestHandler and Peak can show the prompt.
      return rule !== 'block';
    }
  );

  // Explicit permission request handler (prompts user before Camera, Mic, Screen Share, Location, Notifications)
  targetSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    if (!webContents || webContents.isDestroyed()) {
      callback(false);
      return;
    }
    const isWebview = webContents.getType() === 'webview';
    if (!isWebview) {
      callback(permission === 'clipboard-sanitized-write' || permission === 'fullscreen');
      return;
    }
    if (ALLOWED_BENIGN_PERMISSIONS.has(permission)) {
      callback(true);
      return;
    }
    if (AUTO_DENY_PERMISSIONS.has(permission)) {
      callback(false);
      return;
    }

    const permType = resolveRequestPermissionType(permission, details);
    if (!permType) {
      callback(false);
      return;
    }

    const origin = getOrigin((details && details.requestingUrl) || webContents.getURL());
    if (!origin) {
      callback(false);
      return;
    }

    const keys = expandPermissionKeys(permType);
    const saved = evaluatePermissionRules(partitionName, origin, keys);
    if (saved === 'allow') {
      callback(true);
      return;
    }
    if (saved === 'block') {
      callback(false);
      return;
    }

    const targetWin = getOwnerWindow(webContents);
    if (!targetWin || targetWin.isDestroyed()) {
      callback(false);
      return;
    }

    const requestId = `perm-${Date.now()}-${++permSeq}`;
    const timer = setTimeout(() => {
      settlePendingPermission(requestId, false);
      if (!targetWin.isDestroyed()) {
        targetWin.webContents.send('peak:permission-expired', requestId);
      }
    }, 60000);

    pendingPermissions.set(requestId, {
      callback,
      timer,
      webContentsId: webContents.id,
      windowId: targetWin.id,
      partition: partitionName,
      origin,
      permType,
    });

    targetWin.webContents.send('peak:permission-request', {
      requestId,
      partition: partitionName,
      origin,
      permission: permType,
    });
  });

  if (typeof targetSession.setDisplayMediaRequestHandler === 'function') {
    targetSession.setDisplayMediaRequestHandler(async (request, callback) => {
      try {
        const wc = request.frame && request.frame.hostWebContents ? request.frame.hostWebContents : null;
        const origin = getOrigin((request && request.securityOrigin) || (wc && wc.getURL && wc.getURL()) || '');
        if (origin) {
          const saved = evaluatePermissionRules(partitionName, origin, ['display-capture']);
          if (saved === 'block') { callback({}); return; }
        }
        const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 480, height: 270 }, fetchWindowIcons: true });
        if (!sources || !sources.length) { callback({}); return; }
        const ownerWin = getOwnerWindow(wc);
        const items = sources.map((s, idx) => ({ idx, name: s.name, isScreen: String(s.id || '').startsWith('screen:'), thumb: s.thumbnail && !s.thumbnail.isEmpty() ? s.thumbnail.toDataURL() : '' }));
        const pick = await new Promise((resolve) => {
          let done = false;
          const finish = (v) => { if (!done) { done = true; resolve(v); } };
          const picker = new BrowserWindow({ width: 840, height: 560, parent: ownerWin && !ownerWin.isDestroyed() ? ownerWin : undefined, autoHideMenuBar: true, title: 'Share your screen - Peak', backgroundColor: '#0f172a', webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true } });
          const html = '<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;font-family:system-ui,sans-serif;background:#0f172a;color:#f8fafc;display:flex;flex-direction:column;height:100vh}header{padding:12px 16px;border-bottom:1px solid #1e293b;display:flex;justify-content:space-between;align-items:center}.grid{padding:14px;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;overflow:auto}.card{border:1px solid #334155;border-radius:10px;background:#1e293b;padding:8px;cursor:pointer;display:flex;flex-direction:column;gap:6px;text-align:left;color:inherit}.card:hover{border-color:#38bdf8}.thumb{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:6px;background:#020617}.name{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tag{font-size:10px;color:#94a3b8;text-transform:uppercase}button{background:#334155;color:#fff;border:0;border-radius:8px;padding:6px 12px;cursor:pointer}</style></head><body><header><strong>Choose a screen or window</strong><label><input type="checkbox" id="a"> Share system audio</label><button id="c">Cancel</button></header><div class="grid" id="g"></div><script>const items=' + JSON.stringify(items).replace(/</g, '\u003c') + ';const g=document.getElementById("g");items.forEach(it=>{const b=document.createElement("button");b.className="card";b.innerHTML=(it.thumb?`<img class="thumb" src="${it.thumb}">`:`<div class="thumb"></div>`)+`<div class="tag">${it.isScreen?"Screen":"Window"}</div><div class="name">${it.name.replace(/</g,"&lt;")}</div>`;b.onclick=()=>{console.log("PEAK_PICK:"+it.idx+":"+(document.getElementById("a").checked?1:0));window.close()};g.appendChild(b)});document.getElementById("c").onclick=()=>{console.log("PEAK_PICK:-1");window.close()};</script></body></html>';
          picker.webContents.on('console-message', (_e, _l, msg) => { if (typeof msg === 'string' && msg.startsWith('PEAK_PICK:')) { const parts = msg.slice(10).split(':'); const idx = Number(parts[0]); const audio = parts[1] === '1'; finish({ idx: Number.isFinite(idx) ? idx : -1, audio }); } });
          picker.on('closed', () => setTimeout(() => finish({ idx: -1, audio: false }), 500)); // let the pick message arrive first
          picker.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
        });
        if (pick.idx < 0 || pick.idx >= sources.length) { callback({}); return; }
        const streams = { video: sources[pick.idx] };
        // Only include the audio key when audio is wanted
        if (request.audioRequested && pick.audio) streams.audio = 'loopback';
        console.log('[screen-share] picked', pick.idx, sources[pick.idx].name);
        callback(streams);
      } catch (err) { console.error('[screen-share]', err); callback({}); }
    });
  }

  // Track real downloads so Peak can show a native Downloads bar in the owning window
  targetSession.on('will-download', (_event, item, webContents) => {
    const id = `dl-${Date.now()}-${++downloadSeq}`;
    const filename = item.getFilename() || 'download';
    const targetDir = isExistingDir(downloadSettings.defaultDir)
      ? downloadSettings.defaultDir
      : app.getPath('downloads');
    const safeFilename = path.basename(filename).replace(/[<>:"/\|?*]/g, '_').trim() || 'download';
    if (downloadSettings.askEveryTime && typeof item.setSaveDialogOptions === 'function') {
      item.setSaveDialogOptions({ defaultPath: path.join(targetDir, safeFilename) });
    } else if (isExistingDir(downloadSettings.defaultDir) && typeof item.setSavePath === 'function') {
      item.setSavePath(uniqueDownloadPath(downloadSettings.defaultDir, safeFilename));
    }
    const ownerWin = getOwnerWindow(webContents);
    const emit = (state) => {
      const savePath = item.getSavePath() || '';
      const existing = downloadRegistry.get(id);
      if (existing) {
        existing.savePath = savePath;
      }
      const win = ownerWin && !ownerWin.isDestroyed() ? ownerWin : getOwnerWindow(null);
      if (win && !win.isDestroyed()) {
        win.webContents.send('peak:download-updated', {
          id,
          filename,
          receivedBytes: item.getReceivedBytes(),
          totalBytes: item.getTotalBytes(),
          state,
          canShow: Boolean(savePath && state === 'completed'),
        });
      }
    };

    downloadRegistry.set(id, { item, savePath: item.getSavePath() || '' });
    if (downloadRegistry.size > 50) {
      const oldestKey = downloadRegistry.keys().next().value;
      if (oldestKey) downloadRegistry.delete(oldestKey);
    }

    emit('progressing');

    item.on('updated', (_e, state) => {
      emit(state === 'interrupted' ? 'interrupted' : 'progressing');
    });
    item.once('done', (_e, state) => {
      emit(
        state === 'completed'
          ? 'completed'
          : state === 'cancelled'
          ? 'cancelled'
          : 'interrupted'
      );
      const entry = downloadRegistry.get(id);
      if (entry) entry.item = null;
    });
  });
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const reqPath = (req.url || '/').split('?')[0];
        // Disable PWA service worker inside Electron so .exe updates always load fresh bundled UI
        if (reqPath === '/sw.js' || reqPath.startsWith('/workbox-')) {
          res.writeHead(200, {
            'Content-Type': 'text/javascript; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end('self.addEventListener("install",()=>self.skipWaiting());self.addEventListener("activate",e=>e.waitUntil(self.registration.unregister()));');
          return;
        }
        let decoded = decodeURIComponent(reqPath);
        if (decoded === '/') decoded = '/index.html';

        const candidate = path.resolve(DIST_DIR, `.${decoded}`);
        const insideDist =
          candidate === DIST_DIR || candidate.startsWith(DIST_DIR + path.sep);

        let filePath = insideDist ? candidate : path.join(DIST_DIR, 'index.html');
        if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          filePath = path.join(DIST_DIR, 'index.html');
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        const isAsset = reqPath.startsWith('/assets/');
        res.writeHead(200, {
          'Content-Type': contentType,
          'Cache-Control': isAsset
            ? 'public, max-age=31536000, immutable'
            : 'no-cache',
        });
        fs.createReadStream(filePath).pipe(res);
      } catch {
        res.writeHead(500);
        res.end('Internal server error');
      }
    });

    server.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        server.listen(0, HOST, () => {
          const addr = server.address();
          resolve({ server, port: addr.port });
        });
        return;
      }
      reject(err);
    });

    server.listen(DEFAULT_PORT, HOST, () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function windowStatePath() {
  return path.join(app.getPath('userData'), 'peak-window-state.json');
}
function loadWindowState() {
  try {
    const s = JSON.parse(fs.readFileSync(windowStatePath(), 'utf8'));
    if (s && Number(s.width) >= 780 && Number(s.height) >= 540) return s;
  } catch {
    // none saved yet
  }
  return null;
}
function saveWindowState(win) {
  try {
    const b = win.getNormalBounds();
    fs.writeFileSync(
      windowStatePath(),
      JSON.stringify({ ...b, maximized: win.isMaximized() }),
      'utf8'
    );
  } catch {
    // ignore
  }
}

function createMainWindow(startUrl, options = {}) {
  const savedState = !options.cascade && windows.size === 0 ? loadWindowState() : null;
  const icoPath = path.join(__dirname, '..', 'public', 'peak-icon.ico');
  const pngPath = path.join(__dirname, '..', 'public', 'pwa-512x512.png');
  const iconPath =
    process.platform === 'win32' && fs.existsSync(icoPath)
      ? icoPath
      : fs.existsSync(pngPath)
      ? pngPath
      : undefined;

  let x;
  let y;
  if (options.cascade && lastFocusedWindow && !lastFocusedWindow.isDestroyed()) {
    const [bx, by] = lastFocusedWindow.getPosition();
    windowOffsetStep = (windowOffsetStep + 1) % 6;
    x = bx + 32 + windowOffsetStep * 12;
    y = by + 26 + windowOffsetStep * 10;
  }

  const windowTitle = options.isPrivate
    ? 'Peak (Private) — Browser by FloresOps'
    : options.profile === 'work'
    ? 'Peak (Work) — Browser by FloresOps'
    : options.profile === 'standard'
    ? 'Peak (Standard) — Browser by FloresOps'
    : 'Peak — Browser by FloresOps';

  const win = new BrowserWindow({
    width: (savedState && savedState.width) || options.width || 1360,
    height: (savedState && savedState.height) || options.height || 860,
    x: x !== undefined ? x : savedState ? savedState.x : undefined,
    y: y !== undefined ? y : savedState ? savedState.y : undefined,
    minWidth: 780,
    minHeight: 540,
    title: windowTitle,
    backgroundColor: options.isPrivate || nativeTheme.shouldUseDarkColors ? '#0b0e14' : '#f8fafc',
    autoHideMenuBar: true,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: true,
    },
  });

  windows.add(win);
  lastFocusedWindow = win;
  if (savedState && savedState.maximized) win.maximize();
  win.on('close', () => saveWindowState(win));

  win.on('focus', () => {
    lastFocusedWindow = win;
  });

  // Harden every attached <webview> so external sites cannot access Node or preload
  win.webContents.on('will-attach-webview', (event, webPreferences, params) => {
    delete webPreferences.preload;
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    webPreferences.plugins = true;

    const url = params.src || '';
    if (url && !/^https?:\/\//i.test(url) && url !== 'about:blank') {
      event.preventDefault();
    }
  });

  // Open target=_blank links inside the app or OS browser for non-http schemes
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.on('closed', () => {
    windows.delete(win);
    clearPendingForWindow(win.id);
    if (lastFocusedWindow === win) {
      lastFocusedWindow = null;
      for (const remaining of windows) {
        if (!remaining.isDestroyed()) {
          lastFocusedWindow = remaining;
          break;
        }
      }
    }
  });

  win.loadURL(startUrl);
  return win;
}

// IPC handlers (strictly validated)
ipcMain.on('peak:sync-shield-config', (_event, raw) => {
  if (!raw || typeof raw !== 'object') return;
  const nextDoh = Boolean(raw.dohEnabled);
  const dohChanged = nextDoh !== shieldConfig.dohEnabled;
  shieldConfig = {
    enabled: Boolean(raw.enabled),
    youtubeSkipEnabled:
      typeof raw.youtubeSkipEnabled === 'boolean' ? raw.youtubeSkipEnabled : true,
    dohEnabled: nextDoh,
    customRules: sanitizeCustomRules(raw.customRules),
  };
  if (dohChanged) {
    applyDohConfig(nextDoh);
  }
});

ipcMain.handle('peak:get-blocked-count', (_event, partitionName) => {
  if (typeof partitionName !== 'string' || !PARTITIONS.includes(partitionName)) {
    return 0;
  }
  return blockedCounts.get(partitionName) || 0;
});

ipcMain.on('peak:sync-site-permissions', (_event, raw) => {
  if (!raw || typeof raw !== 'object') return;
  const partition = raw.partition;
  if (partition !== 'persist:standard' && partition !== 'persist:work') return;
  const store = sitePermissions.get(partition);
  if (!store) return;
  store.clear();
  if (!Array.isArray(raw.rules)) return;
  for (const rule of raw.rules.slice(0, 500)) {
    if (!rule || typeof rule !== 'object') continue;
    const origin = getOrigin(rule.origin);
    if (!origin) continue;
    if (!GRANULAR_PERMISSION_KEYS.has(rule.permission)) continue;
    if (rule.decision !== 'allow' && rule.decision !== 'block') continue;
    store.set(`${origin}::${rule.permission}`, rule.decision);
  }
});

ipcMain.on('peak:permission-response', (_event, raw) => {
  if (!raw || typeof raw !== 'object') return;
  const { requestId, decision } = raw;
  if (typeof requestId !== 'string') return;
  if (
    decision !== 'allow-once' &&
    decision !== 'allow-always' &&
    decision !== 'block-once' &&
    decision !== 'block-always'
  ) {
    return;
  }
  const entry = pendingPermissions.get(requestId);
  if (!entry) return;
  const allowed = decision === 'allow-once' || decision === 'allow-always';
  if (decision === 'allow-always' || decision === 'block-always') {
    const store = sitePermissions.get(entry.partition);
    if (store) {
      const value = allowed ? 'allow' : 'block';
      for (const key of expandPermissionKeys(entry.permType)) {
        store.set(`${entry.origin}::${key}`, value);
      }
    }
  }
  settlePendingPermission(requestId, allowed);
});

ipcMain.handle('peak:get-memory-metrics', () => {
  try {
    const metrics = typeof app.getAppMetrics === 'function' ? app.getAppMetrics() : [];
    let totalKB = 0;
    let browserKB = 0;
    let gpuKB = 0;
    let rendererKB = 0;
    const processes = metrics.map((m) => {
      const ws = (m && m.memory && Number(m.memory.workingSetSize)) || 0;
      totalKB += ws;
      if (m.type === 'Browser') browserKB += ws;
      else if (m.type === 'GPU') gpuKB += ws;
      else if (m.type === 'Tab') rendererKB += ws;
      return {
        pid: m.pid,
        type: m.type || 'Other',
        memoryMB: Math.round(ws / 1024),
      };
    });
    return {
      totalMB: Math.round(totalKB / 1024),
      browserMB: Math.round(browserKB / 1024),
      gpuMB: Math.round(gpuKB / 1024),
      rendererMB: Math.round(rendererKB / 1024),
      processCount: processes.length,
      processes: processes.sort((a, b) => b.memoryMB - a.memoryMB).slice(0, 12),
    };
  } catch {
    return null;
  }
});

ipcMain.handle('peak:get-cache-size', async (_event, partitionName) => {
  if (typeof partitionName !== 'string' || !PARTITIONS.includes(partitionName)) {
    return 0;
  }
  try {
    const target = session.fromPartition(partitionName);
    if (typeof target.getCacheSize === 'function') {
      return await target.getCacheSize();
    }
    return 0;
  } catch {
    return 0;
  }
});

ipcMain.handle('peak:clear-cache-only', async (_event, partitionName) => {
  if (typeof partitionName !== 'string' || !PARTITIONS.includes(partitionName)) {
    return false;
  }
  const target = session.fromPartition(partitionName);
  await target.clearCache();
  await target.clearStorageData({
    storages: ['serviceworkers', 'cachestorage', 'shadercache'],
  });
  return true;
});

ipcMain.handle('peak:clear-site-data', async (_event, raw) => {
  if (!raw || typeof raw !== 'object') return false;
  const { partition, origin } = raw;
  if (typeof partition !== 'string' || !PARTITIONS.includes(partition)) return false;
  const validOrigin = getOrigin(origin);
  if (!validOrigin) return false;
  const target = session.fromPartition(partition);
  await target.clearStorageData({
    origin: validOrigin,
    storages: ['cookies', 'localstorage', 'indexdb', 'serviceworkers', 'cachestorage'],
  });
  return true;
});

ipcMain.handle('peak:clear-all-site-data', async (_event, partitionName) => {
  if (typeof partitionName !== 'string' || !PARTITIONS.includes(partitionName)) {
    return false;
  }
  const target = session.fromPartition(partitionName);
  await target.clearStorageData();
  await target.clearCache();
  return true;
});

ipcMain.on('peak:cancel-download', (_event, downloadId) => {
  if (typeof downloadId !== 'string') return;
  const entry = downloadRegistry.get(downloadId);
  if (entry && entry.item && typeof entry.item.cancel === 'function') {
    entry.item.cancel();
  }
});

ipcMain.on('peak:show-download-in-folder', (_event, downloadId) => {
  if (typeof downloadId !== 'string') return;
  const entry = downloadRegistry.get(downloadId);
  if (entry && entry.savePath && fs.existsSync(entry.savePath)) {
    shell.showItemInFolder(entry.savePath);
  }
});

function findWebContentsById(id) {
  if (typeof id !== 'number') return null;
  const { webContents } = require('electron');
  return webContents.fromId(id) || null;
}

const lastContextMenuData = new Map();

ipcMain.on('peak:context-edit-action', (_event, raw) => {
  if (!raw || typeof raw !== 'object') return;
  const wc = findWebContentsById(raw.webContentsId);
  if (!wc || wc.isDestroyed() || wc.getType() !== 'webview') return;
  const action = raw.action;
  if (!['cut', 'copy', 'paste', 'selectAll'].includes(action)) return;
  // For Copy, write Chromium's exact untruncated selection directly from the main process
  // so it always lands on the Windows clipboard even after clicking the host context menu.
  if (action === 'copy') {
    const saved = lastContextMenuData.get(wc.id);
    if (saved && saved.selectionText && saved.selectionText.length > 0) {
      try {
        clipboard.writeText(saved.selectionText);
        return;
      } catch {
        // fall through to native wc.copy()
      }
    }
  }
  // For Cut/Paste/Select all (or Copy fallback): wait for the overlay to unmount,
  // refocus the window & webview, wait for Chromium to commit focus, then run the command.
  setTimeout(() => {
    if (wc.isDestroyed()) return;
    try {
      const ownerWin = getOwnerWindow(wc);
      if (ownerWin && !ownerWin.isDestroyed() && !ownerWin.isFocused()) {
        ownerWin.focus();
      }
      wc.focus();
    } catch {
      // ignore focus errors
    }
    setTimeout(() => {
      if (wc.isDestroyed()) return;
      try {
        if (action === 'cut') wc.cut();
        else if (action === 'copy') wc.copy();
        else if (action === 'paste') wc.paste();
        else if (action === 'selectAll') wc.selectAll();
      } catch {
        // ignore edit errors on closed frames
      }
    }, 60);
  }, 20);
});

ipcMain.on('peak:context-download-url', (_event, raw) => {
  if (!raw || typeof raw !== 'object') return;
  const wc = findWebContentsById(raw.webContentsId);
  if (!wc || wc.isDestroyed()) return;
  if (typeof raw.url === 'string' && /^https?:\/\//i.test(raw.url)) wc.downloadURL(raw.url);
});

ipcMain.on('peak:context-inspect', (_event, raw) => {
  if (!raw || typeof raw !== 'object') return;
  const wc = findWebContentsById(raw.webContentsId);
  if (!wc || wc.isDestroyed()) return;
  wc.inspectElement(Number(raw.x) || 0, Number(raw.y) || 0);
});

ipcMain.on('peak:context-save-page', async (_event, raw) => {
  if (!raw || typeof raw !== 'object') return;
  const wc = findWebContentsById(raw.webContentsId);
  if (!wc || wc.isDestroyed() || wc.getType() !== 'webview') return;
  const ownerWin = getOwnerWindow(wc);
  const rawTitle = (wc.getTitle() || 'page').replace(/[<>:"/\\|?*]/g, '_').trim().slice(0, 80) || 'page';
  const saveOpts = {
    defaultPath: path.join(app.getPath('downloads'), rawTitle + '.html'),
    filters: [
      { name: 'Webpage, Complete', extensions: ['html', 'htm'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  };
  const result = ownerWin
    ? await dialog.showSaveDialog(ownerWin, saveOpts)
    : await dialog.showSaveDialog(saveOpts);
  if (!result.canceled && result.filePath) {
    try {
      await wc.savePage(result.filePath, 'HTMLComplete');
    } catch {
      // ignore save errors
    }
  }
});

ipcMain.on('peak:context-print', (_event, raw) => {
  if (!raw || typeof raw !== 'object') return;
  const wc = findWebContentsById(raw.webContentsId);
  if (!wc || wc.isDestroyed() || wc.getType() !== 'webview') return;
  wc.print({});
});

ipcMain.handle('peak:capture-page', async (event, raw) => {
  const opts = raw && typeof raw === 'object' ? raw : {};
  const mode = opts.mode === 'copy' ? 'copy' : 'save';
  try {
    const ownerWin = BrowserWindow.fromWebContents(event.sender) || getOwnerWindow(null);
    let target = null;
    if (typeof opts.webContentsId === 'number') {
      const candidate = findWebContentsById(opts.webContentsId);
      if (candidate && !candidate.isDestroyed() && candidate.getType() === 'webview') {
        target = candidate;
      }
    }
    if (!target && ownerWin && !ownerWin.isDestroyed()) {
      target = ownerWin.webContents;
    }
    if (!target || target.isDestroyed()) {
      return { ok: false, mode, error: 'Target view is not available.' };
    }
    const r = opts.rect && typeof opts.rect === 'object' ? opts.rect : null;
    const validRect = r && Number.isFinite(r.x) && Number.isFinite(r.y) && Number.isFinite(r.width) && Number.isFinite(r.height) && r.width > 1 && r.height > 1
      ? { x: Math.max(0, Math.round(r.x)), y: Math.max(0, Math.round(r.y)), width: Math.round(r.width), height: Math.round(r.height) }
      : undefined;
    const image = validRect ? await target.capturePage(validRect) : await target.capturePage();
    if (!image || image.isEmpty()) {
      return { ok: false, mode, error: 'Could not capture screenshot (empty frame).' };
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const saveDir = downloadSettings && isExistingDir(downloadSettings.defaultDir) ? downloadSettings.defaultDir : app.getPath('downloads');
    const saveOpts = {
      defaultPath: path.join(saveDir, 'peak-screenshot-' + stamp + '.png'),
      filters: [{ name: 'PNG Image', extensions: ['png'] }],
    };
    const result = ownerWin && !ownerWin.isDestroyed()
      ? await dialog.showSaveDialog(ownerWin, saveOpts)
      : await dialog.showSaveDialog(saveOpts);
    if (result.canceled || !result.filePath) {
      return { ok: false, mode: 'save', canceled: true };
    }
    fs.writeFileSync(result.filePath, image.toPNG());
    return { ok: true, mode: 'save', filePath: result.filePath };
  } catch (err) {
    return { ok: false, mode, error: err && err.message ? String(err.message) : 'Could not capture screenshot.' };
  }
});;

ipcMain.on('peak:context-view-source', (_event, raw) => {
  if (!raw || typeof raw !== 'object' || typeof raw.url !== 'string') return;
  let parsed;
  try {
    parsed = new URL(raw.url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
  } catch {
    return;
  }
  const sourceWin = new BrowserWindow({
    width: 1000,
    height: 740,
    title: 'Source — ' + parsed.hostname,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  void sourceWin.loadURL('view-source:' + parsed.toString());
});

ipcMain.on('peak:context-copy-image', (_event, raw) => {
  if (!raw || typeof raw !== 'object') return;
  const wc = findWebContentsById(raw.webContentsId);
  if (!wc || wc.isDestroyed() || wc.getType() !== 'webview') return;
  wc.copyImageAt(Number(raw.x) || 0, Number(raw.y) || 0);
});

ipcMain.on('peak:context-replace-misspelling', (_event, raw) => {
  if (!raw || typeof raw !== 'object' || typeof raw.word !== 'string') return;
  const wc = findWebContentsById(raw.webContentsId);
  if (!wc || wc.isDestroyed() || wc.getType() !== 'webview') return;
  wc.replaceMisspelling(raw.word.slice(0, 80));
});

ipcMain.on('peak:context-add-dictionary', (_event, raw) => {
  if (!raw || typeof raw !== 'object' || typeof raw.word !== 'string') return;
  const wc = findWebContentsById(raw.webContentsId);
  if (!wc || wc.isDestroyed() || wc.getType() !== 'webview') return;
  const word = raw.word.trim().slice(0, 80);
  if (word && wc.session && typeof wc.session.addWordToSpellCheckerDictionary === 'function') {
    wc.session.addWordToSpellCheckerDictionary(word);
  }
});

ipcMain.on('peak:context-media-action', (_event, raw) => {
  if (!raw || typeof raw !== 'object') return;
  const wc = findWebContentsById(raw.webContentsId);
  if (!wc || wc.isDestroyed() || wc.getType() !== 'webview') return;
  if (raw.action !== 'pip' && raw.action !== 'loop') return;
  const x = Number(raw.x) || 0;
  const y = Number(raw.y) || 0;
  const action = raw.action;
  const script = `(() => {
    const el = document.elementFromPoint(${JSON.stringify(x)}, ${JSON.stringify(y)});
    const video = (el && el.tagName === 'VIDEO' ? el : (el && el.closest ? el.closest('video') : null)) || document.querySelector('video');
    if (!video) return false;
    if (${JSON.stringify(action)} === 'loop') {
      video.loop = !video.loop;
      return true;
    }
    if (document.pictureInPictureElement === video) {
      document.exitPictureInPicture().catch(() => {});
    } else if (typeof video.requestPictureInPicture === 'function') {
      video.requestPictureInPicture().catch(() => {});
    }
    return true;
  })();`;
  wc.executeJavaScript(script, true).catch(() => {});
});

ipcMain.handle('peak:get-gpu-settings', () => ({
  highPerformanceGpu: currentHighPerformanceGpu,
  activeAtLaunch: initialGpuSettings.highPerformanceGpu,
  restartRequired: currentHighPerformanceGpu !== initialGpuSettings.highPerformanceGpu,
}));

ipcMain.handle('peak:get-download-settings', () => publicDownloadSettings(downloadSettings));

ipcMain.handle('peak:set-download-settings', (_event, raw) => {
  if (!raw || typeof raw !== 'object') return publicDownloadSettings(downloadSettings);
  downloadSettings = saveDownloadSettings({
    defaultDir: typeof raw.defaultDir === 'string' ? raw.defaultDir : downloadSettings.defaultDir,
    askEveryTime: typeof raw.askEveryTime === 'boolean' ? raw.askEveryTime : downloadSettings.askEveryTime,
  });
  return publicDownloadSettings(downloadSettings);
});

ipcMain.handle('peak:pick-download-folder', async (event) => {
  const ownerWin = BrowserWindow.fromWebContents(event.sender) || getOwnerWindow(null);
  const currentDir = isExistingDir(downloadSettings.defaultDir)
    ? downloadSettings.defaultDir
    : app.getPath('downloads');
  const opts = {
    title: 'Choose default download folder',
    defaultPath: currentDir,
    properties: ['openDirectory', 'createDirectory'],
  };
  const result = ownerWin
    ? await dialog.showOpenDialog(ownerWin, opts)
    : await dialog.showOpenDialog(opts);
  if (!result.canceled && result.filePaths && result.filePaths[0] && isExistingDir(result.filePaths[0])) {
    downloadSettings = saveDownloadSettings({
      ...downloadSettings,
      defaultDir: result.filePaths[0],
    });
  }
  return publicDownloadSettings(downloadSettings);
});

ipcMain.handle('peak:open-download-folder', () => {
  const dir = isExistingDir(downloadSettings.defaultDir)
    ? downloadSettings.defaultDir
    : app.getPath('downloads');
  if (isExistingDir(dir)) {
    void shell.openPath(dir);
    return true;
  }
  return false;
});

ipcMain.handle('peak:set-gpu-settings', (_event, enabled) => {
  currentHighPerformanceGpu = Boolean(enabled);
  try {
    fs.writeFileSync(
      gpuSettingsPath(),
      JSON.stringify({ highPerformanceGpu: currentHighPerformanceGpu }),
      'utf8'
    );
  } catch {
    // ignore write error
  }
  return {
    highPerformanceGpu: currentHighPerformanceGpu,
    activeAtLaunch: initialGpuSettings.highPerformanceGpu,
    restartRequired: currentHighPerformanceGpu !== initialGpuSettings.highPerformanceGpu,
  };
});

ipcMain.on('peak:open-download', (_event, downloadId) => {
  if (typeof downloadId !== 'string') return;
  const entry = downloadRegistry.get(downloadId);
  if (entry && entry.savePath && fs.existsSync(entry.savePath)) {
    void shell.openPath(entry.savePath);
  }
});

ipcMain.handle('peak:clear-private-session', async () => {
  const priv = session.fromPartition('incognito');
  await priv.clearStorageData();
  await priv.clearCache();
  blockedCounts.set('incognito', 0);
  const privPerms = sitePermissions.get('incognito');
  if (privPerms) privPerms.clear();
  emitBlockedCount('incognito');
  return true;
});

ipcMain.on('peak:open-external', (_event, rawUrl) => {
  if (typeof rawUrl === 'string' && /^https?:\/\//i.test(rawUrl)) {
    shell.openExternal(rawUrl);
  }
});

ipcMain.handle('peak:open-new-window', (_event, rawOptions) => {
  if (!baseAppUrl) return false;
  const opts = rawOptions && typeof rawOptions === 'object' ? rawOptions : {};
  const profile =
    opts.profile === 'work' || opts.profile === 'standard' ? opts.profile : undefined;
  const isPrivate = Boolean(opts.isPrivate);
  const detached = Boolean(opts.detached);
  const initialUrl =
    typeof opts.initialUrl === 'string' && isAllowedWindowUrl(opts.initialUrl)
      ? opts.initialUrl.trim()
      : undefined;

  const targetUrl = buildWindowUrl({ profile, initialUrl, isPrivate, detached });
  if (!targetUrl) return false;
  createMainWindow(targetUrl, {
    profile,
    isPrivate,
    cascade: true,
    width: detached ? 1200 : 1360,
    height: detached ? 800 : 860,
  });
  return true;
});

ipcMain.handle('peak:get-window-count', () => {
  let count = 0;
  for (const win of windows) {
    if (!win.isDestroyed()) count += 1;
  }
  return count;
});

ipcMain.handle('peak:is-default-browser', () => {
  try {
    return (
      Boolean(app.isDefaultProtocolClient('http')) &&
      Boolean(app.isDefaultProtocolClient('https'))
    );
  } catch {
    return false;
  }
});

ipcMain.handle('peak:open-default-apps-settings', async () => {
  try {
    if (process.platform === 'win32') {
      await shell.openExternal('ms-settings:defaultapps');
      return true;
    }
    return false;
  } catch {
    return false;
  }
});

function getKnownBrowserBookmarksFiles() {
  const sources = [];
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA || '';
    if (local) {
      sources.push(
        { id: 'edge', label: 'Microsoft Edge', file: path.join(local, 'Microsoft', 'Edge', 'User Data', 'Default', 'Bookmarks') },
        { id: 'chrome', label: 'Google Chrome', file: path.join(local, 'Google', 'Chrome', 'User Data', 'Default', 'Bookmarks') },
        { id: 'brave', label: 'Brave', file: path.join(local, 'BraveSoftware', 'Brave-Browser', 'User Data', 'Default', 'Bookmarks') }
      );
    }
  } else if (process.platform === 'darwin') {
    const home = app.getPath('home');
    sources.push(
      { id: 'edge', label: 'Microsoft Edge', file: path.join(home, 'Library', 'Application Support', 'Microsoft Edge', 'Default', 'Bookmarks') },
      { id: 'chrome', label: 'Google Chrome', file: path.join(home, 'Library', 'Application Support', 'Google', 'Chrome', 'Default', 'Bookmarks') },
      { id: 'brave', label: 'Brave', file: path.join(home, 'Library', 'Application Support', 'BraveSoftware', 'Brave-Browser', 'Default', 'Bookmarks') }
    );
  } else {
    const home = app.getPath('home');
    sources.push(
      { id: 'edge', label: 'Microsoft Edge', file: path.join(home, '.config', 'microsoft-edge', 'Default', 'Bookmarks') },
      { id: 'chrome', label: 'Google Chrome', file: path.join(home, '.config', 'google-chrome', 'Default', 'Bookmarks') },
      { id: 'brave', label: 'Brave', file: path.join(home, '.config', 'BraveSoftware', 'Brave-Browser', 'Default', 'Bookmarks') }
    );
  }
  return sources;
}

function readAndFlattenChromiumBookmarks(filePath) {
  const stat = fs.statSync(filePath);
  if (!stat.isFile() || stat.size > 10 * 1024 * 1024) return [];
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const roots = data && data.roots;
  if (!roots || typeof roots !== 'object') return [];
  const out = [];
  const MAX_ITEMS = 5000;

  const walk = (node, folderPath) => {
    if (!node || typeof node !== 'object' || out.length >= MAX_ITEMS) return;
    if (node.type === 'url' && typeof node.url === 'string' && /^https?:\/\//i.test(node.url)) {
      out.push({
        title: typeof node.name === 'string' && node.name.trim() ? node.name.trim() : node.url,
        url: node.url.trim(),
        folder: folderPath || 'General',
      });
      return;
    }
    if (Array.isArray(node.children)) {
      const nextFolder =
        typeof node.name === 'string' && node.name.trim()
          ? folderPath
            ? `${folderPath} / ${node.name.trim()}`
            : node.name.trim()
          : folderPath;
      for (const child of node.children) {
        if (out.length >= MAX_ITEMS) break;
        walk(child, nextFolder);
      }
    }
  };

  for (const key of ['bookmark_bar', 'other', 'synced']) {
    if (roots[key]) {
      walk(roots[key], '');
    }
  }
  return out;
}

ipcMain.handle('peak:detect-browser-bookmarks', () => {
  const detected = [];
  for (const src of getKnownBrowserBookmarksFiles()) {
    try {
      if (fs.existsSync(src.file)) {
        const items = readAndFlattenChromiumBookmarks(src.file);
        if (items.length > 0) {
          detected.push({ id: src.id, label: src.label, count: items.length });
        }
      }
    } catch {
      // ignore unreadable or locked profile files
    }
  }
  return detected;
});

ipcMain.handle('peak:read-browser-bookmarks', (_event, browserId) => {
  if (browserId !== 'edge' && browserId !== 'chrome' && browserId !== 'brave') {
    return null;
  }
  const src = getKnownBrowserBookmarksFiles().find((s) => s.id === browserId);
  if (!src) return null;
  try {
    if (!fs.existsSync(src.file)) return null;
    const items = readAndFlattenChromiumBookmarks(src.file);
    return { sourceLabel: src.label, items };
  } catch {
    return null;
  }
});

// ---------- Browser password import (local only, never logged) ----------
function getKnownBrowserPasswordFiles() {
  const sources = [];
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA || '';
    if (local) {
      const add = (id, label, root) => {
        sources.push({
          id,
          label,
          loginData: path.join(root, 'Default', 'Login Data'),
          localState: path.join(root, 'Local State'),
        });
      };
      add('edge', 'Microsoft Edge', path.join(local, 'Microsoft', 'Edge', 'User Data'));
      add('chrome', 'Google Chrome', path.join(local, 'Google', 'Chrome', 'User Data'));
      add('brave', 'Brave', path.join(local, 'BraveSoftware', 'Brave-Browser', 'User Data'));
    }
  } else if (process.platform === 'darwin') {
    const home = app.getPath('home');
    const add = (id, label, root) => {
      sources.push({
        id,
        label,
        loginData: path.join(root, 'Default', 'Login Data'),
        localState: path.join(root, 'Local State'),
      });
    };
    add('edge', 'Microsoft Edge', path.join(home, 'Library', 'Application Support', 'Microsoft Edge'));
    add('chrome', 'Google Chrome', path.join(home, 'Library', 'Application Support', 'Google', 'Chrome'));
    add('brave', 'Brave', path.join(home, 'Library', 'Application Support', 'BraveSoftware', 'Brave-Browser'));
  }
  return sources;
}

function dpapiUnprotectBase64(base64Text) {
  try {
    if (process.platform !== 'win32') return null;
    const script = "Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String($env:PEAK_DPAPI_B64); $u=[System.Security.Cryptography.ProtectedData]::Unprotect($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser); [Convert]::ToBase64String($u)";
    const encoded = Buffer.from(script, 'utf16le').toString('base64');
    const res = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], {
      env: { ...process.env, PEAK_DPAPI_B64: base64Text },
      encoding: 'utf8',
      timeout: 15000,
      windowsHide: true,
    });
    if (!res || res.status !== 0) return null;
    const out = String(res.stdout || '').trim();
    if (!out) return null;
    return Buffer.from(out, 'base64');
  } catch {
    return null;
  }
}

function getChromiumAesKey(localStatePath) {
  try {
    if (!fs.existsSync(localStatePath)) return null;
    const raw = JSON.parse(fs.readFileSync(localStatePath, 'utf8'));
    const encB64 = raw && raw.os_crypt && typeof raw.os_crypt.encrypted_key === 'string' ? raw.os_crypt.encrypted_key : '';
    if (!encB64) return null;
    const full = Buffer.from(encB64, 'base64');
    const prefix = full.subarray(0, 5).toString('latin1');
    if (full.length <= 5 || prefix !== 'DPAPI') {
      console.log('[passwords] key prefix mismatch:', JSON.stringify(prefix), 'len:', full.length);
      return null;
    }
    const blob = full.subarray(5);
    const key = dpapiUnprotectBase64(blob.toString('base64'));
    console.log('[passwords] dpapi key length:', key ? key.length : 0);
    if (!key || key.length !== 32) return null;
    return key;
  } catch (err) {
    console.log('[passwords] getChromiumAesKey error:', err && err.message ? err.message : String(err));
    return null;
  }
}

function decryptChromiumPassword(value, aesKey) {
  try {
    if (!value || !Buffer.isBuffer(value) || value.length === 0) return '';
    const tag3 = value.subarray(0, 3).toString('latin1');
    if (tag3 !== 'v10' && tag3 !== 'v11') return '';
    if (!aesKey) return '';
    if (value.length < 3 + 12 + 16) return '';
    const nonce = value.subarray(3, 15);
    const tag = value.subarray(value.length - 16);
    const ct = value.subarray(15, value.length - 16);
    const dec = crypto.createDecipheriv('aes-256-gcm', aesKey, nonce);
    dec.setAuthTag(tag);
    const out = Buffer.concat([dec.update(ct), dec.final()]);
    return out.toString('utf8');
  } catch {
    return '';
  }
}

function copyLoginDbToTemp(loginDataPath) {
  const dir = fs.mkdtempSync(path.join(app.getPath('temp'), 'peak-login-'));
  const dst = path.join(dir, 'Login Data');
  fs.copyFileSync(loginDataPath, dst);
  return { dir, file: dst };
}

ipcMain.handle('peak:detect-browser-passwords', () => {
  const detected = [];
  for (const src of getKnownBrowserPasswordFiles()) {
    try {
      if (!fs.existsSync(src.loginData)) continue;
      const tmp = copyLoginDbToTemp(src.loginData);
      let rows = [];
      try { rows = readLogins(tmp.file); } finally { try { fs.rmSync(tmp.dir, { recursive: true, force: true }); } catch {} }
      let count = 0, protectedCount = 0;
      for (const r of rows) {
        if (r.blacklisted_by_user === 1) continue;
        if (!r.password_value || r.password_value.length === 0) continue;
        const tag = r.password_value.subarray(0, 3).toString('latin1');
        if (tag === 'v10' || tag === 'v11') count++;
        else if (tag === 'v20') protectedCount++;
      }
      if (count > 0 || protectedCount > 0) detected.push({ id: src.id, label: src.label, count, protectedCount });
    } catch {
      // ignore unreadable/locked profiles
    }
  }
  return detected;
});

ipcMain.handle('peak:read-browser-passwords', (_event, browserId) => {
  if (browserId !== 'edge' && browserId !== 'chrome' && browserId !== 'brave') return null;
  const src = getKnownBrowserPasswordFiles().find((x) => x.id === browserId);
  if (!src) return null;
  try {
    if (!fs.existsSync(src.loginData)) return null;
    const tmp = copyLoginDbToTemp(src.loginData);
    let rows = [];
    try { rows = readLogins(tmp.file); } finally { try { fs.rmSync(tmp.dir, { recursive: true, force: true }); } catch {} }
    let v10Count = 0, v20Count = 0, skipped = 0;
    for (const r of rows) {
      if (r.blacklisted_by_user === 1) { skipped++; continue; }
      if (!r.password_value || r.password_value.length === 0) { skipped++; continue; }
      const tag = r.password_value.subarray(0, 3).toString('latin1');
      if (tag === 'v10' || tag === 'v11') v10Count++;
      else if (tag === 'v20') v20Count++;
      else skipped++;
    }
    let aesKey = null;
    if (v10Count > 0) {
      aesKey = getChromiumAesKey(src.localState);
      console.log('[passwords] source:', browserId, 'v10:', v10Count, 'v20:', v20Count, 'aesKey:', aesKey ? 'ok(' + aesKey.length + ')' : 'null');
    } else {
      console.log('[passwords] source:', browserId, 'v10: 0', 'v20:', v20Count, 'aesKey: not-needed');
    }
    const items = [];
    let v10Decrypted = 0;
    if (aesKey) {
      for (const r of rows) {
        if (r.blacklisted_by_user === 1) continue;
        if (!r.password_value || r.password_value.length === 0) continue;
        const tag = r.password_value.subarray(0, 3).toString('latin1');
        if (tag !== 'v10' && tag !== 'v11') continue;
        const password = decryptChromiumPassword(r.password_value, aesKey);
        if (!password) continue;
        v10Decrypted++;
        const url = /^https?:\/\//i.test(r.origin_url || '') ? r.origin_url : (r.signon_realm || '');
        let title = url;
        try { title = new URL(url).hostname.replace(/^www\./i, '') || url; } catch {}
        items.push({
          title: title || 'Imported login',
          url: url || undefined,
          username: r.username_value || undefined,
          password,
        });
      }
    }
    console.log('[passwords] rows:', rows.length, 'v10Decrypted:', v10Decrypted, 'items:', items.length);
    return { sourceLabel: src.label, items, protectedCount: v20Count };
  } catch (err) {
    console.log('[passwords] error:', err && err.message ? err.message : String(err));
    return null;
  }
});

// Replays a browser key in Peak's own UI, where App.tsx handles it
function sendNavKey(win, key, altKey, mods) {
  if (!win || win.isDestroyed()) return;
  const init = JSON.stringify({ key, altKey, ...mods, bubbles: true, cancelable: true });
  win.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', ${init}))`).catch(() => {});
}

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() !== 'webview') return;

  // Mouse side buttons over a web page
  contents.on('dom-ready', () => {
    contents.executeJavaScript(`if (!window.__peakSideButtons) { window.__peakSideButtons = true; window.addEventListener('mouseup', (e) => { if (e.isTrusted && (e.button === 3 || e.button === 4)) { e.preventDefault(); console.log('PEAK_NAV:' + e.button); } }, true); }`).catch(() => {});
  });
  contents.on('console-message', (e) => {
    if (e.message !== 'PEAK_NAV:3' && e.message !== 'PEAK_NAV:4') return;
    sendNavKey(getOwnerWindow(contents), e.message.endsWith('3') ? 'ArrowLeft' : 'ArrowRight', true);
  });

  contents.once('destroyed', () => {
    clearPendingForWebContents(contents.id);
  });

  // Allow OAuth/login popups so window.opener works (e.g. Google Sign-In & AI Studio);
  // open normal target=_blank links as new tabs inside the SAME Peak window.
  contents.setWindowOpenHandler(({ url, disposition }) => {
    const parentUrl = String(contents.getURL() || '');
    const isWorkspaceContext = /https?:\/\/([a-z0-9-]+\.)?(mail\.google\.com|docs\.google\.com|sheets\.google\.com|drive\.google\.com|googleusercontent\.com)(\/|$)/i.test(parentUrl);
    if (isWorkspaceContext && (!url || url === 'about:blank' || /^https:\/\/(docs|sheets|drive|mail)\.google\.com\//i.test(url))) {
      const ownerWin = getOwnerWindow(contents);
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          show: false, // stays hidden; did-create-window moves the page into a tab
          width: 1220,
          height: 840,
          autoHideMenuBar: true,
          parent: ownerWin && !ownerWin.isDestroyed() ? ownerWin : undefined,
          webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
        },
      };
    }

    if (isAuthPopupRequest(url, disposition)) {
      const ownerWin = getOwnerWindow(contents);
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          minWidth: 380,
          minHeight: 480,
          autoHideMenuBar: true,
          parent: ownerWin && !ownerWin.isDestroyed() ? ownerWin : undefined,
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
          },
        },
      };
    }
    if (/^https?:\/\//i.test(url)) {
      if (shieldConfig.enabled) {
        const host = getHostname(url);
        const st = getGestureState(contents);
        const now = Date.now();
        const noRecentGesture = st.tracking && now - st.lastGestureAt > 4000;
        const tooFast = now - st.lastOpenAt < 800;
        st.lastOpenAt = now;
    const isGoogleWorkspaceHandoff = (() => {
      try {
        const current = String(contents.getURL() || '');
        const onMailOrWorkspace = /https?:\/\/([a-z0-9-]+\.)?(mail\.google\.com|docs\.google\.com|sheets\.google\.com|drive\.google\.com)(\/|$)/i.test(current);
        if (!onMailOrWorkspace) return false;
        if (!url || url === 'about:blank') return true;
        const host = new URL(url).hostname.toLowerCase();
        return (
          host === 'docs.google.com' ||
          host.endsWith('.docs.google.com') ||
          host === 'sheets.google.com' ||
          host.endsWith('.sheets.google.com') ||
          host === 'drive.google.com' ||
          host.endsWith('.drive.google.com')
        );
      } catch {
        return false;
      }
    })();
        if (!isGoogleWorkspaceHandoff && (isBlockedHost(host) || hostInSet(popupHostSet, host) || noRecentGesture || tooFast)) {
          const part = 'persist:standard';
          blockedCounts.set(part, (blockedCounts.get(part) || 0) + 1);
          emitBlockedCount(part);
          return { action: 'deny' };
        }
      }
      const ownerWin = getOwnerWindow(contents);
      if (ownerWin && !ownerWin.isDestroyed()) {
        if (url && url !== 'about:blank') {
          const isBackground = disposition === 'background-tab' || consumeWebviewCtrl(contents);
          ownerWin.webContents.send('peak:open-new-tab', url, { activate: !isBackground });
        }
      } else {
        shell.openExternal(url);
      }
    }
    return { action: 'deny' };
  });

  // Google apps need a real window handle, so move its first page into a Peak tab
  contents.on('did-create-window', (child, details) => {
    if (!details.options || details.options.show !== false) return;
    let done = false;
    const reveal = () => {
      if (done || child.isDestroyed()) return;
      done = true;
      child.show();
    };
    const toTab = (url) => {
      if (done || !/^https?:\/\//i.test(url || '')) return;
      const owner = getOwnerWindow(contents);
      // Gmail pop-outs are filled by the opener, so they must stay windows
      if (!owner || /[?&]view=(cm|btop|lg)\b|\/mail\/u\/\d+\/popout/.test(url)) return reveal();
      done = true;
      owner.webContents.send('peak:open-new-tab', url, { activate: true });
      setImmediate(() => { if (!child.isDestroyed()) child.destroy(); });
    };
    child.webContents.on('did-start-navigation', (nav) => { if (nav.isMainFrame) toTab(nav.url); });
    setTimeout(reveal, 4000);
    toTab(details.url);
  });

  // Track real user clicks/keys so popup ads without a click can be denied
  try {
    contents.on('input-event', (_e, input) => {
      const st = getGestureState(contents);
      st.tracking = true;
      if (input && (input.type === 'mouseDown' || input.type === 'keyDown' || input.type === 'rawKeyDown' || input.type === 'touchStart')) {
        st.lastGestureAt = Date.now();
      }
      // Make sure clicking a page gives it keyboard focus (fixes "can click but cannot type")
      if (input && input.type === 'mouseDown') {
        try {
          if (!contents.isFocused()) contents.focus();
        } catch {
          // ignore
        }
      }
    });
  } catch {
    // older Electron: popup guard falls back to rate limit only
  }

  // Hide ad boxes everywhere + YouTube sponsored cards / auto-skip when enabled & not allowlisted
  const injectShield = () => {
    if (!shieldConfig.enabled) return;
    try {
      const currentUrl = contents.getURL();
      if (!/^https?:\/\//i.test(currentUrl)) return;
      const host = getHostname(currentUrl);
      const isAllowlisted = shieldConfig.customRules.some(
        (r) => r.type === 'allow' && hostMatchesDomain(host, r.domain)
      );
      if (isAllowlisted) return;
      contents.insertCSS(GENERIC_AD_CSS).catch(() => {});
      const isYouTubeUrl = (u) =>
        /^https?:\/\/([a-z0-9-]+\.)?(youtube\.com|youtube-nocookie\.com)\//i.test(String(u || ''));
      if (shieldConfig.youtubeSkipEnabled) {
        if (isYouTubeUrl(currentUrl)) {
          contents.insertCSS(YOUTUBE_AD_CSS).catch(() => {});
          contents.executeJavaScript(YOUTUBE_AD_SKIPPER_JS).catch(() => {});
        }
        try {
          const mainFrame = contents.mainFrame;
          const frames = mainFrame && mainFrame.framesInSubtree ? mainFrame.framesInSubtree : [];
          for (const frame of frames) {
            if (!frame || frame === mainFrame) continue;
            if (!isYouTubeUrl(frame.url)) continue;
            frame.executeJavaScript(YOUTUBE_AD_SKIPPER_JS).catch(() => {});
            const cssJson = JSON.stringify(YOUTUBE_AD_CSS);
            frame
              .executeJavaScript(
                '(() => { if (window.__peakYtCss) return; window.__peakYtCss = true; const s = document.createElement("style"); s.textContent = ' +
                  cssJson +
                  '; document.documentElement.appendChild(s); })();'
              )
              .catch(() => {});
          }
        } catch {
          // ignore subframe injection errors
        }
      }
    } catch {
      // ignore closed webContents
    }
  };
  contents.on('dom-ready', injectShield);
  contents.on('did-finish-load', injectShield);
  contents.on('did-frame-finish-load', injectShield);

const webviewCtrlUntil = new WeakMap();
function markWebviewCtrl(wc) {
  if (!wc || wc.isDestroyed()) return;
  webviewCtrlUntil.set(wc, Date.now() + 1500);
}
function consumeWebviewCtrl(wc) {
  if (!wc || wc.isDestroyed()) return false;
  const until = webviewCtrlUntil.get(wc) || 0;
  webviewCtrlUntil.delete(wc);
  return Date.now() <= until;
}
  contents.on('before-input-event', (event, input) => {
    if (input && (input.control || input.meta)) markWebviewCtrl(contents);
    if (input.type === 'keyDown' && input.control && !input.alt && input.key === 'Tab') {
      event.preventDefault();
      sendNavKey(getOwnerWindow(contents), 'Tab', false, { ctrlKey: true, shiftKey: Boolean(input.shift) });
      return;
    }
    // Alt+Left, Alt+Right and F5 while a web page has focus
    const altArrow = input.alt && !input.control && (input.key === 'ArrowLeft' || input.key === 'ArrowRight');
    if (input.type === 'keyDown' && (altArrow || input.key === 'F5')) {
      event.preventDefault();
      sendNavKey(getOwnerWindow(contents), input.key, Boolean(altArrow));
      return;
    }
  // Browser shortcuts must work even while a web page has keyboard focus:
  // forward them to the Peak window instead of letting the page swallow them.
  if (input.type === 'keyDown' && (input.control || input.meta) && !input.alt) {
    const k = String(input.key || '').toLowerCase();
    const forward = input.shift
      ? ['n', 't', 'b', 'a'].includes(k)
      : ['t', 'w', 'l', 'n', 'r', 'f', '+', '-', '=', '0'].includes(k);
    if (forward) {
      event.preventDefault();
      const shortcutWin = getOwnerWindow(contents);
      if (shortcutWin && !shortcutWin.isDestroyed()) {
        shortcutWin.webContents.send('peak:shortcut', { key: String(input.key), shift: Boolean(input.shift) });
      }
      return;
    }
  }
  // Ctrl+Shift+K opens the command palette even while a web page has focus
  // (plain Ctrl+K is left alone because many sites use it)
  if (input.type === 'keyDown' && (input.control || input.meta) && input.shift && !input.alt && input.key.toLowerCase() === 'k') {
    event.preventDefault();
    const palWin = getOwnerWindow(contents);
    if (palWin && !palWin.isDestroyed()) {
      palWin.webContents.send('peak:open-internal-page', 'peak://command-palette');
    }
    return;
  }
  if (input.type === 'keyDown' && (input.control || input.meta) && !input.shift && !input.alt && input.key.toLowerCase() === 'h') {
    event.preventDefault();
    const histWin = getOwnerWindow(contents);
    if (histWin && !histWin.isDestroyed()) {
      histWin.webContents.send('peak:open-internal-page', 'peak://history');
    }
    return;
  }
  if (input.type === 'keyDown' && (input.control || input.meta) && !input.shift && !input.alt && input.key.toLowerCase() === 'j') {
    event.preventDefault();
    const ownerWin = getOwnerWindow(contents);
    if (ownerWin && !ownerWin.isDestroyed()) {
      ownerWin.webContents.send('peak:open-internal-page', 'peak://downloads');
    }
  }
});

  contents.on('zoom-changed', (_event, zoomDirection) => {
    const zoomWin = getOwnerWindow(contents);
    if (!zoomWin || zoomWin.isDestroyed()) return;
    const delta = zoomDirection === 'in' ? 1 : -1;
    zoomWin.webContents.send('peak:zoom-wheel', delta);
  });

  contents.once('destroyed', () => {
    lastContextMenuData.delete(contents.id);
  });

  contents.on('context-menu', (event, params) => {
    event.preventDefault();
    const ownerWin = getOwnerWindow(contents);
    if (!ownerWin || ownerWin.isDestroyed()) return;

    const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : '');
    const pageURL = safeUrl(params.pageURL || contents.getURL());
    const linkURL = safeUrl(params.linkURL);
    const linkText = typeof params.linkText === 'string' ? params.linkText.trim().slice(0, 300) : '';
    const srcURL = safeUrl(params.srcURL);
    const selectionFull = typeof params.selectionText === 'string' ? params.selectionText : '';
    const selectionTrimmed = selectionFull.trim();
    const hasSelection = selectionTrimmed.length > 0;
    const isEditable = Boolean(params.isEditable);
    const hasImage = Boolean(srcURL) && params.mediaType === 'image';
    const hasVideo = params.mediaType === 'video';
    const misspelled = typeof params.misspelledWord === 'string' ? params.misspelledWord.trim().slice(0, 80) : '';
    const suggestions = Array.isArray(params.dictionarySuggestions)
      ? params.dictionarySuggestions.filter((s) => typeof s === 'string').slice(0, 5)
      : [];
    const canGoBack = contents.navigationHistory ? contents.navigationHistory.canGoBack() : contents.canGoBack();
    const canGoForward = contents.navigationHistory ? contents.navigationHistory.canGoForward() : contents.canGoForward();
    const hasClipboard = (() => {
      try {
        return clipboard.availableFormats().length > 0 || clipboard.readText().length > 0;
      } catch {
        return false;
      }
    })();

    lastContextMenuData.set(contents.id, {
      selectionText: selectionFull,
      isEditable,
      savedAt: Date.now(),
    });

    const openTab = (url) => {
      if (!url || ownerWin.isDestroyed()) return;
      ownerWin.webContents.send('peak:open-new-tab', url, { activate: true });
    };
    const openNewWin = (url, isPrivate) => {
      if (!url || !baseAppUrl || !isAllowedWindowUrl(url)) return;
      const targetUrl = buildWindowUrl({ initialUrl: url, isPrivate });
      if (!targetUrl) return;
      createMainWindow(targetUrl, {
        isPrivate,
        cascade: true,
        width: 1360,
        height: 860,
      });
    };
    const safeCopyText = (txt) => {
      if (!txt) return;
      try {
        clipboard.writeText(txt);
      } catch {
        // ignore clipboard write errors
      }
    };
    const runMediaAction = (action) => {
      if (contents.isDestroyed()) return;
      const x = Number(params.x) || 0;
      const y = Number(params.y) || 0;
      const script = `(() => {
        const el = document.elementFromPoint(${JSON.stringify(x)}, ${JSON.stringify(y)});
        const video = (el && el.tagName === 'VIDEO' ? el : (el && el.closest ? el.closest('video') : null)) || document.querySelector('video');
        if (!video) return false;
        if (${JSON.stringify(action)} === 'loop') {
          video.loop = !video.loop;
          return true;
        }
        if (document.pictureInPictureElement === video) {
          document.exitPictureInPicture().catch(() => {});
        } else if (typeof video.requestPictureInPicture === 'function') {
          video.requestPictureInPicture().catch(() => {});
        }
        return true;
      })();`;
      contents.executeJavaScript(script, true).catch(() => {});
    };

    const template = [];
    const addSection = (items) => {
      const valid = items.filter(Boolean);
      if (!valid.length) return;
      if (template.length > 0) template.push({ type: 'separator' });
      template.push(...valid);
    };

    // Spelling suggestions
    if (misspelled) {
      const spellItems = [];
      if (suggestions.length > 0) {
        for (const word of suggestions) {
          spellItems.push({
            label: word,
            click: () => {
              if (!contents.isDestroyed()) contents.replaceMisspelling(word.slice(0, 80));
            },
          });
        }
      } else {
        spellItems.push({ label: 'No spelling suggestions', enabled: false });
      }
      if (contents.session && typeof contents.session.addWordToSpellCheckerDictionary === 'function') {
        spellItems.push({
          label: `Add "${misspelled}" to dictionary`,
          click: () => {
            if (!contents.isDestroyed()) contents.session.addWordToSpellCheckerDictionary(misspelled);
          },
        });
      }
      addSection(spellItems);
    }

    // Link actions
    if (linkURL) {
      addSection([
        { label: 'Open link in new tab', click: () => openTab(linkURL) },
        { label: 'Open link in new window', click: () => openNewWin(linkURL, false) },
        { label: 'Open link in private window', click: () => openNewWin(linkURL, true) },
        { label: 'Copy link address', click: () => safeCopyText(linkURL) },
        linkText ? { label: 'Copy link text', click: () => safeCopyText(linkText) } : null,
        {
          label: 'Save link as...',
          click: () => {
            if (!contents.isDestroyed()) contents.downloadURL(linkURL);
          },
        },
      ]);
    }

    // Image actions
    if (hasImage) {
      addSection([
        { label: 'Open image in new tab', click: () => openTab(srcURL) },
        {
          label: 'Copy image',
          click: () => {
            if (!contents.isDestroyed()) contents.copyImageAt(Number(params.x) || 0, Number(params.y) || 0);
          },
        },
        { label: 'Copy image address', click: () => safeCopyText(srcURL) },
        {
          label: 'Search image with Google',
          click: () => openTab('https://lens.google.com/uploadbyurl?url=' + encodeURIComponent(srcURL)),
        },
        {
          label: 'Save image as...',
          click: () => {
            if (!contents.isDestroyed()) contents.downloadURL(srcURL);
          },
        },
      ]);
    }

    // Video actions
    if (hasVideo) {
      addSection([
        { label: 'Picture-in-Picture', click: () => runMediaAction('pip') },
        { label: 'Toggle loop', click: () => runMediaAction('loop') },
        srcURL
          ? {
              label: 'Save video as...',
              click: () => {
                if (!contents.isDestroyed()) contents.downloadURL(srcURL);
              },
            }
          : null,
      ]);
    }

    // Editing & selection (native OS menu keeps focus inside Gmail/pages)
    if (isEditable || hasSelection) {
      const shortSel = selectionTrimmed.length > 32 ? selectionTrimmed.slice(0, 32) + '...' : selectionTrimmed;
      addSection([
        isEditable
          ? {
              label: 'Cut',
              accelerator: 'CmdOrCtrl+X',
              registerAccelerator: false,
              enabled: Boolean(params.editFlags && params.editFlags.canCut),
              click: () => {
                if (!contents.isDestroyed()) contents.cut();
              },
            }
          : null,
        hasSelection || (params.editFlags && params.editFlags.canCopy)
          ? {
              label: 'Copy',
              accelerator: 'CmdOrCtrl+C',
              registerAccelerator: false,
              enabled: Boolean(hasSelection || (params.editFlags && params.editFlags.canCopy)),
              click: () => {
                if (!isEditable && selectionFull) {
                  safeCopyText(selectionFull);
                } else if (!contents.isDestroyed()) {
                  contents.copy();
                }
              },
            }
          : null,
        isEditable
          ? {
              label: 'Paste',
              accelerator: 'CmdOrCtrl+V',
              registerAccelerator: false,
              enabled: Boolean((params.editFlags && params.editFlags.canPaste) || hasClipboard),
              click: () => {
                if (!contents.isDestroyed()) contents.paste();
              },
            }
          : null,
        isEditable
          ? {
              label: 'Paste as plain text',
              accelerator: 'CmdOrCtrl+Shift+V',
              registerAccelerator: false,
              enabled: Boolean((params.editFlags && params.editFlags.canPaste) || hasClipboard),
              click: () => {
                if (!contents.isDestroyed()) contents.pasteAndMatchStyle();
              },
            }
          : null,
        isEditable
          ? {
              label: 'Select all',
              accelerator: 'CmdOrCtrl+A',
              registerAccelerator: false,
              click: () => {
                if (!contents.isDestroyed()) contents.selectAll();
              },
            }
          : null,
        hasSelection
          ? {
              label: `Search Google for "${shortSel}"`,
              click: () => openTab('https://www.google.com/search?q=' + encodeURIComponent(selectionTrimmed)),
            }
          : null,
      ]);
    }

    // Navigation
    addSection([
      {
        label: 'Back',
        enabled: Boolean(canGoBack),
        click: () => {
          if (contents.isDestroyed()) return;
          if (contents.navigationHistory) contents.navigationHistory.goBack();
          else contents.goBack();
        },
      },
      {
        label: 'Forward',
        enabled: Boolean(canGoForward),
        click: () => {
          if (contents.isDestroyed()) return;
          if (contents.navigationHistory) contents.navigationHistory.goForward();
          else contents.goForward();
        },
      },
      {
        label: 'Reload',
        click: () => {
          if (!contents.isDestroyed()) contents.reload();
        },
      },
    ]);

    // Page actions
    addSection([
      {
        label: 'Save page as...',
        click: async () => {
          if (contents.isDestroyed()) return;
          const rawTitle = (contents.getTitle() || 'page').replace(/[<>:"/\\|?*]/g, '_').trim().slice(0, 80) || 'page';
          const saveOpts = {
            defaultPath: path.join(app.getPath('downloads'), rawTitle + '.html'),
            filters: [
              { name: 'Webpage, Complete', extensions: ['html', 'htm'] },
              { name: 'All Files', extensions: ['*'] },
            ],
          };
          const result = !ownerWin.isDestroyed()
            ? await dialog.showSaveDialog(ownerWin, saveOpts)
            : await dialog.showSaveDialog(saveOpts);
          if (!result.canceled && result.filePath && !contents.isDestroyed()) {
            try {
              await contents.savePage(result.filePath, 'HTMLComplete');
            } catch {
              // ignore save errors
            }
          }
        },
      },
      {
        label: 'Print...',
        click: () => {
          if (!contents.isDestroyed()) contents.print({});
        },
      },
      {
        label: 'Save screenshot as PNG...',
        click: async () => {
          if (contents.isDestroyed()) return;
          try {
            const image = await contents.capturePage();
            if (!image || image.isEmpty()) return;
            const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const saveDir = downloadSettings && isExistingDir(downloadSettings.defaultDir)
              ? downloadSettings.defaultDir
              : app.getPath('downloads');
            const saveOpts = {
              defaultPath: path.join(saveDir, 'peak-screenshot-' + stamp + '.png'),
              filters: [{ name: 'PNG Image', extensions: ['png'] }],
            };
            const result = !ownerWin.isDestroyed()
              ? await dialog.showSaveDialog(ownerWin, saveOpts)
              : await dialog.showSaveDialog(saveOpts);
            if (!result.canceled && result.filePath) {
              fs.writeFileSync(result.filePath, image.toPNG());
            }
          } catch {
            // ignore screenshot errors
          }
        },
      },
    ]);

    // Developer tools
    addSection([
      pageURL
        ? {
            label: 'View page source',
            click: () => {
              let parsed;
              try {
                parsed = new URL(pageURL);
                if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
              } catch {
                return;
              }
              const sourceWin = new BrowserWindow({
                width: 1000,
                height: 740,
                title: 'Source - ' + parsed.hostname,
                autoHideMenuBar: true,
                webPreferences: {
                  nodeIntegration: false,
                  contextIsolation: true,
                  sandbox: true,
                },
              });
              void sourceWin.loadURL('view-source:' + parsed.toString());
            },
          }
        : null,
      {
        label: 'Inspect',
        click: () => {
          if (!contents.isDestroyed()) contents.inspectElement(Number(params.x) || 0, Number(params.y) || 0);
        },
      },
    ]);

    Menu.buildFromTemplate(template).popup({ window: ownerWin });
  });
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const incomingUrl = extractLaunchUrlFromArgv(argv);
    const win = getOwnerWindow(null);
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
      if (incomingUrl) {
        win.webContents.send('peak:open-new-tab', incomingUrl);
      }
    } else if (baseAppUrl && incomingUrl) {
      createMainWindow(buildWindowUrl({ initialUrl: incomingUrl }));
    }
  });


let autoUpdaterInitialized = false;
let updaterRef = null;
let updateStatus = {
  state: app.isPackaged ? 'idle' : 'dev',
  version: '',
  percent: 0,
  error: '',
  checkedAt: 0,
};

function fullUpdateStatus() {
  return { ...updateStatus, currentVersion: app.getVersion(), packaged: app.isPackaged };
}

function setUpdateStatus(patch) {
  updateStatus = { ...updateStatus, ...patch };
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('peak:update-status', fullUpdateStatus());
  }
}

function initAutoUpdater() {
  if (autoUpdaterInitialized || !app.isPackaged) return;
  autoUpdaterInitialized = true;

  let autoUpdater;
  try {
    ({ autoUpdater } = require('electron-updater'));
  } catch (err) {
    console.error('[auto-updater] failed to load electron-updater:', err && err.message ? err.message : err);
    setUpdateStatus({ state: 'error', error: 'Updater is not available in this build.' });
    return;
  }
  updaterRef = autoUpdater;

  // Quiet updates: download in the background, never restart by itself.
  // The update installs the next time the user closes Peak, or when they click Restart.
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => setUpdateStatus({ state: 'checking', error: '' }));
  autoUpdater.on('update-available', (info) =>
    setUpdateStatus({ state: 'downloading', version: (info && info.version) || '', percent: 0 })
  );
  autoUpdater.on('update-not-available', () => setUpdateStatus({ state: 'none', checkedAt: Date.now() }));
  autoUpdater.on('download-progress', (p) =>
    setUpdateStatus({ state: 'downloading', percent: Math.round((p && p.percent) || 0) })
  );
  autoUpdater.on('update-downloaded', (info) =>
    setUpdateStatus({
      state: 'ready',
      version: (info && info.version) || updateStatus.version,
      percent: 100,
      checkedAt: Date.now(),
    })
  );
  autoUpdater.on('error', (err) => {
    console.error('[auto-updater] error:', err && err.message ? err.message : err);
    setUpdateStatus({ state: 'error', error: String((err && err.message) || err).slice(0, 200) });
  });

  const check = () => {
    if (['checking', 'downloading', 'ready'].includes(updateStatus.state)) return;
    autoUpdater.checkForUpdates().catch(() => {});
  };
  setTimeout(check, 8000);
  setInterval(check, 4 * 60 * 60 * 1000);
}

ipcMain.handle('peak:get-update-status', () => fullUpdateStatus());
ipcMain.handle('peak:check-for-updates', async () => {
  if (app.isPackaged && updaterRef && !['checking', 'downloading', 'ready'].includes(updateStatus.state)) {
    try {
      await updaterRef.checkForUpdates();
    } catch {
      // status is updated by the 'error' event
    }
  }
  return fullUpdateStatus();
});
ipcMain.handle('peak:install-update', () => {
  if (updaterRef && updateStatus.state === 'ready') {
    updaterRef.quitAndInstall();
    return true;
  }
  return false;
});

  app.whenReady()
    .then(async () => {
      try {
        if (components && typeof components.whenReady === 'function') {
          await components.whenReady();
          try { console.log('[widevine] components ready:', components.status && components.status()); } catch {}
        }
      } catch (err) {
        console.error('[widevine] components failed:', err);
      }
      try {
        const cleanFallback = getCleanChromeUserAgent(app.userAgentFallback);
        if (cleanFallback) app.userAgentFallback = cleanFallback;
      } catch {
        // ignore
      }

      // Clear any stale Service Worker / HTTP shell cache so updates appear immediately
      // (does not affect localStorage bookmarks/vault or webview logins in persist:* partitions)
      session.defaultSession
        .clearStorageData({ storages: ['serviceworkers', 'cachestorage'] })
        .then(() => session.defaultSession.clearCache())
        .catch(() => {});

      // Allow Peak's own UI (defaultSession) to use voice search microphone without site prompts
      try {
        const ownUiPermissions = new Set([
          'clipboard-sanitized-write',
          'fullscreen',
          'speechRecognition',
          'audioCapture',
          'media',
        ]);
        session.defaultSession.setPermissionCheckHandler((_wc, permission, _origin, details) => {
          if (permission === 'media') {
            const mediaType = details && details.mediaType;
            return !mediaType || mediaType === 'audio';
          }
          return ownUiPermissions.has(permission);
        });
        session.defaultSession.setPermissionRequestHandler((_wc, permission, callback, details) => {
          if (permission === 'media') {
            const types = Array.isArray(details && details.mediaTypes) ? details.mediaTypes : [];
            callback(types.length === 0 || types.every((t) => t === 'audio'));
            return;
          }
          callback(ownUiPermissions.has(permission));
        });
      } catch {
        // ignore
      }

      // Shield v2: load cached big blocklist instantly, refresh in background
      loadBlocklistFromCache();
      void refreshBlocklistIfStale();

      // Attach real network-level ad blocking to Standard, Work, and Private sessions
      for (const name of PARTITIONS) {
        try {
          installShieldOnSession(session.fromPartition(name), name);
        } catch (err) {
          console.error(`Failed to attach Shield to ${name}:`, err);
        }
      }

      const devUrl = process.env.PEAK_DEV_URL;
      if (devUrl && /^http:\/\/(localhost|127\.0\.0\.1):/i.test(devUrl)) {
        baseAppUrl = devUrl;
      } else {
        const started = await startStaticServer();
        localServer = started.server;
        baseAppUrl = `http://${HOST}:${started.port}`;
      }
      const launchUrl = extractLaunchUrlFromArgv(process.argv);
      const mainWin = createMainWindow(
        launchUrl ? buildWindowUrl({ initialUrl: launchUrl }) : baseAppUrl
      );
      initAutoUpdater(mainWin);

      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0 && baseAppUrl) {
          createMainWindow(baseAppUrl);
        }
      });
    })
    .catch((err) => {
      dialog.showErrorBox(
        'Peak Browser failed to start',
        String(err && err.stack ? err.stack : err)
      );
      app.quit();
    });
}

ipcMain.handle('peak:google-voice-click-mic', async (_event, webContentsId) => {
  if (typeof webContentsId !== 'number') return false;
  const wc = webContents.fromId(webContentsId);
  if (!wc || wc.isDestroyed()) return false;
  const win = BrowserWindow.fromWebContents(wc.hostWebContents || wc) || lastFocusedWindow;
  if (win && !win.isDestroyed()) {
    try { win.focus(); } catch {}
  }
  try { wc.focus(); } catch {}
  for (let attempt = 0; attempt < 30; attempt++) {
    if (wc.isDestroyed()) return false;
    try {
      const target = await wc.executeJavaScript(`(() => {
        const isVisible = (el) => {
          if (!el) return false;
          const r = el.getBoundingClientRect();
          const st = window.getComputedStyle(el);
          return r.width > 4 && r.height > 4 && st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity || 1) > 0.05;
        };
        const consent = Array.from(document.querySelectorAll('button, div[role="button"], input[type="submit"]')).find((el) => {
          if (!isVisible(el)) return false;
          const t = (el.textContent || el.value || '').trim().toLowerCase();
          return el.id === 'L2AGLb' || /accept all|i agree|reject all/.test(t);
        });
        if (consent) {
          const r = consent.getBoundingClientRect();
          return { kind: 'consent', x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }
        const candidates = Array.from(document.querySelectorAll('button, [role="button"], [aria-label], [data-tooltip], div, span'));
        let mic = null;
        for (const el of candidates) {
          if (!isVisible(el)) continue;
          const label = ((el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('data-tooltip') || '') + ' ' + (el.getAttribute('title') || '') + ' ' + (el.id || '')).toLowerCase();
          if (/voice|microphone|search by voice|mic/.test(label)) {
            const r = el.getBoundingClientRect();
            if (r.width >= 12 && r.width <= 90 && r.height >= 12 && r.height <= 90) {
              mic = el;
              break;
            }
          }
        }
        if (mic) {
          const r = mic.getBoundingClientRect();
          return { kind: 'mic', x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }
        return { kind: 'wait' };
      })()`, false);
      if (target && target.kind === 'consent') {
        const x = Math.round(target.x), y = Math.round(target.y);
        wc.sendInputEvent({ type: 'mouseMove', x, y });
        wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
        wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      if (target && target.kind === 'mic') {
        const x = Math.round(target.x), y = Math.round(target.y);
        wc.sendInputEvent({ type: 'mouseMove', x, y });
        wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
        wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
        return true;
      }
    } catch {
      // ignore until webview ready
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
});

// ---------- Local Reminders (zero telemetry) ----------
function remindersFilePath() {
  return path.join(app.getPath('userData'), 'peak-reminders.json');
}
function sanitizeReminders(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.text === 'string' && typeof r.at === 'number' && Number.isFinite(r.at))
    .map((r) => ({ id: String(r.id).slice(0, 80), text: String(r.text).slice(0, 300), at: Number(r.at), notified: Boolean(r.notified) }))
    .slice(0, 200);
}
let peakReminders = [];
try {
  peakReminders = sanitizeReminders(JSON.parse(fs.readFileSync(remindersFilePath(), 'utf8')));
} catch {
  peakReminders = [];
}
function saveReminders() {
  try { fs.writeFileSync(remindersFilePath(), JSON.stringify(peakReminders), 'utf8'); } catch {}
}
function broadcastReminders() {
  broadcastToWindows('peak:reminders-updated', peakReminders);
}
function checkDueReminders() {
  const nowMs = Date.now();
  let changed = false;
  for (const r of peakReminders) {
    if (!r.notified && r.at <= nowMs) {
      r.notified = true;
      changed = true;
      try {
        if (Notification.isSupported()) {
          const safeText = String(r.text).replace(/[<>&'"]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[ch]));
          const toastXml = '<toast duration="long" scenario="reminder"><visual><binding template="ToastGeneric"><text>Peak Reminder</text><text>' + safeText + '</text></binding></visual><actions><action content="Dismiss" arguments="dismiss" activationType="background"/></actions></toast>';
          const n = new Notification({ toastXml });
          n.on('failed', () => {
            try { new Notification({ title: 'Peak Reminder', body: r.text }).show(); } catch {}
          });
          n.on('click', () => {
            try {
              if (lastFocusedWindow && !lastFocusedWindow.isDestroyed()) {
                if (lastFocusedWindow.isMinimized()) lastFocusedWindow.restore();
                lastFocusedWindow.show();
                lastFocusedWindow.focus();
              }
            } catch {}
          });
          n.show();
        }
      } catch {}
    }
  }
  if (changed) {
    saveReminders();
    broadcastReminders();
  }
}
let reminderTimer = null;
ipcMain.handle('peak:reminders-get', () => peakReminders);
ipcMain.handle('peak:reminders-sync', (_event, raw) => {
  const prevById = new Map(peakReminders.map((r) => [r.id, r]));
  peakReminders = sanitizeReminders(raw).map((r) => {
    const prev = prevById.get(r.id);
    return { ...r, notified: Boolean((prev && prev.notified) || r.notified) };
  });
  saveReminders();
  broadcastReminders();
  return peakReminders;
});
app.whenReady().then(() => {
  if (!reminderTimer) reminderTimer = setInterval(checkDueReminders, 10000);
  setTimeout(checkDueReminders, 2000);
});

app.on('window-all-closed', () => {
  if (localServer) {
    localServer.close();
    localServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
