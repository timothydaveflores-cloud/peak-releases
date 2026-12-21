import React, { useState } from 'react';
import { RefreshCw, Download, CheckCircle2, AlertCircle } from 'lucide-react';
import type { UpdateStatus } from '../../types/browser';

interface UpdatesPageProps {
  status: UpdateStatus | null;
  onStatus: (s: UpdateStatus) => void;
}

export function UpdatesPage({ status, onStatus }: UpdatesPageProps) {
  const bridge = typeof window !== 'undefined' ? window.peakDesktop : undefined;
  const [busy, setBusy] = useState(false);

  const state = status?.state ?? 'idle';
  const packaged = status?.packaged ?? false;

  const check = async () => {
    if (!bridge?.checkForUpdates) return;
    setBusy(true);
    try {
      const next = await bridge.checkForUpdates();
      if (next) onStatus(next);
    } finally {
      setBusy(false);
    }
  };

  let headline = 'Peak is up to date.';
  if (!bridge?.isElectron) headline = 'Updates are available in the Peak desktop app.';
  else if (!packaged) headline = 'Updates are only checked in the installed app.';
  else if (state === 'checking') headline = 'Checking for updates…';
  else if (state === 'downloading') headline = `Downloading Peak ${status?.version ?? ''} (${status?.percent ?? 0}%)`;
  else if (state === 'ready') headline = `Peak ${status?.version ?? ''} is ready to install.`;
  else if (state === 'error') headline = 'Could not check for updates.';
  else if (state === 'idle') headline = 'No update check yet this session.';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll bg-[var(--vesper-canvas)] text-[var(--vesper-text)]">
      <div className="max-w-2xl mx-auto px-6 py-10 space-y-6">
        <div>
          <h1 className="font-display font-semibold text-2xl">Updates</h1>
          <p className="text-sm text-[var(--vesper-text-muted)] mt-1">
            Peak downloads updates in the background and never restarts on its own. The update installs
            the next time you close Peak, or right now if you choose.
          </p>
        </div>

        <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-5 space-y-4">
          <div className="flex items-center gap-3">
            {state === 'ready' ? (
              <CheckCircle2 className="w-5 h-5 text-[var(--vesper-success)]" />
            ) : state === 'error' ? (
              <AlertCircle className="w-5 h-5 text-[var(--vesper-danger)]" />
            ) : state === 'downloading' ? (
              <Download className="w-5 h-5 text-[var(--vesper-accent)]" />
            ) : (
              <RefreshCw className={`w-5 h-5 text-[var(--vesper-accent)] ${state === 'checking' || busy ? 'animate-spin' : ''}`} />
            )}
            <div>
              <p className="text-sm font-medium">{headline}</p>
              <p className="text-xs text-[var(--vesper-text-subtle)]">
                Installed version: {status?.currentVersion ?? 'unknown'}
              </p>
            </div>
          </div>

          {state === 'downloading' && (
            <div className="h-1.5 w-full rounded-full bg-[var(--vesper-border)] overflow-hidden">
              <div
                className="h-full bg-[var(--vesper-accent)] transition-all duration-200"
                style={{ width: `${status?.percent ?? 0}%` }}
              />
            </div>
          )}

          {state === 'error' && status?.error && (
            <p className="text-xs text-[var(--vesper-danger)] break-words">{status.error}</p>
          )}

          <div className="flex flex-wrap gap-2">
            {state === 'ready' ? (
              <button
                type="button"
                onClick={() => void bridge?.installUpdate?.()}
                className="px-4 py-2 text-xs font-semibold rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] cursor-pointer"
              >
                Restart and install now
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void check()}
              disabled={busy || !packaged || state === 'checking' || state === 'downloading' || state === 'ready'}
              className="px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] disabled:opacity-40 cursor-pointer"
            >
              Check for updates
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
