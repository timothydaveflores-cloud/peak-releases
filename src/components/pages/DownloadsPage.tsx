import React, { useMemo, useState } from 'react';
import { Download, FolderOpen, Trash2, X } from 'lucide-react';
import type { DownloadEntry } from '../../types/browser';

interface DownloadsPageProps {
  downloads: DownloadEntry[];
  onCancel: (id: string) => void;
  onShowInFolder: (id: string) => void;
  onOpenFile: (id: string) => void;
  onRemove: (id: string) => void;
  onClearCompleted: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DownloadsPage({
  downloads,
  onCancel,
  onShowInFolder,
  onOpenFile,
  onRemove,
  onClearCompleted,
}: DownloadsPageProps) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? downloads.filter((d) => d.filename.toLowerCase().includes(q)) : downloads;
  }, [downloads, query]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll bg-[var(--vesper-canvas)]">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--vesper-border)] pb-4">
          <div>
            <h1 className="font-display font-semibold text-2xl">Downloads</h1>
            <p className="text-xs text-[var(--vesper-text-muted)] mt-1">History saved per profile (metadata only).</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter files..."
              className="px-3 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]"
            />
            <button
              type="button"
              onClick={onClearCompleted}
              className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
            >
              Clear finished
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-10 text-center text-xs text-[var(--vesper-text-muted)]">
            <Download className="w-6 h-6 mx-auto mb-2 opacity-60" />
            No downloads yet.
          </div>
        ) : (
          <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] divide-y divide-[var(--vesper-border)]">
            {filtered.map((dl) => {
              const pct = dl.totalBytes > 0 ? Math.min(100, Math.round((dl.receivedBytes / dl.totalBytes) * 100)) : 0;
              return (
                <div key={dl.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium truncate">{dl.filename}</p>
                    <p className="text-[11px] text-[var(--vesper-text-subtle)] tabular-nums">
                      {dl.state === 'progressing'
                        ? `${formatBytes(dl.receivedBytes)}${dl.totalBytes > 0 ? ` / ${formatBytes(dl.totalBytes)} (${pct}%)` : ''}`
                        : `${dl.state} · ${formatBytes(dl.receivedBytes)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {dl.state === 'progressing' && (
                      <button type="button" onClick={() => onCancel(dl.id)} className="p-1.5 rounded border border-[var(--vesper-border)] hover:text-[var(--vesper-danger)] cursor-pointer" title="Cancel">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {dl.canShow && (
                      <>
                        <button type="button" onClick={() => onOpenFile(dl.id)} className="px-2.5 py-1 text-xs rounded border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer">
                          Open
                        </button>
                        <button type="button" onClick={() => onShowInFolder(dl.id)} className="p-1.5 rounded border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer" title="Show in folder">
                          <FolderOpen className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button type="button" onClick={() => onRemove(dl.id)} className="p-1.5 rounded border border-[var(--vesper-border)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] cursor-pointer" title="Remove">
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
  );
}
