import React, { useCallback, useEffect, useState } from 'react';
import {
  Shield,
  ShieldOff,
  Plus,
  Trash2,
  Lock,
  Youtube,
  Camera,
  Mic,
  MapPin,
  Bell,
  MonitorUp,
  HardDrive,
} from 'lucide-react';
import type {
  CustomFilterRule,
  ShieldSettings,
  SitePermissionKey,
  SitePermissionRule,
} from '../../types/browser';

const PERMISSION_LABELS: Record<SitePermissionKey, { label: string; icon: typeof Camera }> = {
  camera: { label: 'Camera', icon: Camera },
  microphone: { label: 'Microphone', icon: Mic },
  geolocation: { label: 'Location', icon: MapPin },
  notifications: { label: 'Notifications', icon: Bell },
  'display-capture': { label: 'Screen Share', icon: MonitorUp },
};

interface ShieldPageProps {
  shield: ShieldSettings;
  sitePermissions: SitePermissionRule[];
  activePartition: string;
  sessionBlocked: number;
  isDesktop: boolean;
  onToggleShield: () => void;
  onToggleYoutubeSkip: () => void;
  onToggleDoh: () => void;
  onAddRule: (domain: string, type: CustomFilterRule['type']) => void;
  onToggleRule: (id: string) => void;
  onDeleteRule: (id: string) => void;
  onToggleSitePermission: (id: string) => void;
  onRemoveSitePermission: (id: string) => void;
}

function formatCacheSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return '< 0.1 MB';
  return `${mb.toFixed(1)} MB`;
}

