import React, { useEffect, useState } from 'react';
import {
  X,
  Lock,
  AlertTriangle,
  Camera,
  Mic,
  MapPin,
  Bell,
  Monitor,
  KeyRound,
  Copy,
  Check,
  Sparkles,
  Trash2,
  RotateCw,
  Minus,
  Plus,
  RotateCcw,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import type { SitePermissionKey, SitePermissionRule, VaultItem } from '../types/browser';

interface SitePassportModalProps {
  open: boolean;
  origin: string;
  domain: string;
  isPrivate: boolean;
  profileName: string;
  isDesktop: boolean;
  sitePermissions: SitePermissionRule[];
  zoomFactor: number;
  vaultUnlocked: boolean;
  matchingLogins: VaultItem[];
  vaultFillNotice: { ok: boolean; message: string } | null;
  onSetPermission: (origin: string, permission: SitePermissionKey, decision: 'ask' | 'allow' | 'block') => void;
  onZoomChange: (next: number) => void;
  onAutofillLogin: (item: VaultItem) => void;
  onOpenVault: () => void;
  onForgetSite: (origin: string, domain: string) => Promise<boolean>;
  onReloadSite: () => void;
  onClose: () => void;
}

const PERMISSION_ROWS: {
  key: SitePermissionKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'camera', label: 'Camera', icon: Camera },
  { key: 'microphone', label: 'Microphone', icon: Mic },
  { key: 'geolocation', label: 'Location', icon: MapPin },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'display-capture', label: 'Screen Share', icon: Monitor },
];

