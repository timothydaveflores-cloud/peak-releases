import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Volume2, VolumeX, Moon, Pin, Sun } from 'lucide-react';
import type { BrowserTab } from '../types/browser';
import { isInternalUrl } from '../data/defaults';
import { extractDomain } from '../utils/bookmarks';

interface TabSearchModalProps {
  open: boolean;
  tabs: BrowserTab[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onToggleTabMute: (id: string) => void;
  onClose: () => void;
}

export function TabSearchModal({
  open,
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onToggleTabMute,
  onClose,
}: TabSearchModalProps) {
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setHighlightIdx(0);
    const raf = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? tabs.filter(
          (t) =>
            (t.title || '').toLowerCase().includes(q) ||
            (t.url || '').toLowerCase().includes(q)
        )
      : tabs;
    // Active tab last when empty so typing/arrows jump to other tabs fast, or keep natural order
    return list;
  }, [tabs, query]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && filtered[highlightIdx]) {
      e.preventDefault();
      onSelectTab(filtered[highlightIdx].id);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/45 backdrop-blur-[2px] flex items-start justify-center pt-[10vh] px-4"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-label="Search open tabs"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-lg rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-2xl overflow-hidden flex flex-col max-h-[68dvh]"
      >
        <div className="px-3.5 py-2.5 border-b border-[var(--vesper-border)] flex items-center gap-2.5">
          <Search className="w-4 h-4 text-[var(--vesper-text-subtle)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search open tabs by title or site..."
            className="flex-1 bg-transparent text-sm text-[var(--vesper-text)] placeholder:text-[var(--vesper-text-subtle)] focus:outline-none"
          />
          <kbd className="hidden sm:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] text-[var(--vesper-text-subtle)]">
            Esc
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tab search"
            className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll divide-y divide-[var(--vesper-border)]/60">
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-[var(--vesper-text-muted)]">
              No open tabs match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((tab, idx) => {
              const isCurrent = tab.id === activeTabId;
              const isHighlighted = idx === highlightIdx;
              const domain = isInternalUrl(tab.url)
                ? 'Peak'
                : extractDomain(tab.url);
              return (
                <div
                  key={tab.id}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onClick={() => {
                    onSelectTab(tab.id);
                    onClose();
                  }}
                  className={`px-3.5 py-2.5 flex items-center gap-2.5 cursor-pointer transition-colors ${
                    isHighlighted
                      ? 'bg-[var(--vesper-accent-soft)]'
                      : 'hover:bg-[var(--vesper-surface-hover)]'
                  }`}
                >
                  {tab.favicon ? (
                    <img
                      src={tab.favicon}
                      alt=""
                      className="w-4 h-4 rounded-[3px] shrink-0 object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <span className="w-4 h-4 rounded-[3px] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] shrink-0" />
                  )}

                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[var(--vesper-text)] truncate flex items-center gap-1.5">
                      <span className="truncate">{tab.title || domain}</span>
                      {isCurrent && (
                        <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] text-[var(--vesper-accent)] shrink-0">
                          Current
                        </span>
                      )}
                      {tab.pinned && <Pin className="w-3 h-3 text-[var(--vesper-accent)] shrink-0" />}
                      {tab.keepAwake && !isInternalUrl(tab.url) && (
                        <Sun className="w-3 h-3 text-[var(--vesper-warning)] shrink-0" />
                      )}
                      {tab.sleeping && !isCurrent && (
                        <Moon className="w-3 h-3 text-[var(--vesper-success)] shrink-0" />
                      )}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--vesper-text-subtle)] truncate">
                      {domain}
                    </p>
                  </div>

                  {(tab.audible || tab.muted) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTabMute(tab.id);
                      }}
                      title={tab.muted ? 'Unmute tab' : 'Mute tab'}
                      className={`p-1 rounded hover:bg-[var(--vesper-surface)] shrink-0 cursor-pointer ${
                        tab.muted ? 'text-[var(--vesper-warning)]' : 'text-[var(--vesper-accent)]'
                      }`}
                    >
                      {tab.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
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
                      className="p-1 rounded text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] hover:bg-[var(--vesper-surface)] shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="px-3.5 py-2 border-t border-[var(--vesper-border)] bg-[var(--vesper-canvas)]/70 flex items-center justify-between text-[11px] text-[var(--vesper-text-subtle)]">
          <span>{tabs.length} open tab{tabs.length === 1 ? '' : 's'}</span>
          <span className="font-mono">Ctrl+Shift+A · ↑↓ Enter</span>
        </div>
      </div>
    </div>
  );
}
