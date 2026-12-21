import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Leaf,
  Moon,
  Sun,
  Pin,
  Plus,
  X,
  Gauge,
  Zap,
  RefreshCw,
  Activity,
} from 'lucide-react';
import type {
  BrowserTab,
  EcoMode,
  EcoSettings,
  GpuSettingsState,
  PeakMemoryMetrics,
} from '../../types/browser';
import { isInternalUrl } from '../../data/defaults';
import { extractDomain } from '../../utils/bookmarks';

interface EcoPageProps {
  eco: EcoSettings;
  tabs: BrowserTab[];
  activeTabId: string;
  onUpdateEco: (patch: Partial<EcoSettings>) => void;
  onSleepAllIdle: () => void;
  onWakeAllTabs: () => void;
  onBulkTabSleepAction: (
    tabIds: string[],
    action: 'sleep' | 'wake' | 'keep-awake' | 'auto-sleep'
  ) => void;
  onToggleTabSleep: (tabId: string) => void;
  onToggleTabKeepAwake: (tabId: string) => void;
  onToggleTabPin: (tabId: string) => void;
  onSelectTab: (tabId: string) => void;
}

const MODE_OPTIONS: {
  id: EcoMode;
  label: string;
  subtitle: string;
  defaultTimeout: number;
  icon: typeof Leaf;
}[] = [
  {
    id: 'eco',
    label: 'Eco Hold',
    subtitle: 'Inverter-style low power: sleeps idle tabs after 60s and unloads inactive frames.',
    defaultTimeout: 60,
    icon: Leaf,
  },
  {
    id: 'balanced',
    label: 'Balanced',
    subtitle: 'Good everyday balance: sleeps background web tabs after 5 minutes idle.',
    defaultTimeout: 300,
    icon: Gauge,
  },
  {
    id: 'performance',
    label: 'Performance',
    subtitle: 'Keeps tabs warm longer for instant switching (manual sleep still available).',
    defaultTimeout: 1800,
    icon: Zap,
  },
];

