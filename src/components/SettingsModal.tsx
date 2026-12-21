import React, { useEffect, useState } from 'react';
import { X, FolderOpen, RotateCcw, Minus, Plus, Trash2, Settings, Home } from 'lucide-react';
import type { DownloadSettingsState, HomeSettingsState, SitePermissionRule } from '../types/browser';

interface SettingsModalProps {
  open: boolean;
  homeSettings?: HomeSettingsState;
  onChangeHomeSettings?: (next: HomeSettingsState) => void;
  siteZoomMap: Record<string, number>;
  sitePermissions?: SitePermissionRule[];
  onToggleSitePermission?: (id: string) => void;
  onRemoveSitePermission?: (id: string) => void;
  onChangeSiteZoom: (domain: string, nextZoom: number) => void;
  onResetAllZoom: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  homeSettings,
  onChangeHomeSettings,
  siteZoomMap,
  sitePermissions = [],
  onToggleSitePermission,
  onRemoveSitePermission,
  onChangeSiteZoom,
  onResetAllZoom,
  onClose,
}: SettingsModalProps) {
  const [dlSettings, setDlSettings] = useState<DownloadSettingsState | null>(null);
  const isDesktop =
    typeof window !== 'undefined' && Boolean(window.peakDesktop?.isElectron);

  useEffect(() => {
    if (!open || !isDesktop || !window.peakDesktop?.getDownloadSettings) return;
    let active = true;
    void window.peakDesktop
      .getDownloadSettings()
      .then((res) => {
        if (active && res) setDlSettings(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, isDesktop]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const zoomEntries = Object.entries(siteZoomMap).sort((a, b) => a[0].localeCompare(b[0]));

  const handleToggleAsk = async () => {
    if (!dlSettings || !window.peakDesktop?.setDownloadSettings) return;
    const res = await window.peakDesktop.setDownloadSettings({
      askEveryTime: !dlSettings.askEveryTime,
    });
    if (res) setDlSettings(res);
  };

  const handlePickFolder = async () => {
    if (!window.peakDesktop?.pickDownloadFolder) return;
    const res = await window.peakDesktop.pickDownloadFolder();
    if (res) setDlSettings(res);
  };

  const handleResetFolder = async () => {
    if (!window.peakDesktop?.setDownloadSettings) return;
    const res = await window.peakDesktop.setDownloadSettings({ defaultDir: '' });
    if (res) setDlSettings(res);
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-label="Peak Settings"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[84dvh] flex flex-col rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[var(--vesper-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[var(--vesper-accent)]" />
            <div>
              <h2 className="font-display font-semibold text-sm">Settings — Home, Downloads &amp; Sites</h2>
              <p className="text-[11px] text-[var(--vesper-text-muted)]">
                Configure your Home page, downloads, per-site zoom, and permissions.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll p-5 space-y-6">
          {/* Home Page Section */}
          {homeSettings && onChangeHomeSettings && (
            <section className="space-y-3">
              <h3 className="font-display font-semibold text-xs uppercase tracking-wider text-[var(--vesper-text-subtle)] flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5" />
                Home Page
              </h3>
              <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] p-3.5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeHomeSettings({ ...homeSettings, mode: 'peak' })}
                    className={`px-3 py-1.5 rounded-[var(--vesper-radius-sm)] border font-medium cursor-pointer ${
                      homeSettings.mode === 'peak'
                        ? 'border-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                        : 'border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text-muted)]'
                    }`}
                  >
                    Peak Home (Default)
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeHomeSettings({ ...homeSettings, mode: 'custom' })}
                    className={`px-3 py-1.5 rounded-[var(--vesper-radius-sm)] border font-medium cursor-pointer ${
                      homeSettings.mode === 'custom'
                        ? 'border-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                        : 'border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text-muted)]'
                    }`}
                  >
                    Custom URL
                  </button>
                </div>
                {homeSettings.mode === 'custom' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={homeSettings.customUrl}
                      onChange={(e) =>
                        onChangeHomeSettings({ ...homeSettings, customUrl: e.target.value })
                      }
                      placeholder="https://www.google.com"
                      className="w-full px-3 py-1.5 text-xs font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
                    />
                    <label className="flex items-center gap-2 text-[11px] text-[var(--vesper-text-muted)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={homeSettings.useForNewTab}
                        onChange={(e) =>
                          onChangeHomeSettings({ ...homeSettings, useForNewTab: e.target.checked })
                        }
                        className="accent-[var(--vesper-accent)]"
                      />
                      Also open this custom URL on new tabs (Ctrl+T)
                    </label>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Downloads Section */}
          <section className="space-y-3">
            <h3 className="font-display font-semibold text-xs uppercase tracking-wider text-[var(--vesper-text-subtle)]">
              Downloads
            </h3>
            {isDesktop && dlSettings ? (
              <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] divide-y divide-[var(--vesper-border)]">
                <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">Default save folder</p>
                    <p
                      className="text-[11px] font-mono text-[var(--vesper-text-muted)] truncate mt-0.5"
                      title={dlSettings.effectiveDir}
                    >
                      {dlSettings.effectiveDir}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handlePickFolder()}
                      className="px-2.5 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={() => void window.peakDesktop?.openDownloadFolder?.()}
                      className="px-2.5 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                    >
                      Open
                    </button>
                    {dlSettings.defaultDir && (
                      <button
                        type="button"
                        onClick={() => void handleResetFolder()}
                        title="Reset to Windows Downloads folder"
                        className="p-1.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold">Ask where to save each file</p>
                    <p className="text-[11px] text-[var(--vesper-text-muted)] mt-0.5">
                      Show a Save As dialog before every download starts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleAsk()}
                    className={`px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 cursor-pointer ${
                      dlSettings.askEveryTime
                        ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                        : 'border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text-muted)]'
                    }`}
                  >
                    {dlSettings.askEveryTime ? 'Enabled' : 'Off'}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--vesper-text-muted)]">
                Download folder settings are available in Peak Desktop (.exe).
              </p>
            )}
          </section>

          {/* Per-Site Zoom Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-semibold text-xs uppercase tracking-wider text-[var(--vesper-text-subtle)]">
                Saved Site Zoom Levels ({zoomEntries.length})
              </h3>
              {zoomEntries.length > 0 && (
                <button
                  type="button"
                  onClick={onResetAllZoom}
                  className="text-[11px] font-medium text-[var(--vesper-danger)] hover:underline cursor-pointer"
                >
                  Reset all
                </button>
              )}
            </div>

            {zoomEntries.length === 0 ? (
              <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] p-5 text-center text-xs text-[var(--vesper-text-muted)]">
                No custom zoom levels saved yet. Hold <kbd className="font-mono px-1 rounded border border-[var(--vesper-border)]">Ctrl</kbd> + scroll mouse wheel (or press <kbd className="font-mono px-1 rounded border border-[var(--vesper-border)]">Ctrl +</kbd> / <kbd className="font-mono px-1 rounded border border-[var(--vesper-border)]">Ctrl −</kbd>) on any site to save one.
              </div>
            ) : (
              <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] divide-y divide-[var(--vesper-border)]">
                {zoomEntries.map(([domain, zoom]) => (
                  <div
                    key={domain}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="font-mono truncate flex-1">{domain}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onChangeSiteZoom(domain, Math.max(0.5, Number((zoom - 0.1).toFixed(2))))}
                        aria-label={`Zoom out ${domain}`}
                        className="p-1 rounded border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="min-w-[44px] text-center font-mono tabular-nums text-[11px]">
                        {Math.round(zoom * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => onChangeSiteZoom(domain, Math.min(2.5, Number((zoom + 0.1).toFixed(2))))}
                        aria-label={`Zoom in ${domain}`}
                        className="p-1 rounded border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeSiteZoom(domain, 1)}
                        title="Reset to 100%"
                        aria-label={`Remove saved zoom for ${domain}`}
                        className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] ml-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Per-Site Permissions Section */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--vesper-text-muted)]">
              Saved Site Permissions ({sitePermissions.length})
            </h3>
            {sitePermissions.length === 0 ? (
              <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] p-5 text-center text-xs text-[var(--vesper-text-muted)]">
                No site permissions saved yet. Click the lock icon in the address bar on any site to configure Camera, Mic, Location, or Notifications.
              </div>
            ) : (
              <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] divide-y divide-[var(--vesper-border)]">
                {sitePermissions.map((rule) => (
                  <div
                    key={rule.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono truncate">{rule.origin}</p>
                      <p className="text-[10px] text-[var(--vesper-text-muted)] capitalize">
                        {rule.permission.replace('-', ' ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onToggleSitePermission && (
                        <button
                          type="button"
                          onClick={() => onToggleSitePermission(rule.id)}
                          className={`px-2 py-1 text-[10px] font-medium rounded border capitalize cursor-pointer ${
                            rule.decision === 'allow'
                              ? 'border-[var(--vesper-success)]/40 bg-[var(--vesper-accent-soft)] text-[var(--vesper-success)]'
                              : 'border-[var(--vesper-danger)]/40 bg-[var(--vesper-danger)]/10 text-[var(--vesper-danger)]'
                          }`}
                        >
                          {rule.decision}
                        </button>
                      )}
                      {onRemoveSitePermission && (
                        <button
                          type="button"
                          onClick={() => onRemoveSitePermission(rule.id)}
                          title="Reset to Ask"
                          aria-label={`Remove ${rule.permission} rule for ${rule.origin}`}
                          className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
