import React, { useState } from 'react';
import {
  X,
  ArrowLeftRight,
  RotateCw,
  ExternalLink,
  Lock,
  Shield,
} from 'lucide-react';
import { INTERNAL_PAGES, isInternalUrl } from '../data/defaults';
import { extractDomain } from '../utils/bookmarks';

interface SplitViewPaneProps {
  url: string;
  partition?: string;
  onChangeUrl: (url: string) => void;
  onSwap: () => void;
  onClose: () => void;
  renderInternal?: (url: string) => React.ReactNode | null;
}

const QUICK_DESTINATIONS = [
  { label: 'Finance Copilot', url: 'https://finance.floresops.com/' },
  { label: 'FloresOps', url: 'https://floresops.com/' },
  ...INTERNAL_PAGES.filter((p) => p.url !== 'peak://newtab').map((p) => ({
    label: p.title,
    url: p.url,
  })),
];

export function SplitViewPane({
  url,
  partition = 'persist:standard',
  onChangeUrl,
  onSwap,
  onClose,
  renderInternal,
}: SplitViewPaneProps) {
  const [draft, setDraft] = useState(url);
  const [reloadKey, setReloadKey] = useState(0);
  const isElectron =
    typeof window !== 'undefined' && Boolean(window.peakDesktop?.isElectron);

  React.useEffect(() => {
    setDraft(url);
  }, [url]);

  const commit = (next: string) => {
    const trimmed = next.trim();
    if (!trimmed) return;
    let target = trimmed;
    if (isInternalUrl(trimmed) || /^https?:\/\//i.test(trimmed)) {
      target = trimmed;
    } else if (/^[^\s]+\.[^\s]{2,}$/.test(trimmed)) {
      target = `https://${trimmed}`;
    } else {
      target = `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
    }
    setDraft(target);
    onChangeUrl(target);
  };

  const internalContent = renderInternal ? renderInternal(url) : null;
  const domain = extractDomain(url);

  return (
    <section
      aria-label="Split view secondary pane"
      className="flex-1 min-w-0 min-h-0 flex flex-col border-t lg:border-t-0 lg:border-l border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] overflow-hidden"
    >
      {/* Compact Split Toolbar */}
      <div className="px-2.5 py-1.5 bg-[var(--vesper-chrome)] border-b border-[var(--vesper-border)] flex items-center gap-1.5 shrink-0">
        <span className="text-[11px] font-semibold text-[var(--vesper-text-muted)] px-1 whitespace-nowrap shrink-0">
          Split
        </span>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            commit(draft);
          }}
          className="relative flex-1 min-w-0"
        >
          <Lock className="w-3 h-3 text-[var(--vesper-success)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="Split pane URL"
            placeholder="URL or peak://bookmarks"
            className="w-full pl-6 pr-2 py-1 text-[11px] font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
          />
        </form>

        <select
          aria-label="Quick switch split pane destination"
          value=""
          onChange={(e) => {
            if (e.target.value) commit(e.target.value);
          }}
          className="hidden sm:block px-1.5 py-1 text-[11px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text-muted)] cursor-pointer max-w-[110px]"
        >
          <option value="">Quick…</option>
          {QUICK_DESTINATIONS.map((d) => (
            <option key={d.url} value={d.url}>
              {d.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={onSwap}
          title="Swap left and right panes"
          aria-label="Swap left and right panes"
          className="p-1 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] cursor-pointer shrink-0"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
        </button>

        {!isInternalUrl(url) && (
          <>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              title="Reload split pane"
              aria-label="Reload split pane"
              className="p-1 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] cursor-pointer shrink-0"
            >
              <RotateCw className="w-3 h-3" />
            </button>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              title={`Open ${domain} externally`}
              aria-label={`Open ${domain} externally`}
              className="p-1 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-accent)] shrink-0"
            >
              <ExternalLink className="w-3 h-3" />
            </a>
          </>
        )}

        <button
          type="button"
          onClick={onClose}
          title="Close split view"
          aria-label="Close split view"
          className="p-1 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Split Pane Body */}
      {internalContent ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {internalContent}
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col bg-[var(--vesper-surface)]">
          {!isElectron && (
            <div className="px-3 py-1.5 border-b border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[11px] text-[var(--vesper-text-muted)] flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 truncate">
                <Shield className="w-3 h-3 text-[var(--vesper-success)] shrink-0" />
                Side-by-side frame · {domain}
              </span>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--vesper-accent)] hover:underline whitespace-nowrap shrink-0"
              >
                Open externally
              </a>
            </div>
          )}
          {isElectron ? (
            React.createElement('webview', {
              key: `${url}-${partition}-${reloadKey}`,
              src: url,
              partition,
              allowpopups: 'true',
              style: { width: '100%', height: '100%', flex: '1 1 auto' },
            })
          ) : (
            <iframe
              key={`${url}-${reloadKey}`}
              src={url}
              title={`Peak split pane for ${domain}`}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              referrerPolicy="no-referrer"
              className="flex-1 w-full h-full border-0 bg-white"
            />
          )}
        </div>
      )}
    </section>
  );
}