function formatIdleAge(timestamp: number): string {
  const secs = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

export function EcoPage({
  eco,
  tabs,
  activeTabId,
  onUpdateEco,
  onSleepAllIdle,
  onWakeAllTabs,
  onBulkTabSleepAction,
  onToggleTabSleep,
  onToggleTabKeepAwake,
  onToggleTabPin,
  onSelectTab,
}: EcoPageProps) {
  const [domainInput, setDomainInput] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [memMetrics, setMemMetrics] = useState<PeakMemoryMetrics | null>(null);
  const [memLoading, setMemLoading] = useState(false);
  const [gpuSettings, setGpuSettings] = useState<GpuSettingsState | null>(null);
  const isDesktop =
    typeof window !== 'undefined' && Boolean(window.peakDesktop?.isElectron);

  useEffect(() => {
    if (!isDesktop || !window.peakDesktop?.getGpuSettings) return;
    void window.peakDesktop.getGpuSettings().then((s) => {
      if (s) setGpuSettings(s);
    }).catch(() => {});
  }, [isDesktop]);

  const refreshMemory = useCallback(async () => {
    const fn = window.peakDesktop?.getMemoryMetrics;
    if (!fn) return;
    setMemLoading(true);
    try {
      const next = await fn();
      if (next) setMemMetrics(next);
    } finally {
      setMemLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isDesktop) return;
    void refreshMemory();
    const id = window.setInterval(() => void refreshMemory(), 8000);
    return () => window.clearInterval(id);
  }, [isDesktop, refreshMemory]);

  const stats = useMemo(() => {
    const sleepingTabs = tabs.filter((t) => t.sleeping);
    const pinnedTabs = tabs.filter((t) => t.pinned);
    const keptAwakeTabs = tabs.filter((t) => t.keepAwake && !isInternalUrl(t.url));
    const webTabIds = tabs.filter((t) => !isInternalUrl(t.url)).map((t) => t.id);
    return {
      total: tabs.length,
      sleepingCount: sleepingTabs.length,
      awakeCount: tabs.length - sleepingTabs.length,
      pinnedCount: pinnedTabs.length,
      keptAwakeCount: keptAwakeTabs.length,
      webTabIds,
    };
  }, [tabs]);

  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => stats.webTabIds.includes(id)),
    [selectedIds, stats.webTabIds]
  );

  const toggleSelectTab = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllWeb = () => {
    if (
      stats.webTabIds.length > 0 &&
      validSelectedIds.length === stats.webTabIds.length
    ) {
      setSelectedIds([]);
    } else {
      setSelectedIds(stats.webTabIds);
    }
  };

  const runBulkAction = (
    ids: string[],
    action: 'sleep' | 'wake' | 'keep-awake' | 'auto-sleep',
    clearSelection = false
  ) => {
    if (ids.length === 0) return;
    onBulkTabSleepAction(ids, action);
    if (clearSelection) setSelectedIds([]);
  };

  const handleSelectMode = (option: (typeof MODE_OPTIONS)[number]) => {
    onUpdateEco({
      mode: option.id,
      idleTimeoutSeconds: option.defaultTimeout,
    });
  };

  const handleAddDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = domainInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    if (!cleaned || eco.neverSleepDomains.includes(cleaned)) return;
    onUpdateEco({
      neverSleepDomains: [...eco.neverSleepDomains, cleaned],
    });
    setDomainInput('');
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll bg-[var(--vesper-canvas)]">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--vesper-border)] pb-5">
          <div>
            <h1 className="font-display font-semibold text-2xl tracking-tight">
              Tabs &amp; Sleep
            </h1>
            <p className="text-sm text-[var(--vesper-text-muted)] mt-1">
              By default, inactive tabs unload to save RAM. Turn on <strong className="text-[var(--vesper-text)]">Never sleep</strong> on any tab (like music, streams, or live dashboards) to keep it running live in the background.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {stats.sleepingCount > 0 && (
              <button
                type="button"
                onClick={onWakeAllTabs}
                className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Sun className="w-3.5 h-3.5 text-[var(--vesper-warning)]" />
                Wake All
              </button>
            )}
            <button
              type="button"
              onClick={onSleepAllIdle}
              className="px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Moon className="w-3.5 h-3.5" />
              Sleep All Idle
            </button>
          </div>
        </div>

        {/* Clean Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border border-[var(--vesper-border)] rounded-[var(--vesper-radius)] bg-[var(--vesper-surface)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--vesper-border)]">
          <div className="p-4">
            <p className="text-xs text-[var(--vesper-text-muted)]">Open tabs</p>
            <p className="font-display font-semibold text-2xl tabular-nums mt-1">
              {stats.total}
            </p>
            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
              In current profile
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[var(--vesper-text-muted)]">Kept awake</p>
            <p className="font-display font-semibold text-2xl tabular-nums mt-1">
              {stats.keptAwakeCount}
            </p>
            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
              Never sleep · Live
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[var(--vesper-text-muted)]">Marked asleep</p>
            <p className="font-display font-semibold text-2xl tabular-nums mt-1">
              {stats.sleepingCount}
            </p>
            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
              Click tab to resume
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[var(--vesper-text-muted)]">Idle timer</p>
            <p className="font-display font-semibold text-2xl tabular-nums mt-1">
              {eco.idleTimeoutSeconds >= 60
                ? `${Math.round(eco.idleTimeoutSeconds / 60)}m`
                : `${eco.idleTimeoutSeconds}s`}
            </p>
            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
              Before auto-sleep
            </p>
          </div>
        </div>

        {/* Real Live Electron RAM Usage */}
        <section className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-semibold text-sm flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[var(--vesper-accent)]" />
                Live Peak Memory Usage
              </h2>
              <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                {isDesktop
                  ? 'Real OS working-set RAM pulled directly from Electron (no estimates).'
                  : 'Available inside the Peak Desktop (.exe) app.'}
              </p>
            </div>
            {isDesktop && (
              <button
                type="button"
                onClick={() => void refreshMemory()}
                disabled={memLoading}
                className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${memLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            )}
          </div>

          {isDesktop && memMetrics ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-3 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)]">
                  <p className="text-[11px] text-[var(--vesper-text-muted)]">Total RAM</p>
                  <p className="font-display font-semibold text-lg tabular-nums mt-0.5">
                    {memMetrics.totalMB} MB
                  </p>
                </div>
                <div className="p-3 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)]">
                  <p className="text-[11px] text-[var(--vesper-text-muted)]">Browser UI</p>
                  <p className="font-display font-semibold text-lg tabular-nums mt-0.5">
                    {memMetrics.browserMB} MB
                  </p>
                </div>
                <div className="p-3 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)]">
                  <p className="text-[11px] text-[var(--vesper-text-muted)]">GPU Process</p>
                  <p className="font-display font-semibold text-lg tabular-nums mt-0.5">
                    {memMetrics.gpuMB} MB
                  </p>
                </div>
                <div className="p-3 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)]">
                  <p className="text-[11px] text-[var(--vesper-text-muted)]">Web Tabs</p>
                  <p className="font-display font-semibold text-lg tabular-nums mt-0.5">
                    {memMetrics.rendererMB} MB
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-[var(--vesper-text-subtle)] tabular-nums">
                {memMetrics.processCount} running Chromium processes · Auto-refreshes every 8s while open.
              </p>
            </div>
          ) : (
            <p className="text-xs text-[var(--vesper-text-muted)]">
              {isDesktop
                ? 'Reading live process metrics…'
                : 'Open Tabs & Sleep inside Peak Desktop (.exe) to see real MB used by every Chromium process.'}
            </p>
          )}
        </section>

        {/* Inverter Mode Selector */}
        <section className="space-y-3">
          <h2 className="font-display font-semibold text-sm">Inverter Power Mode</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = eco.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectMode(opt)}
                  className={`p-4 rounded-[var(--vesper-radius)] border text-left transition-colors cursor-pointer flex flex-col gap-2 ${
                    active
                      ? 'border-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)]'
                      : 'border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-display font-semibold text-sm text-[var(--vesper-text)]">
                      <Icon
                        className={`w-4 h-4 ${
                          active
                            ? 'text-[var(--vesper-accent)]'
                            : 'text-[var(--vesper-text-muted)]'
                        }`}
                      />
                      {opt.label}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--vesper-text-muted)] tabular-nums">
                      {opt.defaultTimeout >= 60
                        ? `${opt.defaultTimeout / 60}m`
                        : `${opt.defaultTimeout}s`}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--vesper-text-muted)] leading-relaxed">
                    {opt.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Fine-Grained Settings */}
        <section className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] divide-y divide-[var(--vesper-border)]">
          <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold">Custom idle sleep delay</p>
              <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                How long an inactive tab stays warm before dropping to sleep.
              </p>
            </div>
            <select
              aria-label="Idle sleep delay"
              value={eco.idleTimeoutSeconds}
              onChange={(e) =>
                onUpdateEco({ idleTimeoutSeconds: Number(e.target.value) })
              }
              className="px-3 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)] cursor-pointer shrink-0"
            >
              <option value={30}>30 seconds</option>
              <option value={60}>1 minute</option>
              <option value={120}>2 minutes</option>
              <option value={300}>5 minutes</option>
              <option value={900}>15 minutes</option>
              <option value={1800}>30 minutes</option>
            </select>
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold">Keep pinned tabs awake</p>
              <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                Prevent pinned tabs (like dashboards or inbox) from auto-sleeping.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateEco({ keepPinnedAwake: !eco.keepPinnedAwake })}
              className={`px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 cursor-pointer ${
                eco.keepPinnedAwake
                  ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                  : 'border border-[var(--vesper-border)] text-[var(--vesper-text-muted)]'
              }`}
            >
              {eco.keepPinnedAwake ? 'Enabled' : 'Off'}
            </button>
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold">Unload background iframes immediately</p>
              <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                Only keeps the active webpage mounted in memory while idle tabs hold zero running scripts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateEco({ autoSleepLoaded: !eco.autoSleepLoaded })}
              className={`px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 cursor-pointer ${
                eco.autoSleepLoaded
                  ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                  : 'border border-[var(--vesper-border)] text-[var(--vesper-text-muted)]'
              }`}
            >
              {eco.autoSleepLoaded ? 'Enabled' : 'Off'}
            </button>
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold">Pause video in hidden tabs</p>
              <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                Automatically pauses playing videos when you switch to another tab (off by default).
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateEco({ pauseHiddenVideos: !eco.pauseHiddenVideos })}
              className={`px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 cursor-pointer ${
                eco.pauseHiddenVideos
                  ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                  : 'border border-[var(--vesper-border)] text-[var(--vesper-text-muted)]'
              }`}
            >
              {eco.pauseHiddenVideos ? 'Enabled' : 'Off'}
            </button>
          </div>

          {isDesktop && gpuSettings && (
            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold">Laptop high-performance GPU</p>
                <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                  Forces the dedicated GPU on dual-GPU laptops (uses more battery).
                  {gpuSettings.restartRequired && (
                    <span className="ml-1 font-medium text-[var(--vesper-warning)]">
                      Restart Peak to apply change.
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !gpuSettings.highPerformanceGpu;
                  void window.peakDesktop?.setGpuSettings?.(next).then((res) => {
                    if (res) setGpuSettings(res);
                  });
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 cursor-pointer ${
                  gpuSettings.highPerformanceGpu
                    ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                    : 'border border-[var(--vesper-border)] text-[var(--vesper-text-muted)]'
                }`}
              >
                {gpuSettings.highPerformanceGpu ? 'Enabled' : 'Off'}
              </button>
            </div>
          )}
        </section>

        {/* Live Open Tabs Table + Bulk Multi-Tab Controller */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-semibold text-sm">Open Tabs Memory State</h2>
              <p className="text-[11px] text-[var(--vesper-text-subtle)] tabular-nums mt-0.5">
                {stats.total} total · {stats.awakeCount} awake · {stats.sleepingCount} sleeping · {stats.keptAwakeCount} never sleep
              </p>
            </div>
            {stats.webTabIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleSelectAllWeb}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                >
                  {validSelectedIds.length === stats.webTabIds.length
                    ? 'Clear selection'
                    : 'Select all web tabs'}
                </button>
                <button
                  type="button"
                  onClick={() => runBulkAction(stats.webTabIds, 'keep-awake')}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1 cursor-pointer"
                >
                  <Sun className="w-3 h-3 text-[var(--vesper-warning)]" />
                  Keep all live
                </button>
                <button
                  type="button"
                  onClick={() => runBulkAction(stats.webTabIds, 'auto-sleep')}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1 cursor-pointer"
                >
                  <Moon className="w-3 h-3 text-[var(--vesper-text-muted)]" />
                  Auto-sleep all
                </button>
              </div>
            )}
          </div>

          {validSelectedIds.length > 0 && (
            <div className="px-3.5 py-2.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-accent)]/35 bg-[var(--vesper-accent-soft)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--vesper-text)] tabular-nums">
                {validSelectedIds.length} tab{validSelectedIds.length === 1 ? '' : 's'} selected
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => runBulkAction(validSelectedIds, 'sleep', true)}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1 cursor-pointer"
                >
                  <Moon className="w-3 h-3" />
                  Sleep selected
                </button>
                <button
                  type="button"
                  onClick={() => runBulkAction(validSelectedIds, 'wake', true)}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1 cursor-pointer"
                >
                  <Sun className="w-3 h-3 text-[var(--vesper-warning)]" />
                  Wake selected
                </button>
                <button
                  type="button"
                  onClick={() => runBulkAction(validSelectedIds, 'keep-awake', true)}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1 cursor-pointer"
                >
                  <Sun className="w-3 h-3" />
                  Keep awake
                </button>
                <button
                  type="button"
                  onClick={() => runBulkAction(validSelectedIds, 'auto-sleep', true)}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                >
                  Allow sleep
                </button>
              </div>
            </div>
          )}

          <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] divide-y divide-[var(--vesper-border)]">
            {tabs.map((tab) => {
              const isActive = tab.id === activeTabId;
              const isInternal = isInternalUrl(tab.url);
              const isKeptAwake = Boolean(tab.keepAwake);
              const isSelected = validSelectedIds.includes(tab.id);
              return (
                <div
                  key={tab.id}
                  className={`px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                    isSelected ? 'bg-[var(--vesper-accent-soft)]/50' : ''
                  }`}
                >
                  {!isInternal ? (
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectTab(tab.id)}
                      aria-label={`Select ${tab.title}`}
                      className="w-3.5 h-3.5 accent-[var(--vesper-accent)] shrink-0 cursor-pointer"
                    />
                  ) : (
                    <span className="w-3.5 shrink-0" />
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    className="flex-1 min-w-[160px] text-left cursor-pointer"
                  >
                    <p className="text-xs font-medium text-[var(--vesper-text)] truncate flex items-center gap-2">
                      <span>{tab.title}</span>
                      {tab.pinned && (
                        <Pin className="w-3 h-3 text-[var(--vesper-accent)] shrink-0" />
                      )}
                      {isKeptAwake && !isInternal && (
                        <Sun className="w-3 h-3 text-[var(--vesper-warning)] shrink-0" />
                      )}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--vesper-text-subtle)] truncate mt-0.5">
                      {extractDomain(tab.url)}
                      <span aria-hidden="true"> · </span>
                      <span className="font-sans">
                        {isActive
                          ? isKeptAwake && !isInternal
                            ? 'Active · Kept awake (never sleeps)'
                            : 'Active · Sleeps when idle'
                          : tab.audible
                          ? 'Playing audio · protected from sleep'
                          : isKeptAwake && !isInternal
                          ? 'Live in background (never sleeps)'
                          : tab.sleeping
                          ? 'Sleeping (0 background RAM)'
                          : isInternal
                          ? 'Lightweight internal page'
                          : `Awake · visited ${formatIdleAge(tab.lastVisited)}`}
                      </span>
                    </p>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isInternal && (
                      <button
                        type="button"
                        onClick={() => onToggleTabKeepAwake(tab.id)}
                        title={
                          isKeptAwake
                            ? 'Allow this tab to auto-sleep when inactive (default)'
                            : 'Keep this tab awake and running live in the background'
                        }
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                          isKeptAwake
                            ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)] border border-[var(--vesper-accent)]/30'
                            : 'border border-[var(--vesper-border)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)]'
                        }`}
                      >
                        {isKeptAwake ? (
                          <>
                            <Moon className="w-3 h-3" />
                            Allow sleep
                          </>
                        ) : (
                          <>
                            <Sun className="w-3 h-3 text-[var(--vesper-warning)]" />
                            Keep awake
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleTabPin(tab.id)}
                      title={tab.pinned ? 'Unpin tab' : 'Pin tab'}
                      className={`p-1.5 rounded-[var(--vesper-radius-sm)] cursor-pointer ${
                        tab.pinned
                          ? 'text-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)]'
                          : 'text-[var(--vesper-text-subtle)] hover:bg-[var(--vesper-surface-hover)]'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>

                    {!isActive && !isInternal && !isKeptAwake && !tab.audible && (
                      <button
                        type="button"
                        onClick={() => onToggleTabSleep(tab.id)}
                        className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        {tab.sleeping ? (
                          <>
                            <Sun className="w-3 h-3 text-[var(--vesper-warning)]" />
                            Wake
                          </>
                        ) : (
                          <>
                            <Moon className="w-3 h-3" />
                            Sleep
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Never-Sleep Domain Allowlist */}
        <section className="space-y-3">
          <div>
            <h2 className="font-display font-semibold text-sm">Never-Sleep Sites</h2>
            <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
              Sites that should always remain warm even in Eco Hold mode.
            </p>
          </div>
          <form onSubmit={handleAddDomain} className="flex gap-2">
            <input
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="e.g. finance.floresops.com"
              className="flex-1 px-3 py-2 text-xs font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>
          <div className="flex flex-wrap gap-2">
            {eco.neverSleepDomains.map((domain) => (
              <span
                key={domain}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)]"
              >
                {domain}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEco({
                      neverSleepDomains: eco.neverSleepDomains.filter((d) => d !== domain),
                    })
                  }
                  aria-label={`Remove ${domain}`}
                  className="text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
