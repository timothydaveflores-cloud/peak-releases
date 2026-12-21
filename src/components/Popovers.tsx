import React, { useEffect, useRef } from 'react';
import {
  Shield,
  ShieldOff,
  Lock,
  ExternalLink,
  Leaf,
  Moon,
  Sun,
} from 'lucide-react';
import type {
  BrowserTab,
  EcoMode,
  EcoSettings,
  ShieldSettings,
} from '../types/browser';
import { isInternalUrl } from '../data/defaults';
import { extractDomain } from '../utils/bookmarks';

interface ShieldPopoverProps {
  open: boolean;
  onClose: () => void;
  shield: ShieldSettings;
  currentUrl: string;
  sessionBlocked: number;
  isDesktop: boolean;
  onToggleShield: () => void;
  onToggleYoutubeSkip: () => void;
  onToggleDoh: () => void;
  onOpenFullShield: () => void;
}

export function ShieldPopover({
  open,
  onClose,
  shield,
  currentUrl,
  sessionBlocked,
  isDesktop,
  onToggleShield,
  onToggleYoutubeSkip,
  onToggleDoh,
  onOpenFullShield,
}: ShieldPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  if (!open) return null;

  const domain = extractDomain(currentUrl);
  const isInternal = isInternalUrl(currentUrl);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Peak Shield and ad-blocker controls"
      className="fixed sm:absolute right-3 sm:right-0 top-[96px] sm:top-full sm:mt-2 w-[312px] max-w-[calc(100vw-24px)] z-50 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-xl overflow-hidden"
    >
      <div className="p-4 border-b border-[var(--vesper-border)] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-display font-semibold text-sm">
            {shield.enabled ? (
              <Shield className="w-4 h-4 text-[var(--vesper-success)] shrink-0" />
            ) : (
              <ShieldOff className="w-4 h-4 text-[var(--vesper-text-subtle)] shrink-0" />
            )}
            <span className="truncate">Peak Shield</span>
          </div>
          <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5 truncate">
            {isInternal ? 'Internal browser page' : domain}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleShield}
          className={`px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            shield.enabled
              ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)]'
              : 'bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] border border-[var(--vesper-border)]'
          }`}
        >
          {shield.enabled ? 'On' : 'Off'}
        </button>
      </div>

      <div className="p-4 border-b border-[var(--vesper-border)]">
        {isDesktop ? (
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="text-2xl font-display font-semibold tabular-nums leading-none">
                {sessionBlocked}
              </p>
              <p className="text-xs text-[var(--vesper-text-muted)] mt-1">
                Ads &amp; trackers blocked this session
              </p>
            </div>
            <span className="text-[11px] font-medium text-[var(--vesper-success)] whitespace-nowrap">
              Live
            </span>
          </div>
        ) : (
          <p className="text-xs text-[var(--vesper-text-muted)] leading-relaxed">
            Network ad blocking &amp; encrypted DNS run in Peak Desktop (Windows app). This web preview only embeds sites inside a browser sandbox.
          </p>
        )}
      </div>

      <div className="divide-y divide-[var(--vesper-border)]">
        <button
          type="button"
          disabled={!shield.enabled}
          onClick={onToggleYoutubeSkip}
          className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--vesper-surface-hover)] transition-colors disabled:opacity-50 cursor-pointer"
        >
          <span className="text-xs font-medium truncate">YouTube ad skipper</span>
          <span
            className={`text-xs font-medium whitespace-nowrap shrink-0 ${
              shield.enabled && shield.youtubeSkipEnabled
                ? 'text-[var(--vesper-success)]'
                : 'text-[var(--vesper-text-subtle)]'
            }`}
          >
            {shield.enabled && shield.youtubeSkipEnabled ? 'On' : 'Off'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleDoh}
          className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--vesper-surface-hover)] transition-colors cursor-pointer"
        >
          <span className="text-xs font-medium truncate">Encrypted DNS (DoH)</span>
          <span
            className={`text-xs font-medium whitespace-nowrap shrink-0 ${
              shield.dohEnabled
                ? 'text-[var(--vesper-success)]'
                : 'text-[var(--vesper-text-subtle)]'
            }`}
          >
            {shield.dohEnabled ? 'On' : 'Off'}
          </span>
        </button>
      </div>

      <div className="p-3 bg-[var(--vesper-chrome)] border-t border-[var(--vesper-border)] flex items-center justify-between">
        <span className="text-[11px] text-[var(--vesper-text-muted)] flex items-center gap-1.5">
          <Lock className="w-3 h-3" />
          {shield.customRules.filter((r) => r.enabled).length} custom rules
        </span>
        <button
          type="button"
          onClick={() => {
            onOpenFullShield();
            onClose();
          }}
          className="text-xs font-medium text-[var(--vesper-accent)] hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Manage rules
          <ExternalLink className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