export function SitePassportModal({
  open,
  origin,
  domain,
  isPrivate,
  profileName,
  isDesktop,
  sitePermissions,
  zoomFactor,
  vaultUnlocked,
  matchingLogins,
  vaultFillNotice,
  onSetPermission,
  onZoomChange,
  onAutofillLogin,
  onOpenVault,
  onForgetSite,
  onReloadSite,
  onClose,
}: SitePassportModalProps) {
  const [confirmForget, setConfirmForget] = useState(false);
  const [forgetting, setForgetting] = useState(false);
  const [forgottenDone, setForgottenDone] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmForget(false);
      setForgetting(false);
      setForgottenDone(false);
      setCopiedKey(null);
    }
  }, [open, origin]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !origin) return null;

  const isHttps = origin.startsWith('https://');

  const getRuleState = (key: SitePermissionKey): 'ask' | 'allow' | 'block' => {
    const rule = sitePermissions.find((r) => r.origin === origin && r.permission === key);
    return rule ? rule.decision : 'ask';
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1500);
    } catch {
      // ignore clipboard error
    }
  };

  const handleForgetConfirm = async () => {
    setForgetting(true);
    try {
      const ok = await onForgetSite(origin, domain);
      if (ok) {
        setConfirmForget(false);
        setForgottenDone(true);
      }
    } finally {
      setForgetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-[2px] flex items-start justify-center p-4 pt-16"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Site Passport"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[82dvh] flex flex-col rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[var(--vesper-border)] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 flex items-start gap-2.5">
            <span
              className={`mt-0.5 p-1.5 rounded-[var(--vesper-radius-sm)] shrink-0 ${
                isHttps
                  ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-success)]'
                  : 'bg-[var(--vesper-canvas)] text-[var(--vesper-warning)]'
              }`}
            >
              {isHttps ? <Lock className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-semibold text-sm truncate">{domain || origin}</h2>
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] text-[var(--vesper-text-muted)]">
                  {isPrivate ? 'Private' : profileName}
                </span>
              </div>
              <p className="text-[11px] font-mono text-[var(--vesper-text-muted)] truncate mt-0.5">
                {isHttps ? 'Secure connection (HTTPS)' : 'Unencrypted connection (HTTP)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Site Passport"
            className="p-1.5 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll p-4 space-y-5">
          {/* Vault Autofill Section */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--vesper-text-muted)] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                Vault Logins
              </h3>
              <button
                type="button"
                onClick={() => {
                  onOpenVault();
                  onClose();
                }}
                className="text-[11px] text-[var(--vesper-accent)] hover:underline flex items-center gap-1 cursor-pointer"
              >
                Open Vault
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            {vaultFillNotice && (
              <div
                className={`px-3 py-2 rounded-[var(--vesper-radius-sm)] border text-[11px] ${
                  vaultFillNotice.ok
                    ? 'border-[var(--vesper-success)]/40 bg-[var(--vesper-accent-soft)] text-[var(--vesper-text)]'
                    : 'border-[var(--vesper-warning)]/40 bg-[var(--vesper-canvas)] text-[var(--vesper-text-muted)]'
                }`}
              >
                {vaultFillNotice.message}
              </div>
            )}

            {!vaultUnlocked ? (
              <div className="rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] p-3 flex items-center justify-between gap-3">
                <span className="text-xs text-[var(--vesper-text-muted)]">
                  Vault is locked. Unlock to autofill saved logins.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onOpenVault();
                    onClose();
                  }}
                  className="px-2.5 py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] shrink-0 cursor-pointer"
                >
                  Unlock
                </button>
              </div>
            ) : matchingLogins.length === 0 ? (
              <div className="rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] p-3 text-xs text-[var(--vesper-text-muted)]">
                No saved Vault logins match <span className="font-mono text-[11px]">{domain}</span>.
              </div>
            ) : (
              <div className="rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] divide-y divide-[var(--vesper-border)]">
                {matchingLogins.map((item) => (
                  <div key={item.id} className="p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{item.title}</p>
                        {item.username && (
                          <p className="text-[11px] font-mono text-[var(--vesper-text-muted)] truncate">
                            {item.username}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onAutofillLogin(item)}
                        disabled={!isDesktop}
                        title={isDesktop ? 'Autofill login form' : 'Autofill works in Peak Desktop (.exe)'}
                        className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] disabled:opacity-50 flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        Autofill
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {item.username && (
                        <button
                          type="button"
                          onClick={() => void handleCopy(`u-${item.id}`, item.username!)}
                          className="px-2 py-1 text-[10px] font-medium rounded border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === `u-${item.id}` ? (
                            <Check className="w-3 h-3 text-[var(--vesper-success)]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          Copy user
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleCopy(`p-${item.id}`, item.secret)}
                        className="px-2 py-1 text-[10px] font-medium rounded border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === `p-${item.id}` ? (
                          <Check className="w-3 h-3 text-[var(--vesper-success)]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        Copy password
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Per-Site Permissions Section */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--vesper-text-muted)] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
              Site Permissions
            </h3>
            <div className="rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] divide-y divide-[var(--vesper-border)]">
              {PERMISSION_ROWS.map(({ key, label, icon: Icon }) => {
                const state = getRuleState(key);
                return (
                  <div
                    key={key}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex items-center gap-2 text-[var(--vesper-text)]">
                      <Icon className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                      {label}
                    </span>
                    <div className="flex items-center gap-0.5 p-0.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-surface)] border border-[var(--vesper-border)]">
                      {(['ask', 'allow', 'block'] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => onSetPermission(origin, key, opt)}
                          className={`px-2 py-0.5 text-[10px] font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] capitalize cursor-pointer transition-colors ${
                            state === opt
                              ? opt === 'allow'
                                ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-success)]'
                                : opt === 'block'
                                  ? 'bg-[var(--vesper-danger)]/15 text-[var(--vesper-danger)]'
                                  : 'bg-[var(--vesper-canvas)] text-[var(--vesper-text)]'
                              : 'text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-text)]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Zoom Quick Control */}
          <section className="flex items-center justify-between gap-3 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] px-3 py-2">
            <span className="text-xs font-medium">Page Zoom</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onZoomChange(Math.max(0.5, Number((zoomFactor - 0.1).toFixed(2))))}
                aria-label="Zoom out"
                className="p-1 rounded border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onZoomChange(1)}
                title="Reset zoom to 100%"
                className="min-w-[44px] px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
              >
                {Math.round(zoomFactor * 100)}%
              </button>
              <button
                type="button"
                onClick={() => onZoomChange(Math.min(2.5, Number((zoomFactor + 0.1).toFixed(2))))}
                aria-label="Zoom in"
                className="p-1 rounded border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
              {Math.abs(zoomFactor - 1) > 0.01 && (
                <button
                  type="button"
                  onClick={() => onZoomChange(1)}
                  aria-label="Reset zoom to 100%"
                  title="Reset zoom to 100%"
                  className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-accent)] cursor-pointer ml-0.5"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>
          </section>

          {/* Signature Feature: Forget This Site */}
          <section className="pt-2 border-t border-[var(--vesper-border)] space-y-2">
            {forgottenDone ? (
              <div className="rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-success)]/40 bg-[var(--vesper-accent-soft)] p-3 flex items-center justify-between gap-2 text-xs">
                <span>Cleared data for <strong>{domain}</strong>.</span>
                <button
                  type="button"
                  onClick={() => {
                    onReloadSite();
                    onClose();
                  }}
                  className="px-2.5 py-1 text-[11px] font-medium rounded bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RotateCw className="w-3 h-3" />
                  Reload
                </button>
              </div>
            ) : !confirmForget ? (
              <button
                type="button"
                onClick={() => setConfirmForget(true)}
                className="w-full px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-danger)]/40 text-[var(--vesper-danger)] hover:bg-[var(--vesper-danger)]/10 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Forget This Site
              </button>
            ) : (
              <div className="rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-danger)]/50 bg-[var(--vesper-canvas)] p-3 space-y-2.5">
                <p className="text-[11px] text-[var(--vesper-text-muted)] leading-relaxed">
                  Wipe cookies, storage, cache, permissions, zoom, and recent history for{' '}
                  <strong className="text-[var(--vesper-text)]">{domain}</strong>? Vault logins stay safe.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={forgetting}
                    onClick={() => setConfirmForget(false)}
                    className="px-2.5 py-1 text-[11px] rounded border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={forgetting}
                    onClick={() => void handleForgetConfirm()}
                    className="px-3 py-1 text-[11px] font-medium rounded bg-[var(--vesper-danger)] text-white hover:opacity-90 disabled:opacity-60 cursor-pointer"
                  >
                    {forgetting ? 'Clearing…' : 'Yes, Forget Site'}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
