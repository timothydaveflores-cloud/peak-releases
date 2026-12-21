import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Plus,
  Search,
  Trash2,
  Pin,
  ExternalLink,
  FolderOpen,
  ArrowUpDown,
  Upload,
} from 'lucide-react';
import type { BookmarkCategory, BookmarkItem } from '../../types/browser';
import { BookmarkImportModal } from '../BookmarkImportModal';
import {
  BOOKMARK_CATEGORIES,
  autoSortBookmarks,
  classifyBookmark,
  extractDomain,
  normalizeUrlKey,
  sortBookmarks,
} from '../../utils/bookmarks';

interface BookmarksPageProps {
  bookmarks: BookmarkItem[];
  pinnedFolders?: BookmarkCategory[];
  showBookmarksBar: boolean;
  onToggleBookmarksBar: () => void;
  onTogglePinnedFolder?: (category: BookmarkCategory) => void;
  onReplaceBookmarks: (items: BookmarkItem[]) => void;
  onAddBookmark: (item: Omit<BookmarkItem, 'id' | 'addedAt'>) => void;
  onUpdateBookmark: (id: string, patch: Partial<BookmarkItem>) => void;
  onDeleteBookmark: (id: string) => void;
  onOpenInTab: (url: string) => void;
}

export function BookmarksPage({
  bookmarks,
  pinnedFolders = [],
  showBookmarksBar,
  onToggleBookmarksBar,
  onTogglePinnedFolder,
  onReplaceBookmarks,
  onAddBookmark,
  onUpdateBookmark,
  onDeleteBookmark,
  onOpenInTab,
}: BookmarksPageProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | BookmarkCategory>('All');
  const [sortMode, setSortMode] = useState<'category' | 'alpha' | 'domain' | 'recent'>('category');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newCategory, setNewCategory] = useState<BookmarkCategory | 'auto'>('auto');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showImport, setShowImport] = useState(false);

  const countsByCategory = useMemo(() => {
    const map: Record<string, number> = { All: bookmarks.length };
    for (const cat of BOOKMARK_CATEGORIES) {
      map[cat] = 0;
    }
    for (const bm of bookmarks) {
      map[bm.category] = (map[bm.category] ?? 0) + 1;
    }
    return map;
  }, [bookmarks]);

  const filteredBookmarks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = bookmarks.filter((bm) => {
      const catOk = categoryFilter === 'All' || bm.category === categoryFilter;
      const searchOk =
        !q ||
        bm.title.toLowerCase().includes(q) ||
        bm.url.toLowerCase().includes(q) ||
        bm.category.toLowerCase().includes(q);
      return catOk && searchOk;
    });
    return sortBookmarks(filtered, sortMode);
  }, [bookmarks, search, categoryFilter, sortMode]);

  const handleAutoSort = () => {
    const result = autoSortBookmarks(bookmarks, true);
    onReplaceBookmarks(result.bookmarks);
    setSortMode('category');
    setStatusMessage(
      `Auto-sorted ${result.bookmarks.length} bookmarks · ${result.reclassifiedCount} categorized · ${result.removedDuplicatesCount} duplicates removed.`
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrl.trim()) return;
    const normalizedUrl = /^https?:\/\//i.test(newUrl.trim())
      ? newUrl.trim()
      : `https://${newUrl.trim()}`;
    const title = newTitle.trim() || extractDomain(normalizedUrl);
    const category =
      newCategory === 'auto' ? classifyBookmark(normalizedUrl, title) : newCategory;
    onAddBookmark({
      title,
      url: normalizedUrl,
      category,
      pinnedToBar: true,
    });
    setNewTitle('');
    setNewUrl('');
    setNewCategory('auto');
    setShowAddForm(false);
    setStatusMessage(`Saved "${title}" into ${category}.`);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll bg-[var(--vesper-canvas)]">
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--vesper-border)] pb-5">
          <div>
            <h1 className="font-display font-semibold text-2xl tracking-tight text-[var(--vesper-text)]">
              Bookmarks
            </h1>
            <p className="text-sm text-[var(--vesper-text-muted)] mt-1">
              Organize saved pages automatically by topic, remove duplicates, and pin daily sites to your bar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleBookmarksBar}
              className={`px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border whitespace-nowrap cursor-pointer ${
                showBookmarksBar
                  ? 'border-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                  : 'border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)]'
              }`}
            >
              {showBookmarksBar ? 'Hide Bar' : 'Show Bar'}
            </button>
            <button
              type="button"
              onClick={handleAutoSort}
              className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Auto-Sort Bookmarks
            </button>
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Bookmark
            </button>
          </div>
        </div>

        {/* Inline Status Notice */}
        {statusMessage && (
          <div className="px-4 py-2.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-xs text-[var(--vesper-text)] flex items-center justify-between gap-3">
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-text)] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Add Bookmark Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreate}
            className="p-4 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Title (optional)"
              className="px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
            />
            <input
              type="text"
              required
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://example.com"
              className="px-3 py-2 text-xs font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
            />
            <select
              aria-label="Category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as BookmarkCategory | 'auto')}
              className="px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
            >
              <option value="auto">Auto-detect category</option>
              {BOOKMARK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-2 text-xs text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6">
          {/* Categories Sidebar */}
          <nav aria-label="Bookmark folders" className="space-y-0.5">
            {(['All', ...BOOKMARK_CATEGORIES] as const).map((cat) => {
              const count = countsByCategory[cat] ?? 0;
              if (cat !== 'All' && count === 0) return null;
              const active = categoryFilter === cat;
              const isPinnedFolder = cat !== 'All' && pinnedFolders.includes(cat);
              return (
                <div key={cat} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`flex-1 min-w-0 px-3 py-2 rounded-[var(--vesper-radius-sm)] flex items-center justify-between text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)] font-medium'
                        : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                      {cat}
                    </span>
                    <span className="font-mono tabular-nums text-[11px]">{count}</span>
                  </button>
                  {cat !== 'All' && onTogglePinnedFolder && (
                    <button
                      type="button"
                      onClick={() => onTogglePinnedFolder(cat)}
                      title={
                        isPinnedFolder
                          ? `Unpin "${cat}" folder from bookmarks bar`
                          : `Pin "${cat}" folder to bookmarks bar`
                      }
                      aria-label={
                        isPinnedFolder
                          ? `Unpin ${cat} folder from bookmarks bar`
                          : `Pin ${cat} folder to bookmarks bar`
                      }
                      className={`p-1.5 rounded-[var(--vesper-radius-sm)] shrink-0 cursor-pointer ${
                        isPinnedFolder
                          ? 'text-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)]'
                          : 'text-[var(--vesper-text-subtle)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
                      }`}
                    >
                      <Pin className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Main Table Area */}
          <div className="space-y-4 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[var(--vesper-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by title, domain, or category..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <ArrowUpDown className="w-3.5 h-3.5 text-[var(--vesper-text-subtle)]" />
                <select
                  aria-label="Sort bookmarks"
                  value={sortMode}
                  onChange={(e) =>
                    setSortMode(e.target.value as 'category' | 'alpha' | 'domain' | 'recent')
                  }
                  className="px-2.5 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] cursor-pointer"
                >
                  <option value="category">Sort by Category</option>
                  <option value="alpha">Sort A–Z</option>
                  <option value="domain">Sort by Domain</option>
                  <option value="recent">Recently Added</option>
                </select>
              </div>
            </div>

            <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] overflow-hidden">
              {filteredBookmarks.length === 0 ? (
                <div className="py-12 px-6 text-center text-xs text-[var(--vesper-text-muted)]">
                  No bookmarks match your filter. Try clearing the search or add a new bookmark.
                </div>
              ) : (
                <div className="divide-y divide-[var(--vesper-border)]">
                  {filteredBookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-[var(--vesper-surface-hover)] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenInTab(bm.url)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <p className="text-xs font-medium text-[var(--vesper-text)] truncate">
                          {bm.title}
                        </p>
                        <p className="text-[11px] font-mono text-[var(--vesper-text-subtle)] truncate mt-0.5">
                          {extractDomain(bm.url)}
                          <span aria-hidden="true"> · </span>
                          <span className="font-sans">{bm.category}</span>
                        </p>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          aria-label={`Category for ${bm.title}`}
                          value={bm.category}
                          onChange={(e) =>
                            onUpdateBookmark(bm.id, {
                              category: e.target.value as BookmarkCategory,
                            })
                          }
                          className="hidden sm:block px-2 py-1 text-[11px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text-muted)] cursor-pointer"
                        >
                          {BOOKMARK_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookmark(bm.id, { pinnedToBar: !bm.pinnedToBar })
                          }
                          title={bm.pinnedToBar ? 'Unpin from bar' : 'Pin to bookmarks bar'}
                          aria-label={bm.pinnedToBar ? 'Unpin from bar' : 'Pin to bookmarks bar'}
                          className={`p-1.5 rounded-[var(--vesper-radius-sm)] cursor-pointer ${
                            bm.pinnedToBar
                              ? 'text-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)]'
                              : 'text-[var(--vesper-text-subtle)] hover:bg-[var(--vesper-canvas)]'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>

                        <a
                          href={bm.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${bm.title} in new window`}
                          className="p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-text)] hover:bg-[var(--vesper-canvas)]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>

                        <button
                          type="button"
                          onClick={() => onDeleteBookmark(bm.id)}
                          aria-label={`Delete ${bm.title}`}
                          className="p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] hover:bg-[var(--vesper-canvas)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showImport && (
        <BookmarkImportModal
          existingBookmarks={bookmarks}
          onClose={() => setShowImport(false)}
          onConfirmImport={(imported) => {
            const existingKeys = new Set(bookmarks.map((b) => normalizeUrlKey(b.url)));
            const fresh = imported.filter((b) => !existingKeys.has(normalizeUrlKey(b.url)));
            onReplaceBookmarks([...fresh, ...bookmarks]);
            setShowImport(false);
            setStatusMessage(
              `Imported ${fresh.length} bookmark${fresh.length === 1 ? '' : 's'} neatly into Peak.`
            );
          }}
        />
      )}
    </div>
  );
}