interface EcoPopoverProps {
  open: boolean;
  onClose: () => void;
  eco: EcoSettings;
  tabs: BrowserTab[];
  onUpdateEco: (patch: Partial<EcoSettings>) => void;
  onSleepAllIdle: () => void;
  onWakeAllTabs?: () => void;
  onOpenFullEco: () => void;
}

export function EcoPopover({
  open,
  onClose,
  eco,
  tabs,
  onUpdateEco,
  onSleepAllIdle,
  onWakeAllTabs,
  onOpenFullEco,
}: EcoPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  if (!open) return null;

  const sleepingCount = tabs.filter((t) => t.sleeping).length;
  const keptAwakeCount = tabs.filter((t) => t.keepAwake && !isInternalUrl(t.url)).length;

  const modes: { id: EcoMode; label: string; timeout: number }[] = [
    { id: 'eco', label: 'Eco Hold', timeout: 60 },
    { id: 'balanced', label: 'Balanced', timeout: 300 },
    { id: 'performance', label: 'Perf', timeout: 1800 },
  ];

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Tabs and idle sleep controls"
      className="fixed sm:absolute right-3 sm:right-0 top-[96px] sm:top-full sm:mt-2 w-[300px] max-w-[calc(100vw-24px)] z-50 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-xl overflow-hidden"
    >
      <div className="p-4 border-b border-[var(--vesper-border)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display font-semibold text-sm">
            <Leaf className="w-4 h-4 text-[var(--vesper-success)]" />
            <span>Tabs &amp; Sleep</span>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-[var(--vesper-text-muted)]">
            {tabs.length} open
          </span>
        </div>

        <p className="text-xs text-[var(--vesper-text-muted)]">
          {keptAwakeCount} never sleep · {sleepingCount} asleep. Inactive tabs sleep by default unless set to Keep awake.
        </p>

        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)]">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() =>
                onUpdateEco({ mode: m.id, idleTimeoutSeconds: m.timeout })
              }
              className={`py-1.5 text-[11px] font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] cursor-pointer transition-colors ${
                eco.mode === m.id
                  ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-sm'
                  : 'text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onSleepAllIdle}
            className="py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Moon className="w-3.5 h-3.5" />
            Sleep idle
          </button>
          <button
            type="button"
            onClick={() => onWakeAllTabs?.()}
            className="py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sun className="w-3.5 h-3.5 text-[var(--vesper-warning)]" />
            Wake all
          </button>
        </div>
      </div>

      <div className="p-3 bg-[var(--vesper-chrome)] flex items-center justify-between">
        <span className="text-[11px] text-[var(--vesper-text-muted)] tabular-nums">
          Sleep timer{' '}
          {eco.idleTimeoutSeconds >= 60
            ? `${Math.round(eco.idleTimeoutSeconds / 60)} min`
            : `${eco.idleTimeoutSeconds}s`}
        </span>
        <button
          type="button"
          onClick={() => {
            onOpenFullEco();
            onClose();
          }}
          className="text-xs font-medium text-[var(--vesper-accent)] hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Manage tabs
          <ExternalLink className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
