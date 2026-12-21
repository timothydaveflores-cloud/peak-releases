import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, AlertCircle } from 'lucide-react';
import type { ProfileId, ShieldSettings } from '../../types/browser';
import type { ReaderArticle } from '../ReaderModeOverlay';
import { extractDomain } from '../../utils/bookmarks';

interface WebviewLike extends HTMLElement {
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
      const nextUrl = (event as Event & { url?: string }).url;
      if (nextUrl && /^https?:\/\//i.test(nextUrl)) {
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
