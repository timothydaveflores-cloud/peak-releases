import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  X,
  Search,
  Check,
  FolderOpen,
  ArrowLeft,
  Download,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type {
  BookmarkCategory,
  BookmarkItem,
  DetectedBrowserBookmarksSource,
} from '../types/browser';
import {
  BOOKMARK_CATEGORIES,
  cleanBookmarkTitle,
  extractDomain,
  mapFolderToCategory,
  normalizeUrlKey,
  parseBookmarksHtml,
} from '../utils/bookmarks';

interface ReviewRow {
  key: string;
  title: string;
  url: string;
  domain: string;
  folder: string;
  category: BookmarkCategory;
  isDuplicate: boolean;
  selected: boolean;
}

interface BookmarkImportModalProps {
  existingBookmarks: BookmarkItem[];
  onClose: () => void;
  onConfirmImport: (items: BookmarkItem[]) => void;
}

const REDUNDANT_ROOT_PREFIXES = [
  /^favorites bar\s*\/\s*/i,
  /^bookmarks bar\s*\/\s*/i,
  /^other favorites\s*\/\s*/i,
  /^other bookmarks\s*\/\s*/i,
  /^synced bookmarks\s*\/\s*/i,
  /^mobile bookmarks\s*\/\s*/i,
];

function formatFolderLabel(folder: string): string {
  const trimmed = folder.trim();
  for (const re of REDUNDANT_ROOT_PREFIXES) {
    if (re.test(trimmed)) {
      const stripped = trimmed.replace(re, '').trim();
      if (stripped) return stripped;
    }
  }
  return trimmed || 'General';
}

