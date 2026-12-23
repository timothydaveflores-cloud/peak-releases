import React, { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Copy,
  Scissors,
  ClipboardPaste,
  CheckSquare,
  ExternalLink,
  Download,
  Search,
  Code2,
  Bookmark,
  Printer,
  FileDown,
  FileCode2,
  EyeOff,
  Image as ImageIcon,
  PictureInPicture2,
  Repeat,
  SpellCheck,
  KeyRound,
  Camera,
} from 'lucide-react';
import type { PageContextMenuPayload } from '../types/browser';

interface PageContextMenuProps {
  menu: PageContextMenuPayload | null;
  isPageBookmarked?: boolean;
  onClose: () => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onToggleBookmarkCurrent?: () => void;
  onOpenInNewTab: (url: string) => void;
  onOpenInNewWindow: (url: string) => void;
  onOpenInPrivateWindow?: (url: string) => void;
  onSearchGoogle: (query: string) => void;
  onSearchImage?: (url: string) => void;
  onEditAction: (webContentsId: number, action: 'cut' | 'copy' | 'paste' | 'selectAll') => void;
  onDownloadUrl: (webContentsId: number, url: string) => void;
  onSavePage?: (webContentsId: number) => void;
  onPrint?: (webContentsId: number) => void;
  onViewSource?: (webContentsId: number, url: string) => void;
  onCopyImage?: (webContentsId: number, x: number, y: number) => void;
  onReplaceMisspelling?: (webContentsId: number, word: string) => void;
  onAddToDictionary?: (webContentsId: number, word: string) => void;
  onMediaAction?: (webContentsId: number, action: 'pip' | 'loop', x: number, y: number) => void;
  onOpenVaultAutofill?: () => void;
  vaultUnlocked?: boolean;
  vaultMatchCount?: number;
  onTakeScreenshot?: (mode: 'copy' | 'save', webContentsId?: number) => void;
  onInspect: (webContentsId: number, x: number, y: number) => void;
}

