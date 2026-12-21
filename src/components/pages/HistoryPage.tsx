import React, { useEffect, useMemo, useState } from 'react';
import { Search, Trash2, X, Globe } from 'lucide-react';
import type { ProfileId } from '../../types/browser';
import {
  clearHistorySince,
  getHistory,
  removeHistoryEntry,
  subscribeHistory,
  type HistoryEntry,
} from '../../utils/history';
import { extractDomain } from '../../utils/bookmarks';

interface HistoryPageProps {
  profileId: ProfileId;
  onOpenInTab: (url: string) => void;
}

const PAGE_SIZE = 200;

function dayLabel(ts: number): string {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function HistoryPage({ profileId, onOpenInTab }: HistoryPageProps) {
  const [entries, setEntries] = useState<HistoryEntry[]>(() => [...getHistory(profileId)]);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [confirmAll, setConfirmAll] = useState(false);

  useEffect(() => {
    setEntries([...getHistory(profileId)]);
    return subscribeHistory(() => setEntries([...getHistory(profileId)]));
  }, [profileId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) => e.title.toLowerCase().includes(q) || e.url.toLowerCase().includes(q)
    );
  }, [entries, query]);

  const visible = filtered.slice(0, limit);

  const groups = useMemo(() => {
    const out: { label: string; items: HistoryEntry[] }[] = [];
    for (const e of visible) {
      const label = dayLabel(e.visitedAt);
      const last = out[out.length - 1];
      if (last && last.label === label) last.items.push(e);
      else out.push({ label, items: [e] });
    }
    return out;
  }, [visible]);

  const startOfToday = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll bg-[var(--vesper-canvas)]">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--vesper-border)] pb-5">
          <div>
            <h1 className="font-display font-semibold text-2xl tracking-tight text-[var(--vesper-text)]">
              History
            </h1>
            <p className="text-sm text-[var(--vesper-text-muted)] mt-1">
              Saved on this device only, per profile. Private windows are never recorded.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => clearHistorySince(profileId, Date.now() - 60 * 60 * 1000)}
              className="px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text)] cursor-pointer"
            >
              Clear last hour
            </button>
            <button
              type="button"
              onClick={() => clearHistorySince(profileId, startOfToday())}
              className="px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text)] cursor-pointer"
            >
              Clear today
            </button>
            {confirmAll ? (
              <button
                type="button"
                onClick={() => {
                  clearHistorySince(profileId, 0);
                  setConfirmAll(false);
                }}
                className="px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-danger)] text-white cursor-pointer"
              >
                Confirm: clear all history
              </button>
            ) : (
              <button
                type="button"
                disabled={entries.length === 0}
                onClick={() => setConfirmAll(true)}
                className="px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-danger)] flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear all
              </button>
            )}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--vesper-text-subtle)]" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE_SIZE);
            }}
            placeholder="Search history by title or address"
            className="w-full pl-10 pr-3 py-2.5 text-sm rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] outline-none focus:border-[var(--vesper-accent)]"
          />
        </div>

        {groups.length === 0 ? (
          <div className="py-16 text-center text-sm text-[var(--vesper-text-muted)]">
            <Globe className="w-8 h-8 mx-auto mb-3 opacity-50" />
            {query ? 'No history matches your search.' : 'No history yet. Pages you visit will show up here.'}
          </div>
        ) : (
          <div className="space-y-5">
            {groups.map((group) => (
              <section key={group.label}>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--vesper-text-subtle)] mb-2">
                  {group.label}
                </h2>
                <ul className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] divide-y divide-[var(--vesper-border)] overflow-hidden">
                  {group.items.map((e) => (
                    <li
                      key={`${e.url}-${e.visitedAt}`}
                      className="group flex items-center gap-3 px-3 py-2 hover:bg-[var(--vesper-surface-hover)]"
                    >
                      <span className="text-[11px] text-[var(--vesper-text-subtle)] tabular-nums w-14 shrink-0">
                        {new Date(e.visitedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                      </span>
                      {e.favicon ? (
                        <img
                          src={e.favicon}
                          alt=""
                          className="w-4 h-4 rounded-[3px] shrink-0 object-contain"
                          onError={(ev) => {
                            ev.currentTarget.style.visibility = 'hidden';
                          }}
                        />
                      ) : (
                        <Globe className="w-4 h-4 text-[var(--vesper-text-subtle)] shrink-0" />
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenInTab(e.url)}
                        title={e.url}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <span className="block text-sm text-[var(--vesper-text)] truncate">
                          {e.title || extractDomain(e.url)}
                        </span>
                        <span className="block text-[11px] text-[var(--vesper-text-subtle)] truncate">
                          {extractDomain(e.url)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeHistoryEntry(profileId, e.url, e.visitedAt)}
                        title="Remove from history"
                        aria-label="Remove from history"
                        className="p-1.5 rounded text-[var(--vesper-text-subtle)] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-[var(--vesper-danger)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {filtered.length > limit && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setLimit((n) => n + PAGE_SIZE)}
                  className="px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                >
                  Show more ({filtered.length - limit} left)
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
