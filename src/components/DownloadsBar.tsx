import React from 'react';
import { Download, FolderOpen, X, CheckCircle2, AlertCircle } from 'lucide-react';
import type { DownloadEntry } from '../types/browser';

interface DownloadsBarProps {
  downloads: DownloadEntry[];
  onCancel: (id: string) => void;
  onShowInFolder: (id: string) => void;
  onOpenFile: (id: string) => void;
  onDismiss: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DownloadsBar({
  downloads,
  onCancel,
  onShowInFolder,
  onOpenFile,
  onDismiss,
}: DownloadsBarProps) {
  if (downloads.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Recent downloads"
      className="px-3 py-2 bg-[var(--vesper-chrome)] border-t border-[var(--vesper-border)] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0 z-20"
    >
      <div className="flex items-center gap-2 flex-1 min-w-0">
        {downloads.slice(0, 4).map((dl) => {
          const pct =
            dl.totalBytes > 0
              ? Math.min(100, Math.round((dl.receivedBytes / dl.totalBytes) * 100))
              : 0;
          return (
            <div
              key={dl.id}
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] min-w-[200px] max-w-[280px] shrink-0"
            >
              {dl.state === 'completed' ? (
                <CheckCircle2 className="w-4 h-4 text-[var(--vesper-success)] shrink-0" />
              ) : dl.state === 'cancelled' || dl.state === 'interrupted' ? (
                <AlertCircle className="w-4 h-4 text-[var(--vesper-danger)] shrink-0" />
              ) : (
                <Download className="w-4 h-4 text-[var(--vesper-accent)] shrink-0" />
              )}

              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-medium text-[var(--vesper-text)] truncate" title={dl.filename}>
                  {dl.filename}
                </p>
                {dl.state === 'progressing' ? (
                  <div className="mt-1 space-y-0.5">
                    <div className="h-1 w-full rounded-full bg-[var(--vesper-border)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--vesper-accent)] transition-all duration-150"
                        style={{ width: `${dl.totalBytes > 0 ? pct : 35}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-[var(--vesper-text-subtle)] tabular-nums">
                      {formatBytes(dl.receivedBytes)}
                      {dl.totalBytes > 0 ? ` / ${formatBytes(dl.totalBytes)} (${pct}%)` : ''}
                    </p>
                  </div>
                ) : (
                  <p className="text-[10px] text-[var(--vesper-text-subtle)] capitalize">
                    {dl.state === 'completed'
                      ? `Done · ${formatBytes(dl.receivedBytes)}`
                      : dl.state}
                  </p>
                )}
              </div>

              {dl.state === 'progressing' ? (
                <button
                  type="button"
                  onClick={() => onCancel(dl.id)}
                  title="Cancel download"
                  aria-label={`Cancel ${dl.filename}`}
                  className="p-1 text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : dl.canShow ? (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenFile(dl.id)}
                    className="px-1.5 py-0.5 text-[10px] font-medium rounded border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => onShowInFolder(dl.id)}
                    title="Show in folder"
                    aria-label={`Show ${dl.filename} in folder`}
                    className="p-1 text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-text)] cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Hide downloads bar"
        title="Hide downloads bar"
        className="p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-subtle)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