export function PageContextMenu({
  menu,
  isPageBookmarked = false,
  onClose,
  onBack,
  onForward,
  onReload,
  onToggleBookmarkCurrent,
  onOpenInNewTab,
  onOpenInNewWindow,
  onOpenInPrivateWindow,
  onSearchGoogle,
  onSearchImage,
  onEditAction,
  onDownloadUrl,
  onSavePage,
  onPrint,
  onViewSource,
  onCopyImage,
  onReplaceMisspelling,
  onAddToDictionary,
  onMediaAction,
  onOpenVaultAutofill,
  vaultUnlocked = false,
  vaultMatchCount = 0,
  onTakeScreenshot,
  onInspect,
}: PageContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const winW = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const winH = typeof window !== 'undefined' ? window.innerHeight : 800;
  const left = Math.max(8, Math.min(menu.x, winW - 278));
  const top = Math.max(8, Math.min(menu.y, winH - 460));
  const hasImage = Boolean(menu.srcURL) && menu.mediaType === 'image';
  const hasVideo = menu.mediaType === 'video';
  const selected = menu.selectionText.trim();
  const linkText = (menu.linkText || '').trim();
  const misspelled = (menu.misspelledWord || '').trim();
  const suggestions = menu.dictionarySuggestions ?? [];

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-40"
        onMouseDown={(e) => {
          if (e.button === 0) {
            e.preventDefault();
            e.stopPropagation();
            onClose();
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }}
      />
      <div
        ref={ref}
        role="menu"
        onMouseDown={(e) => {
          // Keep focus inside the webview so Cut/Copy/Paste/Select all hit the right target.
          e.preventDefault();
        }}
        style={{ left, top }}
        className="fixed z-50 w-[268px] max-h-[calc(100dvh-16px)] overflow-y-auto vesper-scroll rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-xl py-1.5 text-xs"
      >
      {/* Spelling Suggestions */}
      {misspelled && (
        <div className="py-0.5 border-b border-[var(--vesper-border)]">
          {suggestions.length > 0 ? (
            suggestions.map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => {
                  onReplaceMisspelling?.(menu.webContentsId, word);
                  onClose();
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left font-medium cursor-pointer"
              >
                <SpellCheck className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                {word}
              </button>
            ))
          ) : (
            <p className="px-3 py-1.5 text-[11px] text-[var(--vesper-text-subtle)]">
              No spelling suggestions for &ldquo;{misspelled}&rdquo;
            </p>
          )}
          {onAddToDictionary && (
            <button
              type="button"
              onClick={() => {
                onAddToDictionary(menu.webContentsId, misspelled);
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] text-left cursor-pointer"
            >
              Add &ldquo;{misspelled}&rdquo; to dictionary
            </button>
          )}
        </div>
      )}

      {/* Link Actions */}
      {menu.linkURL && (
        <div className="py-0.5 border-b border-[var(--vesper-border)]">
          <button
            type="button"
            onClick={() => {
              onOpenInNewTab(menu.linkURL);
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
            Open link in new tab
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenInNewWindow(menu.linkURL);
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
            Open link in new window
          </button>
          {onOpenInPrivateWindow && (
            <button
              type="button"
              onClick={() => {
                onOpenInPrivateWindow(menu.linkURL);
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
              Open link in private window
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void copyText(menu.linkURL);
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
            Copy link address
          </button>
          {linkText && (
            <button
              type="button"
              onClick={() => {
                void copyText(linkText);
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
              Copy link text
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onDownloadUrl(menu.webContentsId, menu.linkURL);
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
            Save link as
          </button>
        </div>
      )}

      {/* Image Actions */}
      {hasImage && (
        <div className="py-0.5 border-b border-[var(--vesper-border)]">
          <button
            type="button"
            onClick={() => {
              onOpenInNewTab(menu.srcURL);
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
            Open image in new tab
          </button>
          {onCopyImage && (
            <button
              type="button"
              onClick={() => {
                onCopyImage(menu.webContentsId, menu.x, menu.y);
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
              Copy image
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void copyText(menu.srcURL);
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
            Copy image address
          </button>
          {onSearchImage && (
            <button
              type="button"
              onClick={() => {
                onSearchImage(menu.srcURL);
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
              Search image with Google
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onDownloadUrl(menu.webContentsId, menu.srcURL);
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
            Save image as
          </button>
        </div>
      )}

      {/* Video Actions */}
      {hasVideo && (
        <div className="py-0.5 border-b border-[var(--vesper-border)]">
          {onMediaAction && (
            <>
              <button
                type="button"
                onClick={() => {
                  onMediaAction(menu.webContentsId, 'pip', menu.x, menu.y);
                  onClose();
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
              >
                <PictureInPicture2 className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                Picture-in-Picture
              </button>
              <button
                type="button"
                onClick={() => {
                  onMediaAction(menu.webContentsId, 'loop', menu.x, menu.y);
                  onClose();
                }}
                className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
              >
                <Repeat className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                Toggle loop
              </button>
            </>
          )}
          {menu.srcURL && (
            <button
              type="button"
              onClick={() => {
                onDownloadUrl(menu.webContentsId, menu.srcURL);
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
              Save video as
            </button>
          )}
        </div>
      )}

      {/* Vault Autofill inside editable fields */}
      {menu.isEditable && onOpenVaultAutofill && (
        <div className="py-0.5 border-b border-[var(--vesper-border)]">
          <button
            type="button"
            onClick={() => {
              onOpenVaultAutofill();
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left font-medium cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
            {vaultUnlocked
              ? vaultMatchCount > 0
                ? `Fill from Peak Vault (${vaultMatchCount})`
                : 'Peak Vault (no match)'
              : 'Unlock Peak Vault to fill'}
          </button>
        </div>
      )}

      {/* Editing & Selection */}
      {(menu.isEditable || selected) && (
        <div className="py-0.5 border-b border-[var(--vesper-border)]">
          {menu.isEditable && (
            <button
              type="button"
              disabled={!menu.editFlags.canCut}
              onClick={() => {
                onEditAction(menu.webContentsId, 'cut');
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left disabled:opacity-40 cursor-pointer"
            >
              <Scissors className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
              Cut
            </button>
          )}
          {(menu.editFlags.canCopy || selected) && (
            <button
              type="button"
              onClick={() => {
                onEditAction(menu.webContentsId, 'copy');
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
              Copy
            </button>
          )}
          {menu.isEditable && (
            <button
              type="button"
              disabled={!menu.editFlags.canPaste}
              onClick={() => {
                onEditAction(menu.webContentsId, 'paste');
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left disabled:opacity-40 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
              Paste
            </button>
          )}
          {menu.isEditable && (
            <button
              type="button"
              onClick={() => {
                onEditAction(menu.webContentsId, 'selectAll');
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
              Select all
            </button>
          )}
          {selected && (
            <button
              type="button"
              onClick={() => {
                onSearchGoogle(selected);
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
              <span className="truncate">Search Google for &ldquo;{selected.slice(0, 32)}&rdquo;</span>
            </button>
          )}
        </div>
      )}

      {/* Navigation */}
      <div className="py-0.5 border-b border-[var(--vesper-border)]">
        <button
          type="button"
          disabled={!menu.canGoBack}
          onClick={() => {
            onBack();
            onClose();
          }}
          className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left disabled:opacity-40 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
          Back
        </button>
        <button
          type="button"
          disabled={!menu.canGoForward}
          onClick={() => {
            onForward();
            onClose();
          }}
          className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left disabled:opacity-40 cursor-pointer"
        >
          <ArrowRight className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
          Forward
        </button>
        <button
          type="button"
          onClick={() => {
            onReload();
            onClose();
          }}
          className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
          Reload
        </button>
      </div>

      {/* Page Actions */}
      <div className="py-0.5 border-b border-[var(--vesper-border)]">
        {onToggleBookmarkCurrent && (
          <button
            type="button"
            onClick={() => {
              onToggleBookmarkCurrent();
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
            {isPageBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
          </button>
        )}
        {onSavePage && (
          <button
            type="button"
            onClick={() => {
              onSavePage(menu.webContentsId);
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
            Save page as…
          </button>
        )}
        {onPrint && (
          <button
            type="button"
            onClick={() => {
              onPrint(menu.webContentsId);
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
            Print…
          </button>
        )}
        {onTakeScreenshot && (
          <>
            <button
              type="button"
              onClick={() => {
                onTakeScreenshot('save', menu.webContentsId);
                onClose();
              }}
              className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
              Save screenshot as PNG…
            </button>
          </>
        )}
      </div>

      {/* Developer Tools */}
      <div className="py-0.5">
        {onViewSource && menu.pageURL && (
          <button
            type="button"
            onClick={() => {
              onViewSource(menu.webContentsId, menu.pageURL!);
              onClose();
            }}
            className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
            View page source
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onInspect(menu.webContentsId, menu.x, menu.y);
            onClose();
          }}
          className="w-full px-3 py-1.5 hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
          Inspect
        </button>
      </div>
      </div>
    </>
  );
}