export function ShieldPage({
  shield,
  sitePermissions,
  activePartition,
  sessionBlocked,
  isDesktop,
  onToggleShield,
  onToggleYoutubeSkip,
  onToggleDoh,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  onToggleSitePermission,
  onRemoveSitePermission,
}: ShieldPageProps) {
  const [domainInput, setDomainInput] = useState('');
  const [ruleType, setRuleType] = useState<CustomFilterRule['type']>('block');
  const [cacheBytes, setCacheBytes] = useState<number>(0);
  const [siteClearInput, setSiteClearInput] = useState('');
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [storageBusy, setStorageBusy] = useState(false);
  const [confirmFullWipe, setConfirmFullWipe] = useState(false);

  const refreshCacheSize = useCallback(async () => {
    const fn = window.peakDesktop?.getCacheSize;
    if (!fn) return;
    const size = await fn(activePartition);
    setCacheBytes(typeof size === 'number' ? size : 0);
  }, [activePartition]);

  useEffect(() => {
    if (!isDesktop) return;
    void refreshCacheSize();
  }, [isDesktop, refreshCacheSize]);

  const handleClearCacheOnly = async () => {
    const fn = window.peakDesktop?.clearCacheOnly;
    if (!fn) return;
    setStorageBusy(true);
    setStorageNotice(null);
    try {
      await fn(activePartition);
      await refreshCacheSize();
      setStorageNotice('Cache cleared. All your site logins and cookies were kept intact.');
    } finally {
      setStorageBusy(false);
    }
  };

  const handleClearOneSite = async (e: React.FormEvent) => {
    e.preventDefault();
    const fn = window.peakDesktop?.clearSiteData;
    if (!fn) return;
    const cleaned = siteClearInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    if (!cleaned) return;
    setStorageBusy(true);
    setStorageNotice(null);
    try {
      const origin = `https://${cleaned}`;
      await fn(activePartition, origin);
      setSiteClearInput('');
      setStorageNotice(`Cleared cookies and data for ${cleaned}. Other logins were untouched.`);
    } finally {
      setStorageBusy(false);
    }
  };

  const handleFullWipe = async () => {
    const fn = window.peakDesktop?.clearAllSiteData;
    if (!fn) return;
    if (!confirmFullWipe) {
      setConfirmFullWipe(true);
      return;
    }
    setStorageBusy(true);
    setStorageNotice(null);
    try {
      await fn(activePartition);
      await refreshCacheSize();
      setConfirmFullWipe(false);
      setStorageNotice('Cleared all cache, cookies, and logins for this profile.');
    } finally {
      setStorageBusy(false);
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = domainInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    if (!cleaned) return;
    onAddRule(cleaned, ruleType);
    setDomainInput('');
  };

  const activeRuleCount = shield.customRules.filter((r) => r.enabled).length;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll bg-[var(--vesper-canvas)]">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--vesper-border)] pb-5">
          <div>
            <h1 className="font-display font-semibold text-2xl tracking-tight">
              Shield &amp; Ad-Blocker
            </h1>
            <p className="text-sm text-[var(--vesper-text-muted)] mt-1">
              Real network-level ad &amp; tracker blocking, YouTube ad skipper, and optional encrypted DNS (Cloudflare DoH) — zero fake stats.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleShield}
            className={`px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              shield.enabled
                ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)]'
                : 'border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)]'
            }`}
          >
            {shield.enabled ? (
              <Shield className="w-4 h-4" />
            ) : (
              <ShieldOff className="w-4 h-4" />
            )}
            {shield.enabled ? 'Shield Active' : 'Shield Paused'}
          </button>
        </div>

        {!isDesktop && (
          <div className="px-4 py-3 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-xs text-[var(--vesper-text-muted)] leading-relaxed">
            You are viewing the web preview. Your settings are saved, and real request blocking + encrypted DNS run inside the <strong className="text-[var(--vesper-text)]">Peak Desktop (.exe)</strong> app.
          </div>
        )}

        {/* Real Metrics Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 border border-[var(--vesper-border)] rounded-[var(--vesper-radius)] bg-[var(--vesper-surface)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--vesper-border)]">
          <div className="p-4">
            <p className="text-xs text-[var(--vesper-text-muted)]">Blocked this session</p>
            <p className="font-display font-semibold text-2xl tabular-nums mt-1">
              {isDesktop ? sessionBlocked : '—'}
            </p>
            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
              {isDesktop ? 'Live Electron counter' : 'Available on Desktop app'}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[var(--vesper-text-muted)]">Active custom rules</p>
            <p className="font-display font-semibold text-2xl tabular-nums mt-1">
              {activeRuleCount}
            </p>
            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
              Block &amp; allow overrides
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[var(--vesper-text-muted)] flex items-center gap-1">
              <Lock className="w-3 h-3" />
              Encrypted DNS (DoH)
            </p>
            <p className="font-display font-semibold text-2xl mt-1">
              {shield.dohEnabled ? 'On' : 'Off'}
            </p>
            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
              {shield.dohEnabled ? 'Cloudflare DNS-over-HTTPS' : 'Using system DNS'}
            </p>
          </div>
        </div>

        {/* Real Protections */}
        <section className="space-y-3">
          <h2 className="font-display font-semibold text-sm">Real Protections</h2>
          <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] divide-y divide-[var(--vesper-border)]">
            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--vesper-text)] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[var(--vesper-success)]" />
                  Ad &amp; Tracker Blocklist
                </p>
                <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                  Cancels requests to 28 known ad and tracking networks (never blocks opening main pages like YouTube, Google, or Facebook).
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleShield}
                className={`px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  shield.enabled
                    ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                    : 'border border-[var(--vesper-border)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)]'
                }`}
              >
                {shield.enabled ? 'Enabled' : 'Paused'}
              </button>
            </div>

            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--vesper-text)] flex items-center gap-1.5">
                  <Youtube className="w-3.5 h-3.5 text-rose-500" />
                  YouTube Ad Hiding &amp; Auto-Skip
                </p>
                <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                  Hides sponsored feed cards and automatically skips/fast-forwards video ads with a 2.5s safety fallback so videos never stall. Allowlisting <code className="font-mono text-[11px]">youtube.com</code> below pauses it too.
                </p>
              </div>
              <button
                type="button"
                disabled={!shield.enabled}
                onClick={onToggleYoutubeSkip}
                className={`px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 transition-colors disabled:opacity-45 cursor-pointer ${
                  shield.enabled && shield.youtubeSkipEnabled
                    ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                    : 'border border-[var(--vesper-border)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)]'
                }`}
              >
                {shield.youtubeSkipEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--vesper-text)] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                  Encrypted DNS (DNS-over-HTTPS)
                </p>
                <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                  Encrypts domain name lookups via <code className="font-mono text-[11px]">cloudflare-dns.com</code> so your ISP cannot see the hostnames you look up. Note: this is <strong className="text-[var(--vesper-text)]">not</strong> a VPN — it does not hide your IP address or change your location.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleDoh}
                className={`px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  shield.dohEnabled
                    ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                    : 'border border-[var(--vesper-border)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)]'
                }`}
              >
                {shield.dohEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          </div>
        </section>

        {/* Custom Block / Allow Rules */}
        <section className="space-y-3">
          <div>
            <h2 className="font-display font-semibold text-sm">Custom Domain Rules</h2>
            <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
              Enforced directly in Peak Desktop&apos;s request blocker. Allowlist rules take priority over block rules.
            </p>
          </div>

          <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="e.g. ads.example.com"
              className="flex-1 px-3 py-2 text-xs font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
            />
            <select
              aria-label="Rule action"
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as CustomFilterRule['type'])}
              className="px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] cursor-pointer"
            >
              <option value="block">Block domain</option>
              <option value="allow">Allowlist domain</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Rule
            </button>
          </form>

          <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] divide-y divide-[var(--vesper-border)]">
            {shield.customRules.length === 0 ? (
              <p className="p-6 text-center text-xs text-[var(--vesper-text-muted)]">
                No custom rules configured yet.
              </p>
            ) : (
              shield.customRules.map((rule) => (
                <div
                  key={rule.id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-[var(--vesper-text)] truncate">
                      {rule.domain}
                    </p>
                    <p className="text-[11px] text-[var(--vesper-text-muted)] mt-0.5">
                      {rule.type === 'block' ? 'Blocked' : 'Allowlisted'}
                      <span aria-hidden="true"> · </span>
                      {rule.enabled ? 'Active' : 'Paused'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleRule(rule.id)}
                      className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                    >
                      {rule.enabled ? 'Pause' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRule(rule.id)}
                      aria-label={`Remove rule for ${rule.domain}`}
                      className="p-1.5 text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Site Permissions (Camera, Mic, Location, Notifications, Screen Share) */}
        <section className="space-y-3">
          <div>
            <h2 className="font-display font-semibold text-sm">Site Permissions</h2>
            <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
              Peak Desktop blocks Camera, Microphone, Screen Share, Location, and Notifications by default until you approve them. Remove a saved rule to be asked again next time.
            </p>
          </div>

          <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] divide-y divide-[var(--vesper-border)]">
            {sitePermissions.length === 0 ? (
              <p className="p-6 text-center text-xs text-[var(--vesper-text-muted)]">
                No saved site permissions yet. Websites must ask before accessing your camera or mic.
              </p>
            ) : (
              sitePermissions.map((perm) => {
                const meta = PERMISSION_LABELS[perm.permission];
                const Icon = meta.icon;
                let host = perm.origin;
                try {
                  host = new URL(perm.origin).host;
                } catch {
                  // keep origin fallback
                }
                return (
                  <div
                    key={perm.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-chrome)] border border-[var(--vesper-border)] flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5 text-[var(--vesper-text-muted)]" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-mono text-[var(--vesper-text)] truncate" title={perm.origin}>
                          {host}
                        </p>
                        <p className="text-[11px] text-[var(--vesper-text-muted)] mt-0.5">
                          {meta.label}
                          <span aria-hidden="true"> · </span>
                          <span
                            className={
                              perm.decision === 'allow'
                                ? 'text-[var(--vesper-success)] font-medium'
                                : 'text-[var(--vesper-danger)] font-medium'
                            }
                          >
                            {perm.decision === 'allow' ? 'Always allow' : 'Always block'}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleSitePermission(perm.id)}
                        className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                      >
                        {perm.decision === 'allow' ? 'Block' : 'Allow'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveSitePermission(perm.id)}
                        aria-label={`Reset ${meta.label} permission for ${host}`}
                        className="p-1.5 text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Smart Cache & Cookies Cleaner (keeps logins by default!) */}
        <section className="space-y-3">
          <div>
            <h2 className="font-display font-semibold text-sm flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-[var(--vesper-accent)]" />
              Cache &amp; Cookies Cleaner
            </h2>
            <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
              Best balance: clear heavy temp cache anytime while keeping your logins, or wipe cookies for just <strong className="text-[var(--vesper-text)]">one</strong> broken site without signing out everywhere.
            </p>
          </div>

          {storageNotice && (
            <p className="px-3.5 py-2 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-accent-soft)] text-xs text-[var(--vesper-text)]">
              {storageNotice}
            </p>
          )}

          <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] divide-y divide-[var(--vesper-border)]">
            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[var(--vesper-text)]">
                  Clear Cache Only (Recommended · Keeps Logins)
                </p>
                <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                  {isDesktop
                    ? `Removes cached images, scripts, and temp files (${formatCacheSize(cacheBytes)} on disk) without touching cookies or saved logins.`
                    : 'Available inside Peak Desktop (.exe).'}
                </p>
              </div>
              <button
                type="button"
                disabled={!isDesktop || storageBusy}
                onClick={() => void handleClearCacheOnly()}
                className="px-3.5 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] whitespace-nowrap shrink-0 disabled:opacity-45 cursor-pointer"
              >
                Clear Cache
              </button>
            </div>

            <div className="px-4 py-3.5 space-y-2">
              <div>
                <p className="text-xs font-semibold text-[var(--vesper-text)]">
                  Clear Cookies for One Site Only
                </p>
                <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                  Fix a glitchy site without getting logged out of YouTube, Gmail, or Facebook.
                </p>
              </div>
              <form onSubmit={handleClearOneSite} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={siteClearInput}
                  onChange={(e) => setSiteClearInput(e.target.value)}
                  placeholder="e.g. example.com"
                  disabled={!isDesktop || storageBusy}
                  className="flex-1 px-3 py-1.5 text-xs font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!isDesktop || storageBusy || !siteClearInput.trim()}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] whitespace-nowrap shrink-0 disabled:opacity-45 cursor-pointer"
                >
                  Clear Site
                </button>
              </form>
            </div>

            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[var(--vesper-danger)]">
                  Clear All Cookies &amp; Logins (This Profile)
                </p>
                <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                  Signs you out of every website in this profile only. Does not touch bookmarks or Vault.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {confirmFullWipe && (
                  <button
                    type="button"
                    onClick={() => setConfirmFullWipe(false)}
                    className="px-2.5 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  disabled={!isDesktop || storageBusy}
                  onClick={() => void handleFullWipe()}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-danger)]/40 text-[var(--vesper-danger)] hover:bg-[var(--vesper-surface-hover)] whitespace-nowrap disabled:opacity-45 cursor-pointer"
                >
                  {confirmFullWipe ? 'Confirm Wipe' : 'Wipe Logins'}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
