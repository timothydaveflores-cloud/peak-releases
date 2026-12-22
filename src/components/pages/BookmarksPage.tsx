import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Plus,
  Search,
  Trash2,
  Pin,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  ArrowUpDown,
  Upload,
  Pencil,
  X,
} from 'lucide-react';
import type { BookmarkCategory, BookmarkItem } from '../../types/browser';
import { BookmarkImportModal } from '../BookmarkImportModal';
import {
  BOOKMARK_CATEGORIES,
  autoSortBookmarks,
  classifyBookmark,
  extractDomain,
  isBookmarkletUrl,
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

const FOLDER_STORAGE_KEY = 'peak.bookmarks.customFolders.v1';

function loadSavedFolders(): string[] {
  try {
    const raw = localStorage.getItem(FOLDER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      : [];
  } catch {
    return [];
  }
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
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [sortMode, setSortMode] = useState<'category' | 'alpha' | 'domain' | 'recent'>('category');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Add Bookmark
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newFolder, setNewFolder] = useState('');
  const [newCategory, setNewCategory] = useState<BookmarkCategory | 'auto'>('auto');

  // Custom Folders
  const [extraFolders, setExtraFolders] = useState<string[]>(() => loadSavedFolders());
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  // Edit Bookmark / Bookmarklet
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editFolder, setEditFolder] = useState('');
  const [editUrl, setEditUrl] = useState('');

  // Context Menus
  const [folderMenu, setFolderMenu] = useState<{ folder: string; x: number; y: number } | null>(null);
  const [rowMenu, setRowMenu] = useState<{ bookmark: BookmarkItem; x: number; y: number } | null>(null);

  // Import
  const [showImport, setShowImport] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(FOLDER_STORAGE_KEY, JSON.stringify(extraFolders));
    } catch {
      // Ignore storage quota errors
    }
  }, [extraFolders]);

  useEffect(() => {
    if (!folderMenu && !rowMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFolderMenu(null);
        setRowMenu(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [folderMenu, rowMenu]);

  const customFolders = useMemo(() => {
    const set = new Set<string>();
    for (const f of extraFolders) {
      const clean = f.trim();
      if (clean) set.add(clean);
    }
    for (const bm of bookmarks) {
      const clean = bm.folder?.trim();
      if (clean) set.add(clean);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [bookmarks, extraFolders]);

  const folderCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const bm of bookmarks) {
      const clean = bm.folder?.trim();
      if (clean) map[clean] = (map[clean] ?? 0) + 1;
    }
    return map;
  }, [bookmarks]);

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
    const items = bookmarks.filter((bm) => {
      if (folderFilter !== 'ALL') {
        if ((bm.folder || '').trim() !== folderFilter) return false;
      } else if (categoryFilter !== 'All' && bm.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        bm.title.toLowerCase().includes(q) ||
        bm.url.toLowerCase().includes(q) ||
        (bm.folder || '').toLowerCase().includes(q) ||
        bm.category.toLowerCase().includes(q)
      );
    });
    return sortBookmarks(items, sortMode);
  }, [bookmarks, categoryFilter, folderFilter, search, sortMode]);

  const handleCreateBookmark = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newUrl.trim();
    if (!raw) return;
    const isScript = isBookmarkletUrl(raw);
        const normalizedUrl = isScript || /^https?:\/\//i.test(raw) ? raw : 'https://' + raw;
    const title = newTitle.trim() || (isScript ? 'Bookmarklet' : extractDomain(normalizedUrl));
    const category: BookmarkCategory =
      newCategory === 'auto' ? classifyBookmark(normalizedUrl, title) : newCategory;
    const folderClean = newFolder.trim();
    if (folderClean) {
      setExtraFolders((prev) => (prev.includes(folderClean) ? prev : [...prev, folderClean]));
    }
    onAddBookmark({
      title,
      url: normalizedUrl,
      category,
      folder: folderClean || undefined,
      pinnedToBar: !isScript,
    });
    setNewTitle('');
    setNewUrl('');
    setNewFolder('');
    setNewCategory('auto');
    setShowAddForm(false);
    setStatusMessage(isScript ? `Saved bookmarklet "${title}".` : `Saved "${title}" into ${category}.`);
  };

  const startEdit = (bm: BookmarkItem) => {
    setEditingId(bm.id);
    setEditTitle(bm.title);
    setEditFolder(bm.folder || '');
    setEditUrl(bm.url);
    setRowMenu(null);
  };

  const saveEdit = () => {
    if (!editingId) return;
    const nextUrl = editUrl.trim();
    if (!nextUrl) return;
    const folderClean = editFolder.trim();
    if (folderClean) {
      setExtraFolders((prev) => (prev.includes(folderClean) ? prev : [...prev, folderClean]));
    }
    const nextTitle =
      editTitle.trim() || (isBookmarkletUrl(nextUrl) ? 'Bookmarklet' : extractDomain(nextUrl));
    onUpdateBookmark(editingId, {
      title: nextTitle,
      url: nextUrl,
      folder: folderClean || undefined,
      category: classifyBookmark(nextUrl, nextTitle),
    });
    setStatusMessage(`Updated "${nextTitle}".`);
    setEditingId(null);
  };

  const handleCreateFolder = () => {
    const clean = newFolderName.trim();
    if (!clean) return;
    setExtraFolders((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setFolderFilter(clean);
    setCategoryFilter('All');
    setNewFolderName('');
    setShowNewFolderModal(false);
    setStatusMessage(`Created folder "${clean}".`);
  };

  const handleRenameFolder = (oldName: string) => {
    const next = window.prompt('Rename folder', oldName)?.trim();
    setFolderMenu(null);
    if (!next || next === oldName) return;
    setExtraFolders((prev) => Array.from(new Set(prev.map((f) => (f === oldName ? next : f)))));
    for (const bm of bookmarks) {
      if ((bm.folder || '').trim() === oldName) {
        onUpdateBookmark(bm.id, { folder: next });
      }
    }
    if (folderFilter === oldName) setFolderFilter(next);
    setStatusMessage(`Renamed folder to "${next}".`);
  };

  const handleDeleteFolder = (name: string) => {
    setFolderMenu(null);
    setExtraFolders((prev) => prev.filter((f) => f !== name));
    for (const bm of bookmarks) {
      if ((bm.folder || '').trim() === name) {
        onUpdateBookmark(bm.id, { folder: undefined });
      }
    }
    if (folderFilter === name) setFolderFilter('ALL');
    setStatusMessage(`Removed folder "${name}".`);
  };

  const handleAutoSort = () => {
    const result = autoSortBookmarks(bookmarks, true);
    onReplaceBookmarks(result.bookmarks);
    setSortMode('category');
    setStatusMessage(
      `Auto-sorted ${result.bookmarks.length} bookmarks · ${result.reclassifiedCount} categorized · ${result.removedDuplicatesCount} duplicates removed.`,
    );
  };

  const activeScopeLabel =
    folderFilter !== 'ALL' ? folderFilter : categoryFilter === 'All' ? 'All Bookmarks' : categoryFilter;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll bg-[var(--vesper-canvas)]">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--vesper-border)] pb-5">
          <div>
            <h1 className="font-display font-semibold text-2xl tracking-tight text-[var(--vesper-text)]">
              Bookmarks
            </h1>
            <p className="text-sm text-[var(--vesper-text-muted)] mt-1">
              Organize saved pages and bookmarklets, manage custom folders, and pin sites to your bar.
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
              onClick={() => {
                setNewFolder(folderFilter !== 'ALL' ? folderFilter : '');
                setShowAddForm((v) => !v);
              }}
              className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Bookmark
            </button>
            <button
              type="button"
              onClick={() => {
                setNewFolderName('');
                setShowNewFolderModal(true);
              }}
              className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              New Folder
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {statusMessage && (
          <div className="px-4 py-2.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-xs text-[var(--vesper-text)] flex items-center justify-between gap-3">
            <span className="truncate">{statusMessage}</span>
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
            onSubmit={handleCreateBookmark}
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
              placeholder="https://example.com or javascript:..."
              className="px-3 py-2 text-xs font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
            />
            <input
              type="text"
              list="peak-bookmark-folders"
              value={newFolder}
              onChange={(e) => setNewFolder(e.target.value)}
              placeholder="Folder (optional)"
              className="px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
            />
            <div className="flex items-center gap-2">
              <select
                aria-label="Category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as BookmarkCategory | 'auto')}
                className="flex-1 min-w-0 px-2.5 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
              >
                <option value="auto">Auto-detect category</option>
                {BOOKMARK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-2.5 py-2 text-xs text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <datalist id="peak-bookmark-folders">
          {customFolders.map((folder) => (
            <option key={folder} value={folder} />
          ))}
        </datalist>

        {/* Two-Pane Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] items-start gap-6">
          {/* Sidebar */}
          <aside className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-3 space-y-4">
            <nav aria-label="Bookmark categories" className="space-y-0.5">
              <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--vesper-text-subtle)]">
                Categories
              </div>
              {(['All', ...BOOKMARK_CATEGORIES] as const).map((cat) => {
                const count = countsByCategory[cat] ?? 0;
                if (cat !== 'All' && count === 0) return null;
                const active = folderFilter === 'ALL' && categoryFilter === cat;
                const isPinned = cat !== 'All' && pinnedFolders.includes(cat);
                return (
                  <div key={cat} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setFolderFilter('ALL');
                        setCategoryFilter(cat);
                      }}
                      className={`flex-1 min-w-0 px-3 py-2 rounded-[var(--vesper-radius-sm)] flex items-center justify-between text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)] font-medium'
                          : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{cat}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px] ml-2">{count}</span>
                    </button>
                    {cat !== 'All' && onTogglePinnedFolder && (
                      <button
                        type="button"
                        onClick={() => onTogglePinnedFolder(cat)}
                        title={isPinned ? `Unpin "${cat}" folder from bookmarks bar` : `Pin "${cat}" folder to bookmarks bar`}
                        className={`p-1.5 rounded-[var(--vesper-radius-sm)] shrink-0 cursor-pointer ${
                          isPinned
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

            {/* Custom Folders */}
            <div className="pt-3 border-t border-[var(--vesper-border)] space-y-1">
              <div className="flex items-center justify-between px-2.5 pb-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--vesper-text-subtle)]">
                  Custom Folders
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNewFolderName('');
                    setShowNewFolderModal(true);
                  }}
                  title="New folder"
                  className="text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {customFolders.length === 0 ? (
                <p className="px-2.5 py-1 text-[11px] text-[var(--vesper-text-subtle)]">
                  No custom folders yet.
                </p>
              ) : (
                customFolders.map((folder) => {
                  const active = folderFilter === folder;
                  return (
                    <button
                      key={folder}
                      type="button"
                      onClick={() => setFolderFilter(active ? 'ALL' : folder)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setRowMenu(null);
                        setFolderMenu({ folder, x: e.clientX, y: e.clientY });
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-[var(--vesper-radius-sm)] text-xs cursor-pointer ${
                        active
                          ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)] font-medium'
                          : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{folder}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px] ml-2">
                        {folderCounts[folder] ?? 0}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* List Panel */}
          <div className="space-y-4 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-medium text-[var(--vesper-text)] truncate">
                  {activeScopeLabel}
                </span>
                {folderFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setFolderFilter('ALL')}
                    className="text-[11px] px-2 py-0.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer"
                  >
                    Clear folder
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 max-w-xl">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[var(--vesper-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by title, domain, folder, or category..."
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
            </div>

            <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] overflow-hidden">
              {filteredBookmarks.length === 0 ? (
                <div className="py-12 px-6 text-center text-xs text-[var(--vesper-text-muted)]">
                  No bookmarks match your filter. Try clearing the search or add a new bookmark.
                </div>
              ) : (
                <div className="divide-y divide-[var(--vesper-border)]">
                  {filteredBookmarks.map((bm) => {
                    const isScript = isBookmarkletUrl(bm.url);
                    return (
                      <div
                        key={bm.id}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setFolderMenu(null);
                          setRowMenu({ bookmark: bm, x: e.clientX, y: e.clientY });
                        }}
                        className="px-4 py-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 hover:bg-[var(--vesper-surface-hover)] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenInTab(bm.url)}
                          className="min-w-0 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <p className="text-xs font-medium text-[var(--vesper-text)] truncate">
                              {bm.title}
                            </p>
                            {isScript && (
                              <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]">
                                Bookmarklet
                              </span>
                            )}
                            {bm.folder && (
                              <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded border border-[var(--vesper-border)] text-[var(--vesper-text-muted)]">
                                {bm.folder}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-mono text-[var(--vesper-text-subtle)] truncate mt-0.5">
                            {isScript ? bm.url : extractDomain(bm.url)}
                            <span aria-hidden="true"> · </span>
                            <span className="font-sans">{bm.category}</span>
                          </p>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <select
                            aria-label={`Category for ${bm.title}`}
                            value={bm.category}
                            onChange={(e) =>
                              onUpdateBookmark(bm.id, { category: e.target.value as BookmarkCategory })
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
                            onClick={() => startEdit(bm)}
                            title="Edit bookmark or bookmarklet"
                            aria-label={`Edit ${bm.title}`}
                            className="p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-text)] hover:bg-[var(--vesper-canvas)] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onUpdateBookmark(bm.id, { pinnedToBar: !bm.pinnedToBar })}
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
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* New Folder Modal */}
      {showNewFolderModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setShowNewFolderModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-[var(--vesper-radius-md)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-[13px] font-semibold text-[var(--vesper-text)]">New Folder</div>
            <input
              type="text"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateFolder();
              }}
              placeholder="Folder name (e.g. Dev Tools)"
              className="w-full px-2.5 py-2 text-[12px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewFolderModal(false)}
                className="px-3 py-1.5 text-[12px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateFolder}
                className="px-3 py-1.5 text-[12px] font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] cursor-pointer"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Bookmark / Bookmarklet Modal */}
      {editingId && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setEditingId(null)}
        >
          <div
            className="w-full max-w-lg rounded-[var(--vesper-radius-md)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-[var(--vesper-text)]">
                Edit Bookmark / Bookmarklet
              </h2>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="p-1 text-[var(--vesper-text-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Title"
              className="w-full px-2.5 py-2 text-[12px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
            />
            <input
              type="text"
              list="peak-bookmark-folders"
              value={editFolder}
              onChange={(e) => setEditFolder(e.target.value)}
              placeholder="Custom folder (e.g. Dev Tools)"
              className="w-full px-2.5 py-2 text-[12px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
            />
            <textarea
              rows={isBookmarkletUrl(editUrl) ? 6 : 3}
              value={editUrl}
              onChange={(e) => setEditUrl(e.target.value)}
              placeholder="https://... or javascript:..."
              className="w-full px-2.5 py-2 text-[12px] font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="px-3 py-1.5 text-[12px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEdit}
                className="px-3 py-1.5 text-[12px] font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Folder Context Menu */}
      {folderMenu && (
        <div className="fixed inset-0 z-50" onClick={() => setFolderMenu(null)}>
          <div
            style={{ top: folderMenu.y, left: folderMenu.x }}
            className="fixed z-50 min-w-[170px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] shadow-lg py-1 text-[12px]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                const target = folderMenu.folder;
                setFolderMenu(null);
                setNewFolder(target);
                setShowAddForm(true);
              }}
              className="w-full text-left px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
            >
              Add bookmark here
            </button>
            <button
              type="button"
              onClick={() => handleRenameFolder(folderMenu.folder)}
              className="w-full text-left px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
            >
              Rename folder
            </button>
            <button
              type="button"
              onClick={() => handleDeleteFolder(folderMenu.folder)}
              className="w-full text-left px-3 py-1.5 text-red-600 hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
            >
              Delete folder
            </button>
          </div>
        </div>
      )}

      {/* Row Context Menu */}
      {rowMenu && (
        <div className="fixed inset-0 z-50" onClick={() => setRowMenu(null)}>
          <div
            style={{ top: rowMenu.y, left: rowMenu.x }}
            className="fixed z-50 min-w-[180px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] shadow-lg py-1 text-[12px]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                const bm = rowMenu.bookmark;
                setRowMenu(null);
                onOpenInTab(bm.url);
              }}
              className="w-full text-left px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
            >
              {isBookmarkletUrl(rowMenu.bookmark.url) ? 'Run bookmarklet' : 'Open'}
            </button>
            <button
              type="button"
              onClick={() => startEdit(rowMenu.bookmark)}
              className="w-full text-left px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
            >
              Edit / Bookmarklet
            </button>
            <button
              type="button"
              onClick={() => {
                const bm = rowMenu.bookmark;
                setRowMenu(null);
                onUpdateBookmark(bm.id, { pinnedToBar: !bm.pinnedToBar });
              }}
              className="w-full text-left px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
            >
              {rowMenu.bookmark.pinnedToBar ? 'Unpin from bar' : 'Pin to bar'}
            </button>
            <button
              type="button"
              onClick={() => {
                const bm = rowMenu.bookmark;
                setRowMenu(null);
                onDeleteBookmark(bm.id);
              }}
              className="w-full text-left px-3 py-1.5 text-red-600 hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Import Modal */}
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
              `Imported ${fresh.length} bookmark${fresh.length === 1 ? '' : 's'} neatly into Peak.`,
            );
          }}
        />
      )}
    </div>
  );
}
