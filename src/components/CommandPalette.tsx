import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, CornerDownLeft } from 'lucide-react';

export interface PaletteItem {
  id: string;
  group: 'Actions' | 'Tabs' | 'Pages' | 'Bookmarks' | 'History';
  label: string;
  hint?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  items: PaletteItem[];
  onClose: () => void;
  onSearchWeb: (query: string) => void;
}

const GROUP_ORDER: Record<PaletteItem['group'], number> = {
  Actions: 0,
  Tabs: 1,
  Pages: 2,
  Bookmarks: 3,
  History: 4,
};

function scoreItem(item: PaletteItem, tokens: string[]): number {
  const label = item.label.toLowerCase();
  const hint = (item.hint ?? '').toLowerCase();
  let total = 0;
  for (const t of tokens) {
    if (label.startsWith(t)) total += 4;
    else if (label.includes(t)) total += 3;
    else if (hint.includes(t)) total += 1;
    else return -1;
  }
  return total;
}

export function CommandPalette({ open, items, onClose, onSearchWeb }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const results = useMemo(() => {
    if (!open) return [];
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
      const actions = items.filter((i) => i.group === 'Actions');
      const tabs = items.filter((i) => i.group === 'Tabs').slice(0, 8);
      return [...actions, ...tabs];
    }
    return items
      .map((item) => ({ item, score: scoreItem(item, tokens) }))
      .filter((r) => r.score >= 0)
      .sort(
        (a, b) =>
          b.score - a.score || GROUP_ORDER[a.item.group] - GROUP_ORDER[b.item.group]
      )
      .slice(0, 40)
      .map((r) => r.item);
  }, [open, items, query]);

  useEffect(() => {
    setIndex(0);
  }, [query]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${index}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  if (!open) return null;

  const hasSearchRow = query.trim().length > 0;
  const total = results.length + (hasSearchRow ? 1 : 0);

  const runAt = (i: number) => {
    onClose();
    if (i < results.length) results[i].run();
    else if (hasSearchRow) onSearchWeb(query.trim());
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] bg-black/40"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-label="Command palette"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-[min(640px,92vw)] rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--vesper-border)]">
          <Search className="w-4 h-4 text-[var(--vesper-text-subtle)] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setIndex((i) => Math.min(i + 1, Math.max(0, total - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                if (total > 0) runAt(index);
              }
            }}
            placeholder="Search tabs, bookmarks, history, pages and actions"
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-[var(--vesper-text-subtle)]"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded border border-[var(--vesper-border)] text-[var(--vesper-text-subtle)]">
            Esc
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[52vh] overflow-y-auto vesper-scroll py-1">
          {results.map((item, i) => (
            <button
              key={item.id}
              type="button"
              data-idx={i}
              onMouseEnter={() => setIndex(i)}
              onClick={() => runAt(i)}
              className={`w-full px-4 py-2 flex items-center justify-between gap-3 text-left cursor-pointer ${
                i === index ? 'bg-[var(--vesper-accent-soft)]' : ''
              }`}
            >
              <div className="min-w-0">
                <p className="text-[13px] truncate">{item.label}</p>
                {item.hint && (
                  <p className="text-[11px] text-[var(--vesper-text-subtle)] truncate">{item.hint}</p>
                )}
              </div>
              <span className="text-[10px] uppercase tracking-wide text-[var(--vesper-text-subtle)] shrink-0">
                {item.group}
              </span>
            </button>
          ))}
          {hasSearchRow && (
            <button
              type="button"
              data-idx={results.length}
              onMouseEnter={() => setIndex(results.length)}
              onClick={() => runAt(results.length)}
              className={`w-full px-4 py-2 flex items-center justify-between gap-3 text-left cursor-pointer ${
                index === results.length ? 'bg-[var(--vesper-accent-soft)]' : ''
              }`}
            >
              <p className="text-[13px] truncate">Search Google for “{query.trim()}”</p>
              <CornerDownLeft className="w-3.5 h-3.5 text-[var(--vesper-text-subtle)] shrink-0" />
            </button>
          )}
          {total === 0 && (
            <p className="px-4 py-6 text-center text-xs text-[var(--vesper-text-muted)]">Nothing found.</p>
          )}
        </div>
      </div>
    </div>
  );
}
