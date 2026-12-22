import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, AlertCircle } from 'lucide-react';
import type { ProfileId, ShieldSettings } from '../../types/browser';
import type { ReaderArticle } from '../ReaderModeOverlay';
import { extractDomain } from '../../utils/bookmarks';

interface WebviewLike extends HTMLElement {
  getURL?: () => string;
  loadURL?: (url: string) => Promise<void> | void;
  setZoomFactor?: (factor: number) => void;
  setAudioMuted?: (muted: boolean) => void;
  isCurrentlyAudible?: () => boolean;
  executeJavaScript?: (code: string, userGesture?: boolean) => Promise<unknown>;
  findInPage?: (text: string, options?: { forward?: boolean; findNext?: boolean }) => number;
  stopFindInPage?: (action: 'clearSelection' | 'keepSelection' | 'activateSelection') => void;
}

interface FindRequest {
  query: string;
  forward: boolean;
  seq: number;
  active: boolean;
}

export interface VaultFillRequest {
  seq: number;
  expectedOrigin: string;
  username: string;
  password: string;
}

export interface CapturedLoginPayload {
  origin: string;
  domain: string;
  username: string;
  password: string;
}

interface WebViewportProps {
  tabId: string;
  url: string;
  reloadKey: number;
  profileId?: ProfileId;
  isPrivate?: boolean;
  shield: ShieldSettings;
  isBookmarked: boolean;
  zoomFactor?: number;
  isActive?: boolean;
  muted?: boolean;
  pauseHiddenVideos?: boolean;
  onAudibleChange?: (tabId: string, audible: boolean) => void;
  readerRequestSeq?: number;
  onReaderExtracted?: (article: ReaderArticle | null, error: string | null) => void;
  vaultFillRequest?: VaultFillRequest | null;
  onVaultFillResult?: (ok: boolean, message: string) => void;
  onLoginCaptured?: (payload: CapturedLoginPayload) => void;
  findRequest?: FindRequest | null;
  onFoundInPage?: (activeMatch: number, totalMatches: number) => void;
  onToggleBookmark: () => void;
  onWebviewUpdate?: (
    tabId: string,
    patch: { url?: string; title?: string; favicon?: string }
  ) => void;
}

const KNOWN_FRAME_BLOCKED_DOMAINS = [
  'youtube.com',
  'youtu.be',
  'google.com',
  'gmail.com',
  'facebook.com',
  'messenger.com',
  'instagram.com',
  'x.com',
  'twitter.com',
  'threads.net',
  'linkedin.com',
  'github.com',
  'reddit.com',
  'netflix.com',
  'proton.me',
  'tiktok.com',
  'discord.com',
  'twitch.tv',
  'spotify.com',
  'amazon.com',
  'microsoft.com',
  'apple.com',
  'chatgpt.com',
  'openai.com',
];

function getYouTubeEmbedUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.replace(/^(www|m)\./, '').toLowerCase();
    let id = '';
    if (host === 'youtu.be') {
      id = parsed.pathname.slice(1).split('/')[0];
    } else if (host === 'youtube.com') {
      if (parsed.pathname === '/watch') {
        id = parsed.searchParams.get('v') ?? '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        id = parsed.pathname.split('/')[2] ?? '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        id = parsed.pathname.split('/')[2] ?? '';
      }
    }
    if (id && /^[a-zA-Z0-9_-]{6,}$/.test(id)) {
      return `https://www.youtube-nocookie.com/embed/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

function isKnownFrameBlocked(domain: string): boolean {
  const lower = domain.toLowerCase();
  return KNOWN_FRAME_BLOCKED_DOMAINS.some(
    (blocked) => lower === blocked || lower.endsWith(`.${blocked}`)
  );
}

// Gmail injects a hidden contacts hovercard iframe that navigates in-page to this URL.
// Electron fires did-navigate-in-page for subframes too, so ignore it before it hijacks the tab URL.
function isBlockedGoogleHovercardUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname === 'contacts.google.com' && parsed.pathname.includes('/widget/hovercard');
  } catch {
    return false;
  }
}

export function WebViewport({
  tabId,
  url,
  reloadKey,
  profileId = 'standard',
  isPrivate = false,
  shield,
  isBookmarked,
  zoomFactor = 1,
  isActive = true,
  muted = false,
  pauseHiddenVideos = false,
  onAudibleChange,
  readerRequestSeq = 0,
  onReaderExtracted,
  vaultFillRequest = null,
  onVaultFillResult,
  onLoginCaptured,
  findRequest = null,
  onFoundInPage,
  onToggleBookmark,
  onWebviewUpdate,
}: WebViewportProps) {
  const isElectron =
    typeof window !== 'undefined' && Boolean(window.peakDesktop?.isElectron);
  const partition = isPrivate
    ? 'incognito'
    : profileId === 'work'
    ? 'persist:work'
    : 'persist:standard';

  const domain = extractDomain(url);
  const ytEmbedUrl = useMemo(() => getYouTubeEmbedUrl(url), [url]);
  const frameBlocked = useMemo(
    () => !isElectron && !ytEmbedUrl && isKnownFrameBlocked(domain),
    [isElectron, domain, ytEmbedUrl]
  );

  const [viewMode, setViewMode] = useState<'frame' | 'reader'>(() =>
    frameBlocked ? 'reader' : 'frame'
  );
  const webviewRef = useRef<WebviewLike | null>(null);
  const initialSrcRef = useRef(url);
  const lastReportedUrlRef = useRef(url);
  const prevTabKeyRef = useRef(`${tabId}-${partition}-${reloadKey}`);
  const prevActiveRef = useRef(isActive);

  // When switching tabs or forcing a reload, update initialSrc for the fresh <webview>
  const webviewKey = `${tabId}-${partition}-${reloadKey}`;
  if (prevTabKeyRef.current !== webviewKey) {
    prevTabKeyRef.current = webviewKey;
    initialSrcRef.current = url;
    lastReportedUrlRef.current = url;
  }

  useEffect(() => {
    setViewMode(frameBlocked ? 'reader' : 'frame');
  }, [url, frameBlocked]);

  // If the user explicitly typed a new URL or hit Back/Forward, navigate the existing webview
  useEffect(() => {
    if (!isElectron || !webviewRef.current) return;
    if (url !== lastReportedUrlRef.current && typeof webviewRef.current.loadURL === 'function') {
      lastReportedUrlRef.current = url;
      if (isBlockedGoogleHovercardUrl(url)) return;
      try {
        void webviewRef.current.loadURL(url);
      } catch {
        // ignore if webview not yet ready
      }
    }
  }, [isElectron, url]);

  // Listen to real navigation, title, and favicon changes inside the desktop <webview>
  useEffect(() => {
    const el = webviewRef.current;
    if (!isElectron || !el || !onWebviewUpdate) return;

    const handleNav = (event: Event) => {
      const navEvent = event as Event & { url?: string; isMainFrame?: boolean };
      // Ignore in-page navigations from subframes (e.g. Gmail contacts hovercard iframe).
      if (navEvent.isMainFrame === false) return;
      const nextUrl = navEvent.url;
      if (nextUrl && /^https?:\/\//i.test(nextUrl)) {
        if (isBlockedGoogleHovercardUrl(nextUrl)) return;
        lastReportedUrlRef.current = nextUrl;
        onWebviewUpdate(tabId, { url: nextUrl });
      }
    };
    const handleTitle = (event: Event) => {
      const nextTitle = (event as Event & { title?: string }).title;
      if (nextTitle) {
        onWebviewUpdate(tabId, { title: nextTitle });
      }
    };
    const handleFavicon = (event: Event) => {
      const favicons = (event as Event & { favicons?: string[] }).favicons;
      if (favicons && favicons[0] && /^https?:\/\//i.test(favicons[0])) {
        onWebviewUpdate(tabId, { favicon: favicons[0] });
      }
    };
    const handleFound = (event: Event) => {
      const result = (
        event as Event & { result?: { activeMatchOrdinal?: number; matches?: number } }
      ).result;
      if (result && onFoundInPage) {
        onFoundInPage(result.activeMatchOrdinal ?? 0, result.matches ?? 0);
      }
    };
    const syncAudible = () => {
      if (!onAudibleChange) return;
      try {
        if (typeof el.isCurrentlyAudible === 'function') {
          onAudibleChange(tabId, Boolean(el.isCurrentlyAudible()));
        }
      } catch {
        // ignore if webview not yet ready
      }
    };
    const handleMediaStart = () => {
      if (onAudibleChange) {
        onAudibleChange(tabId, true);
        window.setTimeout(syncAudible, 350);
      }
    };
    const handleMediaPause = () => {
      window.setTimeout(syncAudible, 150);
    };
    const handleReady = () => {
      try {
        el.setZoomFactor?.(zoomFactor);
        el.setAudioMuted?.(Boolean(muted));
      } catch {
        // ignore
      }
      syncAudible();
    };

    el.addEventListener('did-navigate', handleNav);
    el.addEventListener('did-navigate-in-page', handleNav);
    el.addEventListener('page-title-updated', handleTitle);
    el.addEventListener('page-favicon-updated', handleFavicon);
    el.addEventListener('found-in-page', handleFound);
    el.addEventListener('media-started-playing', handleMediaStart);
    el.addEventListener('media-paused', handleMediaPause);
    el.addEventListener('dom-ready', handleReady);
    const audibleTimer = onAudibleChange ? window.setInterval(syncAudible, 2500) : 0;
    return () => {
      if (audibleTimer) window.clearInterval(audibleTimer);
      el.removeEventListener('did-navigate', handleNav);
      el.removeEventListener('did-navigate-in-page', handleNav);
      el.removeEventListener('page-title-updated', handleTitle);
      el.removeEventListener('page-favicon-updated', handleFavicon);
      el.removeEventListener('found-in-page', handleFound);
      el.removeEventListener('media-started-playing', handleMediaStart);
      el.removeEventListener('media-paused', handleMediaPause);
      el.removeEventListener('dom-ready', handleReady);
    };
  }, [isElectron, tabId, webviewKey, onWebviewUpdate, onFoundInPage, onAudibleChange, zoomFactor, muted]);

  // Apply mute state to Electron webview
  useEffect(() => {
    const el = webviewRef.current;
    if (!isElectron || !el || typeof el.setAudioMuted !== 'function') return;
    try {
      el.setAudioMuted(Boolean(muted));
    } catch {
      // ignore if webview not ready
    }
  }, [isElectron, muted, webviewKey]);

  // Optional: pause playing <video> elements when switching away from this tab
  useEffect(() => {
    const wasActive = prevActiveRef.current;
    prevActiveRef.current = isActive;
    if (!isElectron || !pauseHiddenVideos || !wasActive || isActive) return;
    const el = webviewRef.current;
    if (!el || typeof el.executeJavaScript !== 'function') return;
    el.executeJavaScript(
      `document.querySelectorAll('video').forEach((v) => { try { if (!v.paused) v.pause(); } catch {} });`,
      false
    ).catch(() => {});
  }, [isElectron, pauseHiddenVideos, isActive]);

  // Apply real zoom factor to Electron webview whenever user adjusts zoom
  useEffect(() => {
    const el = webviewRef.current;
    if (!isElectron || !el || typeof el.setZoomFactor !== 'function') return;
    try {
      el.setZoomFactor(zoomFactor);
    } catch {
      // ignore if webview not yet attached
    }
  }, [isElectron, zoomFactor, webviewKey]);

  // Trigger real Electron findInPage / stopFindInPage (active tab only)
  useEffect(() => {
    const el = webviewRef.current;
    if (!isElectron || !el || !findRequest || !isActive) return;
    try {
      if (!findRequest.active || !findRequest.query.trim()) {
        if (typeof el.stopFindInPage === 'function') {
          el.stopFindInPage('clearSelection');
        }
        onFoundInPage?.(0, 0);
      } else if (typeof el.findInPage === 'function') {
        el.findInPage(findRequest.query, {
          forward: findRequest.forward,
          findNext: findRequest.seq > 0,
        });
      }
    } catch {
      // ignore if webview not ready
    }
  }, [isElectron, findRequest, isActive, webviewKey, onFoundInPage]);

  // Extract clean plain-text blocks for distraction-free Reader Mode
  useEffect(() => {
    if (!isActive || !readerRequestSeq || !onReaderExtracted) return;
    if (!isElectron) {
      onReaderExtracted(
        null,
        'Reader Mode works inside Peak Desktop (.exe) where pages load natively.'
      );
      return;
    }
    const el = webviewRef.current;
    if (!el || typeof el.executeJavaScript !== 'function') {
      onReaderExtracted(null, 'This page is not ready for Reader Mode yet.');
      return;
    }
    const extractor = `(() => {
      const root =
        document.querySelector('article') ||
        document.querySelector('main') ||
        document.querySelector('[role="main"]') ||
        document.body;
      if (!root) return null;
      const blocks = [];
      const seen = new Set();
      const els = root.querySelectorAll('h2, h3, p, blockquote, li');
      for (const node of els) {
        if (node.closest('nav, header, footer, aside, form, [aria-hidden="true"]')) continue;
        const tag = node.tagName.toLowerCase();
        const text = (node.innerText || node.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text) continue;
        if (tag === 'p' && text.length < 30) continue;
        if (tag === 'li' && text.length < 18) continue;
        if (seen.has(text)) continue;
        seen.add(text);
        blocks.push({ type: tag, text: text.slice(0, 4000) });
        if (blocks.length >= 250) break;
      }
      const words = blocks.reduce((sum, b) => sum + b.text.split(/\s+/).length, 0);
      if (words < 40) return null;
      const titleEl = document.querySelector('h1');
      const metaSite = document.querySelector('meta[property="og:site_name"]');
      const metaAuthor = document.querySelector('meta[name="author"]');
      return {
        title: (titleEl?.innerText || document.title || location.hostname).trim().slice(0, 200),
        byline: (metaAuthor?.getAttribute('content') || '').trim().slice(0, 120),
        siteName: (metaSite?.getAttribute('content') || location.hostname.replace(/^www\./, '')).trim().slice(0, 80),
        url: location.href,
        wordCount: words,
        readMinutes: Math.max(1, Math.round(words / 220)),
        blocks,
      };
    })();`;
    el.executeJavaScript(extractor, false)
      .then((res) => {
        if (res && typeof res === 'object') {
          onReaderExtracted(res as ReaderArticle, null);
        } else {
          onReaderExtracted(
            null,
            'No main article text was detected on this page.'
          );
        }
      })
      .catch(() => {
        onReaderExtracted(null, 'Could not read this page right now.');
      });
  }, [isActive, readerRequestSeq, isElectron, onReaderExtracted]);

  // Origin-verified Vault password autofill (active tab only)
  useEffect(() => {
    if (!isActive || !vaultFillRequest || !vaultFillRequest.seq || !onVaultFillResult) return;
    if (!isElectron) {
      onVaultFillResult(false, 'Autofill works inside Peak Desktop (.exe).');
      return;
    }
    const el = webviewRef.current;
    if (!el || typeof el.executeJavaScript !== 'function') {
      onVaultFillResult(false, 'Page is not ready yet — try Copy buttons.');
      return;
    }
    try {
      const currentUrl = typeof el.getURL === 'function' ? el.getURL() : url;
      const currentOrigin = new URL(currentUrl).origin;
      if (currentOrigin !== vaultFillRequest.expectedOrigin) {
        onVaultFillResult(false, 'Site changed — autofill cancelled for safety.');
        return;
      }
    } catch {
      onVaultFillResult(false, 'Could not verify site origin — autofill cancelled.');
      return;
    }
    const userJson = JSON.stringify(vaultFillRequest.username);
    const passJson = JSON.stringify(vaultFillRequest.password);
    const filler = `(() => {
      const USER = ${userJson};
      const PASS = ${passJson};
      const isVisible = (node) => {
        if (!node) return false;
        const r = node.getBoundingClientRect();
        const st = window.getComputedStyle(node);
        return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none' && !node.disabled && !node.readOnly;
      };
      const setNative = (node, val) => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
        if (setter) setter.call(node, val);
        else node.value = val;
        node.dispatchEvent(new Event('input', { bubbles: true }));
        node.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const inputs = Array.from(document.querySelectorAll('input')).filter(isVisible);
      const pwInput = inputs.find((n) => (n.type || '').toLowerCase() === 'password');
      const scope = pwInput && pwInput.form ? Array.from(pwInput.form.querySelectorAll('input')).filter(isVisible) : inputs;
      const userCandidates = scope.filter((n) => {
        const t = (n.type || 'text').toLowerCase();
        if (!['text', 'email', 'tel', ''].includes(t)) return false;
        if (pwInput && n === pwInput) return false;
        return true;
      });
      const userInput = userCandidates.find((n) => {
        const hint = ((n.autocomplete || '') + ' ' + (n.name || '') + ' ' + (n.id || '') + ' ' + (n.placeholder || '')).toLowerCase();
        return /email|user|login|account|identifier|phone/.test(hint);
      }) || (pwInput ? userCandidates[userCandidates.length - 1] : null) || userCandidates[0] || null;
      let filledUser = false;
      let filledPass = false;
      if (USER && userInput) { setNative(userInput, USER); filledUser = true; }
      if (PASS && pwInput) { setNative(pwInput, PASS); filledPass = true; }
      return { filledUser, filledPass };
    })()`;
    el.executeJavaScript(filler, true)
      .then((res) => {
        const r = (res && typeof res === 'object' ? res : {}) as { filledUser?: boolean; filledPass?: boolean };
        if (r.filledUser && r.filledPass) {
          onVaultFillResult(true, 'Filled username and password.');
        } else if (r.filledPass) {
          onVaultFillResult(true, 'Filled password field.');
        } else if (r.filledUser) {
          onVaultFillResult(true, 'Filled username/email — continue to the password step.');
        } else {
          onVaultFillResult(false, 'No login box detected on this page — use Copy buttons.');
        }
      })
      .catch(() => {
        onVaultFillResult(false, 'Could not autofill this page — use Copy buttons.');
      });
  }, [isActive, vaultFillRequest, isElectron, url, onVaultFillResult]);

  // Auto-detect submitted email/password forms so Peak can prompt to save in Vault (never in Private mode)
  const loginNonceRef = useRef<string>('');
  useEffect(() => {
    if (!isElectron || isPrivate || !onLoginCaptured) return;
    const el = webviewRef.current;
    if (!el) return;
    if (!loginNonceRef.current) {
      const bytes = new Uint8Array(12);
      crypto.getRandomValues(bytes);
      loginNonceRef.current =
        '__PK_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') + ':';
    }
    const nonce = loginNonceRef.current;

    const injectWatcher = () => {
      if (typeof el.executeJavaScript !== 'function') return;
      try {
        const currentUrl = typeof el.getURL === 'function' ? el.getURL() : url;
        if (!/^https?:\/\//i.test(currentUrl)) return;
      } catch {
        return;
      }
      const nonceJson = JSON.stringify(nonce);
      const watcher = `(() => {
        try {
          if (window.__peakLoginWatcher) return;
          window.__peakLoginWatcher = true;
          const NONCE = ${nonceJson};
          const emitDebug = (console && typeof console.debug === 'function')
            ? console.debug.bind(console)
            : (console && typeof console.log === 'function' ? console.log.bind(console) : null);
          if (!emitDebug) return;
          let lastUser = '';
          let lastPass = '';
          let lastEmitKey = '';
          let lastEmitAt = 0;
          const looksLikeUser = (n) => {
            if (!n || n.tagName !== 'INPUT') return false;
            const t = (n.type || 'text').toLowerCase();
            if (t === 'email') return true;
            if (!['text', 'tel', ''].includes(t)) return false;
            const hint = ((n.autocomplete || '') + ' ' + (n.name || '') + ' ' + (n.id || '') + ' ' + (n.placeholder || '')).toLowerCase();
            return /email|user|login|account|identifier|phone/.test(hint);
          };
          const trackInput = (e) => {
            const target = e.target;
            if (!target || target.tagName !== 'INPUT') return;
            const t = (target.type || 'text').toLowerCase();
            if (t === 'password') {
              if (target.value && target.value.length <= 256) lastPass = target.value;
            } else if (looksLikeUser(target)) {
              const val = (target.value || '').trim();
              if (val && val.length <= 200) lastUser = val;
            }
          };
          document.addEventListener('input', trackInput, true);
          document.addEventListener('change', trackInput, true);
          const tryCapture = (root) => {
            const scope = root && root.querySelectorAll ? root : document;
            const pws = Array.from(scope.querySelectorAll('input[type="password"]'));
            const pw = pws.find((n) => n.value && n.value.length > 0 && n.value.length <= 256);
            const p = (pw && pw.value) || lastPass;
            if (!p || p.length > 256) return;
            const formScope = pw && pw.form
              ? Array.from(pw.form.querySelectorAll('input'))
              : Array.from(document.querySelectorAll('input'));
            const userNode = formScope.find((n) => n !== pw && looksLikeUser(n) && (n.value || '').trim());
            const fallbackUser = formScope.find((n) => n !== pw && ['text', 'email', ''].includes((n.type || 'text').toLowerCase()) && (n.value || '').trim());
            const u = ((userNode && userNode.value) || (fallbackUser && fallbackUser.value) || lastUser || '').trim().slice(0, 200);
            const key = JSON.stringify([u, p]);
            const now = Date.now();
            if (key === lastEmitKey && now - lastEmitAt < 2500) return;
            lastEmitKey = key;
            lastEmitAt = now;
            lastPass = '';
            emitDebug(NONCE + JSON.stringify({ u, p }));
          };
          document.addEventListener('submit', (e) => {
            try { tryCapture(e.target); } catch {}
          }, true);
          document.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.target && (e.target.type || '').toLowerCase() === 'password') {
              try { tryCapture(e.target.form || document); } catch {}
            }
          }, true);
          document.addEventListener('click', (e) => {
            const btn = e.target && e.target.closest ? e.target.closest('button, input[type="submit"], [role="button"]') : null;
            if (!btn) return;
            const hint = ((btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('title') || '') + ' ' + (btn.textContent || '')).toLowerCase();
            if (/show|hide|reveal|toggle|visibility|eye|cancel|close/.test(hint)) return;
            const isSubmit = (btn.type || '').toLowerCase() === 'submit' || /sign\\s*in|log\\s*in|login|submit|continue|next/.test(hint);
            if (!isSubmit) return;
            try { tryCapture(btn.form || document); } catch {}
          }, true);
        } catch {}
      })()`;
      el.executeJavaScript(watcher, false).catch(() => {});
    };

    const handleConsole = (ev: Event) => {
      const msg = (ev as Event & { message?: string }).message;
      if (typeof msg !== 'string' || !msg.startsWith(nonce)) return;
      try {
        const parsed = JSON.parse(msg.slice(nonce.length)) as { u?: unknown; p?: unknown };
        const password = typeof parsed.p === 'string' ? parsed.p : '';
        const username = typeof parsed.u === 'string' ? parsed.u.trim() : '';
        if (!password || password.length > 256) return;
        const rawUrl = typeof el.getURL === 'function' ? el.getURL() : url;
        const u = new URL(rawUrl);
        if (u.protocol !== 'https:' && u.protocol !== 'http:') return;
        const domain = u.hostname.toLowerCase().replace(/^www\./, '');
        if (!domain) return;
        onLoginCaptured({
          origin: u.origin,
          domain,
          username: username.slice(0, 200),
          password,
        });
      } catch {
        // ignore malformed message
      }
    };

    el.addEventListener('dom-ready', injectWatcher);
    el.addEventListener('console-message', handleConsole);
    return () => {
      el.removeEventListener('dom-ready', injectWatcher);
      el.removeEventListener('console-message', handleConsole);
    };
  }, [isElectron, isPrivate, webviewKey, url, onLoginCaptured]);

  // Tabs hidden with display:none can lose mouse/keyboard focus when shown again.
  // Nudge layout and give the page focus whenever this tab becomes active.
  useEffect(() => {
    if (!isElectron || !isActive) return;
    const el = webviewRef.current as (WebviewLike & { focus?: () => void }) | null;
    if (!el) return;
    const t = window.setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
      try {
        el.focus?.();
      } catch {
        // ignore
      }
    }, 60);
    return () => window.clearTimeout(t);
  }, [isElectron, isActive]);

  const frameSrc = !isElectron && ytEmbedUrl ? ytEmbedUrl : url;

  return (
    <div
      className={
        isActive
          ? 'flex-1 min-h-0 flex flex-col bg-[var(--vesper-canvas)] overflow-hidden'
          : 'hidden'
      }
    >
      {/* Tiny note shown only in web preview (never on Peak Desktop) */}
      {!isElectron && (
        <div className="px-3 py-1 border-b border-[var(--vesper-border)] bg-[var(--vesper-chrome)] flex items-center justify-between gap-3 text-[11px] text-[var(--vesper-text-muted)] shrink-0">
          <span className="truncate">
            {ytEmbedUrl
              ? 'Web preview · Playing via youtube-nocookie.com'
              : `${domain} · Some sites block web embeds`}
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'frame' ? 'reader' : 'frame')}
              className="hover:text-[var(--vesper-text)] underline-offset-2 hover:underline cursor-pointer whitespace-nowrap"
            >
              {viewMode === 'frame' ? 'Summary' : 'Try Frame'}
            </button>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--vesper-accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              Open
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      )}

      {/* Viewport */}
      {viewMode === 'frame' ? (
        isElectron ? (
          <div className="relative flex-1 min-h-0 flex flex-col bg-white">
            {React.createElement('webview', {
              key: webviewKey,
              ref: webviewRef,
              src: initialSrcRef.current,
              partition,
              allowpopups: 'true',
              style: { width: '100%', height: '100%', flex: '1 1 auto' },
            })}
          </div>
        ) : (
          <div className="relative flex-1 min-h-0 flex flex-col bg-[var(--vesper-surface)]">
            <iframe
              key={`${frameSrc}-${reloadKey}`}
              src={frameSrc}
              title={`Peak tab for ${domain}`}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              referrerPolicy="no-referrer"
              className="flex-1 w-full h-full border-0 bg-white"
            />
          </div>
        )
      ) : (
        <div className="flex-1 overflow-y-auto vesper-scroll p-6 sm:p-10">
          <div className="max-w-2xl mx-auto space-y-6">
            {frameBlocked && (
              <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-warning)]/40 bg-[var(--vesper-surface)] p-4 flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-[var(--vesper-warning)] shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs leading-relaxed">
                  <p className="font-semibold text-[var(--vesper-text)]">
                    {domain} blocks loading inside web apps
                  </p>
                  <p className="text-[var(--vesper-text-muted)]">
                    Websites like YouTube, Google, Facebook, and GitHub send an <code className="font-mono">X-Frame-Options</code> header that prevents any website from embedding them inside a frame.
                    {domain.includes('youtube.com') || domain.includes('youtu.be')
                      ? ' Paste a specific YouTube video link (/watch?v=... or youtu.be/...) to play it right inside Peak, or open the full site externally.'
                      : ' To browse every site natively inside Peak with no frame blocking, Peak must be packaged as a native desktop app (Electron or Tauri).'}
                  </p>
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-mono text-[var(--vesper-text-subtle)]">
                {url}
              </p>
              <h1 className="font-display font-semibold text-2xl text-[var(--vesper-text)] mt-1">
                {domain}
              </h1>
              <p className="text-sm text-[var(--vesper-text-muted)] mt-2 leading-relaxed">
                You are inspecting this destination inside Peak&apos;s privacy-isolated summary mode. No third-party scripts or cookies are loaded while you review shield rules or decide whether to open the site externally.
              </p>
            </div>

            <div className="border-t border-[var(--vesper-border)] pt-5 space-y-3">
              <h2 className="font-display font-semibold text-sm">
                Shield Settings (Desktop App)
              </h2>
              {shield.enabled ? (
                <ul className="divide-y divide-[var(--vesper-border)] border border-[var(--vesper-border)] rounded-[var(--vesper-radius)] bg-[var(--vesper-surface)]">
                  {[
                    {
                      label: 'Ad & Tracker Blocklist',
                      desc: 'Blocks requests to 28 ad and tracker networks without blocking main site navigation.',
                      on: shield.enabled,
                    },
                    {
                      label: 'YouTube Ad Hiding & Auto-Skip',
                      desc: 'Hides sponsored feed cards and skips video ads with a 2.5s safety fallback.',
                      on: shield.youtubeSkipEnabled,
                    },
                    {
                      label: 'Encrypted DNS (DoH)',
                      desc: 'Routes DNS lookups over HTTPS via Cloudflare DNS when enabled.',
                      on: shield.dohEnabled,
                    },
                  ].map((item) => (
                    <li
                      key={item.label}
                      className="px-4 py-3 flex items-center justify-between gap-4 text-xs"
                    >
                      <div>
                        <p className="font-medium text-[var(--vesper-text)]">{item.label}</p>
                        <p className="text-[var(--vesper-text-muted)] mt-0.5">{item.desc}</p>
                      </div>
                      <span
                        className={`font-medium whitespace-nowrap shrink-0 ${
                          item.on ? 'text-[var(--vesper-success)]' : 'text-[var(--vesper-text-subtle)]'
                        }`}
                      >
                        {item.on ? 'On' : 'Off'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[var(--vesper-text-muted)]">
                  Peak Shield is currently paused. Re-enable it in the toolbar to filter ads and trackers.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] inline-flex items-center gap-1.5"
              >
                Launch {domain} in new browser tab
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setViewMode('frame')}
                className="px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
              >
                Try Frame anyway
              </button>
              <button
                type="button"
                onClick={onToggleBookmark}
                className="px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
              >
                {isBookmarked ? 'Remove from bookmarks' : 'Save to bookmarks'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