export function BookmarkImportModal({
  existingBookmarks,
  onClose,
  onConfirmImport,
}: BookmarkImportModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const chipStripRef = useRef<HTMLDivElement | null>(null);
  const [detected, setDetected] = useState<DetectedBrowserBookmarksSource[]>([]);
  const [loadingSource, setLoadingSource] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [search, setSearch] = useState('');
  const [folderQuery, setFolderQuery] = useState('');
  const [folderFilter, setFolderFilter] = useState<string>('All');
  const [wrapFolders, setWrapFolders] = useState(false);
  const [pinTopEight, setPinTopEight] = useState(false);

  const isElectron =
    typeof window !== 'undefined' && Boolean(window.peakDesktop?.isElectron);

  const existingKeys = useMemo(
    () => new Set(existingBookmarks.map((b) => normalizeUrlKey(b.url))),
    [existingBookmarks]
  );

  useEffect(() => {
    let active = true;
    const detect = window.peakDesktop?.detectBrowserBookmarks;
    if (!isElectron || !detect) return;
    detect()
      .then((list) => {
        if (active && Array.isArray(list)) setDetected(list);
      })
      .catch(() => {
        // ignore if unavailable
      });
    return () => {
      active = false;
    };
  }, [isElectron]);

  const loadCandidates = (
    label: string,
    candidates: { title: string; url: string; folder: string }[]
  ) => {
    const seen = new Set<string>();
    const built: ReviewRow[] = [];
    for (const item of candidates) {
      if (!/^https?:\/\//i.test(item.url)) continue;
      const key = normalizeUrlKey(item.url);
      if (seen.has(key)) continue;
      seen.add(key);
      const cleanTitle = cleanBookmarkTitle(item.title, item.url);
      const isDuplicate = existingKeys.has(key);
      built.push({
        key,
        title: cleanTitle,
        url: item.url,
        domain: extractDomain(item.url),
        folder: item.folder || 'General',
        category: mapFolderToCategory(item.folder || 'General', item.url, cleanTitle),
        isDuplicate,
        selected: !isDuplicate,
      });
    }
    if (built.length === 0) {
      setErrorMsg('No valid http/https bookmarks were found in that source.');
      return;
    }
    setErrorMsg(null);
    setSourceLabel(label);
    setRows(built);
    setSearch('');
    setFolderQuery('');
    setFolderFilter('All');
    setWrapFolders(false);
  };

  const handleImportFromBrowser = async (src: DetectedBrowserBookmarksSource) => {
    const reader = window.peakDesktop?.readBrowserBookmarks;
    if (!reader) return;
    setLoadingSource(src.id);
    setErrorMsg(null);
    try {
      const result = await reader(src.id);
      if (!result || result.items.length === 0) {
        setErrorMsg(`Could not read bookmarks from ${src.label}.`);
      } else {
        loadCandidates(result.sourceLabel, result.items);
      }
    } catch {
      setErrorMsg(`Failed to read ${src.label} bookmarks.`);
    } finally {
      setLoadingSource(null);
    }
  };

  const handleHtmlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const text = await file.text();
      const parsed = parseBookmarksHtml(text);
      loadCandidates(file.name, parsed);
    } catch {
      setErrorMsg('Could not parse that HTML bookmarks file.');
    } finally {
      e.target.value = '';
    }
  };

  const folderCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rows) {
      map.set(r.folder, (map.get(r.folder) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([folder, count]) => ({
        folder,
        label: formatFolderLabel(folder),
        count,
      }))
      .sort((a, b) => b.count - a.count);
  }, [rows]);

  const filteredFolders = useMemo(() => {
    const q = folderQuery.trim().toLowerCase();
    if (!q) return folderCounts;
    return folderCounts.filter(
      (f) => f.label.toLowerCase().includes(q) || f.folder.toLowerCase().includes(q)
    );
  }, [folderCounts, folderQuery]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const folderOk = folderFilter === 'All' || r.folder === folderFilter;
      const searchOk =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.domain.toLowerCase().includes(q) ||
        r.folder.toLowerCase().includes(q);
      return folderOk && searchOk;
    });
  }, [rows, search, folderFilter]);

  const selectedCount = useMemo(() => rows.filter((r) => r.selected).length, [rows]);
  const duplicateCount = useMemo(() => rows.filter((r) => r.isDuplicate).length, [rows]);

  const setVisibleSelection = (nextSelected: boolean) => {
    const visibleKeys = new Set(visibleRows.map((r) => r.key));
    setRows((prev) =>
      prev.map((r) => (visibleKeys.has(r.key) ? { ...r, selected: nextSelected } : r))
    );
  };

  const uncheckDuplicates = () => {
    setRows((prev) => prev.map((r) => (r.isDuplicate ? { ...r, selected: false } : r)));
  };

  const toggleRow = (key: string) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, selected: !r.selected } : r)));
  };

  const updateRowCategory = (key: string, category: BookmarkCategory) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, category } : r)));
  };

  const scrollChips = (dir: -1 | 1) => {
    chipStripRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  const handleConfirm = () => {
    const now = Date.now();
    const chosen = rows.filter((r) => r.selected);
    const items: BookmarkItem[] = chosen.map((r, idx) => ({
      id: `bm-imp-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      title: r.title,
      url: r.url,
      category: r.category,
      pinnedToBar: pinTopEight && idx < 8,
      addedAt: now - idx,
    }));
    onConfirmImport(items);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[86vh] rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--vesper-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {sourceLabel && (
              <button
                type="button"
                onClick={() => {
                  setSourceLabel(null);
                  setRows([]);
                  setErrorMsg(null);
                }}
                aria-label="Back to source picker"
                className="p-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-sm truncate">
                {sourceLabel ? `Trim & Import — ${sourceLabel}` : 'Import Bookmarks'}
              </h2>
              <p className="text-[11px] text-[var(--vesper-text-muted)] truncate">
                {sourceLabel
                  ? `Review and uncheck anything you don't want in Peak · ${duplicateCount} duplicates auto-unchecked.`
                  : 'Bring bookmarks from Microsoft Edge, Google Chrome, Brave, or an HTML export file.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="p-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {!sourceLabel ? (
          <div className="p-5 space-y-5 overflow-y-auto vesper-scroll">
            {errorMsg && (
              <p className="px-3.5 py-2.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-danger)]/40 bg-[var(--vesper-canvas)] text-[var(--vesper-danger)]">
                {errorMsg}
              </p>
            )}

            {detected.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[var(--vesper-text)]">
                  Detected on this PC (One-Click Import)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {detected.map((src) => (
                    <button
                      key={src.id}
                      type="button"
                      disabled={loadingSource !== null}
                      onClick={() => handleImportFromBrowser(src)}
                      className="p-3.5 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] hover:border-[var(--vesper-accent)] text-left flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[var(--vesper-text)]">
                          {src.label}
                        </p>
                        <p className="text-[11px] text-[var(--vesper-text-muted)]">
                          {src.count} bookmarks found · You can trim before importing
                        </p>
                      </div>
                      <Download className="w-4 h-4 text-[var(--vesper-accent)] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[var(--vesper-text)]">
                Upload Exported Bookmarks File (`.html`)
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".html,.htm,text/html"
                onChange={handleHtmlUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full p-6 rounded-[var(--vesper-radius)] border border-dashed border-[var(--vesper-border-strong)] bg-[var(--vesper-canvas)] hover:border-[var(--vesper-accent)] transition-colors flex flex-col items-center gap-2 text-center cursor-pointer"
              >
                <Upload className="w-5 h-5 text-[var(--vesper-accent)]" />
                <span className="text-xs font-semibold text-[var(--vesper-text)]">
                  Choose bookmarks.html file
                </span>
                <span className="text-[11px] text-[var(--vesper-text-muted)] max-w-md">
                  Works with Edge (<code className="font-mono">edge://favorites</code> → ⋯ → Export favorites), Chrome (<code className="font-mono">chrome://bookmarks</code> → ⋮ → Export bookmarks), Brave, and Firefox.
                </span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Trimmer Controls */}
            <div className="px-5 py-3 border-b border-[var(--vesper-border)] bg-[var(--vesper-canvas)] space-y-2.5 shrink-0">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[var(--vesper-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by title, site, or folder before importing..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setVisibleSelection(true)}
                    className="px-2.5 py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                  >
                    Select shown
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleSelection(false)}
                    className="px-2.5 py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                  >
                    Uncheck shown
                  </button>
                  {duplicateCount > 0 && (
                    <button
                      type="button"
                      onClick={uncheckDuplicates}
                      className="px-2.5 py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                    >
                      Skip duplicates
                    </button>
                  )}
                </div>
              </div>

              {folderCounts.length > 1 && (
                <div className="space-y-2">
                  {/* Searchable Folder Dropdown Row */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[160px] max-w-[220px]">
                      <FolderOpen className="w-3 h-3 text-[var(--vesper-text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={folderQuery}
                        onChange={(e) => setFolderQuery(e.target.value)}
                        placeholder="Find folder..."
                        aria-label="Filter folder list"
                        className="w-full pl-7 pr-2 py-1 text-[11px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
                      />
                    </div>
                    <select
                      aria-label="Jump to folder"
                      value={folderFilter}
                      onChange={(e) => setFolderFilter(e.target.value)}
                      className="flex-1 min-w-[180px] px-2.5 py-1 text-[11px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] cursor-pointer"
                    >
                      <option value="All">All folders ({rows.length})</option>
                      {filteredFolders.map((f) => (
                        <option key={f.folder} value={f.folder}>
                          {f.label} ({f.count})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setWrapFolders((v) => !v)}
                      className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] whitespace-nowrap cursor-pointer"
                    >
                      {wrapFolders ? 'Single row' : `Show all (${filteredFolders.length})`}
                    </button>
                  </div>

                  {/* Folder Chips: Wrapped or Arrow-Scrollable with Visible Scrollbar */}
                  <div className="flex items-center gap-1.5">
                    {!wrapFolders && (
                      <button
                        type="button"
                        onClick={() => scrollChips(-1)}
                        aria-label="Scroll folders left"
                        className="p-1 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] shrink-0 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <div
                      ref={chipStripRef}
                      className={`flex-1 min-w-0 flex items-center gap-1.5 ${
                        wrapFolders
                          ? 'flex-wrap max-h-28 overflow-y-auto vesper-scroll pr-1'
                          : 'overflow-x-auto vesper-scroll pb-1'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setFolderFilter('All')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 cursor-pointer ${
                          folderFilter === 'All'
                            ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)]'
                            : 'border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text-muted)]'
                        }`}
                      >
                        All ({rows.length})
                      </button>
                      {filteredFolders.map((f) => (
                        <button
                          key={f.folder}
                          type="button"
                          title={f.folder}
                          onClick={() => setFolderFilter(f.folder)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                            folderFilter === f.folder
                              ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)]'
                              : 'border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text-muted)]'
                          }`}
                        >
                          <FolderOpen className="w-3 h-3 shrink-0" />
                          <span>{f.label.length > 32 ? `${f.label.slice(0, 32)}…` : f.label}</span>
                          <span className="opacity-75">({f.count})</span>
                        </button>
                      ))}
                    </div>
                    {!wrapFolders && (
                      <button
                        type="button"
                        onClick={() => scrollChips(1)}
                        aria-label="Scroll folders right"
                        className="p-1 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] shrink-0 cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* List */}
            <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll divide-y divide-[var(--vesper-border)]">
              {visibleRows.length === 0 ? (
                <div className="p-10 text-center text-xs text-[var(--vesper-text-muted)]">
                  No bookmarks match your filter.
                </div>
              ) : (
                visibleRows.map((row) => (
                  <div
                    key={row.key}
                    className={`px-5 py-2.5 flex items-center gap-3 hover:bg-[var(--vesper-surface-hover)] ${
                      row.selected ? '' : 'opacity-65'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={row.selected}
                      onChange={() => toggleRow(row.key)}
                      aria-label={`Select ${row.title}`}
                      className="w-4 h-4 accent-[var(--vesper-accent)] shrink-0 cursor-pointer"
                    />
                    <div
                      className="flex-1 min-w-0 cursor-pointer"
                      onClick={() => toggleRow(row.key)}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-xs font-medium text-[var(--vesper-text)] truncate">
                          {row.title}
                        </p>
                        {row.isDuplicate && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] text-[var(--vesper-text-subtle)] shrink-0">
                            In Peak
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-[var(--vesper-text-subtle)] truncate" title={row.folder}>
                        {row.domain}
                        <span className="font-sans"> · {formatFolderLabel(row.folder)}</span>
                      </p>
                    </div>
                    <select
                      aria-label={`Peak category for ${row.title}`}
                      value={row.category}
                      onChange={(e) =>
                        updateRowCategory(row.key, e.target.value as BookmarkCategory)
                      }
                      className="hidden sm:block px-2 py-1 text-[11px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text-muted)] shrink-0 cursor-pointer"
                    >
                      {BOOKMARK_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 border-t border-[var(--vesper-border)] bg-[var(--vesper-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="flex flex-col gap-1">
                <label className="inline-flex items-center gap-2 text-[11px] text-[var(--vesper-text-muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinTopEight}
                    onChange={(e) => setPinTopEight(e.target.checked)}
                    className="accent-[var(--vesper-accent)] cursor-pointer"
                  />
                  Pin first 8 imported items to Bookmarks Bar (keeps bar clean)
                </label>
                <p className="text-[11px] text-[var(--vesper-text-subtle)]">
                  Importing <strong className="text-[var(--vesper-text)]">{selectedCount}</strong> of {rows.length} ({rows.length - selectedCount} trimmed/skipped)
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={selectedCount === 0}
                  onClick={handleConfirm}
                  className="px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Import {selectedCount} Bookmarks
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
