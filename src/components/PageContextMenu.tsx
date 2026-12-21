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
} from 'lucide-react';
import type { PageContextMenuPayload } from '../types/browser';

interface PageContextMenuProps {
  menu: PageContextMenuPayload | null;
  onClose: () => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onOpenInNewTab: (url: string) => void;
  onOpenInNewWindow: (url: string) => void;
  onSearchGoogle: (query: string) => void;
  onEditAction: (webContentsId: number, action: 'cut' | 'copy' | 'paste' | 'selectAll') => void;
  onDownloadUrl: (webContentsId: number, url: string) => void;
  onInspect: (webContentsId: number, x: number, y: number) => void;
}

export function PageContextMenu({
  menu,
  onClose,
  onBack,
  onForward,
  onReload,
  onOpenInNewTab,
  onOpenInNewWindow,
  onSearchGoogle,
  onEditAction,
  onDownloadUrl,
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

  const left = Math.max(8, Math.min(menu.x, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 270));
  const top = Math.max(8, Math.min(menu.y, (typeof window !== 'undefined' ? window.innerHeight : 800) - 360));
  const hasImage = Boolean(menu.srcURL) && (menu.mediaType === 'image' || !menu.linkURL);
  const selected = menu.selectionText.trim();

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      ref={ref}
      role="menu"
      style={{ left, top }}
      className="fixed z-50 w-[262px] rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-xl py-1.5 text-xs"
    >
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
                if (menu.isEditable) onEditAction(menu.webContentsId, 'copy');
                else if (selected) void copyText(selected);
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

      <div className="py-0.5">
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
  );
}
