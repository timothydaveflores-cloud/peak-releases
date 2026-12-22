import React, { useEffect, useRef, useState } from 'react';
import {
  RotateCcw,
  Download,
  Upload,
  Copy,
  Check,
  Mail,
  Heart,
  Smartphone,
  Globe,
  RefreshCw,
} from 'lucide-react';
import type { ProfileId, ProfileState, UpdateStatus } from '../../types/browser';
import { PWAInstallButton } from '../PWAInstallButton';

interface AboutPageProps {
  profiles: Record<ProfileId, ProfileState>;
  onImportBackup: (data: Record<ProfileId, ProfileState>) => void;
  onResetWorkspace: () => void;
  onOpenGuide: () => void;
  onOpenUpdates?: () => void;
}

type LegalTab = 'support' | 'terms' | 'privacy' | 'backups';

const SUPPORT_EMAIL = 'support@floresops.com';
const GCASH_NUMBER = '09683968990';
const GCASH_NAME = 'Timothy Dave Flores';

export function AboutPage({
  profiles,
  onImportBackup,
  onResetWorkspace,
  onOpenGuide,
  onOpenUpdates,
}: AboutPageProps) {
  const [tab, setTab] = useState<LegalTab>('support');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isDefaultBrowser, setIsDefaultBrowser] = useState<boolean | null>(null);
  const [appVersion, setAppVersion] = useState<string>(
    typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '4.0.0'
  );
  const [updateInfo, setUpdateInfo] = useState<UpdateStatus | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const isDesktop =
    typeof window !== 'undefined' && Boolean(window.peakDesktop?.isElectron);

  useEffect(() => {
    if (!isDesktop || !window.peakDesktop?.isDefaultBrowser) return;
    void window.peakDesktop.isDefaultBrowser().then((val) => {
      setIsDefaultBrowser(Boolean(val));
    });
  }, [isDesktop]);

  useEffect(() => {
    let active = true;
    const bridge = window.peakDesktop;
    if (bridge?.getUpdateStatus) {
      void bridge
        .getUpdateStatus()
        .then((s) => {
          if (!active || !s) return;
          if (s.currentVersion) setAppVersion(s.currentVersion);
          setUpdateInfo(s);
        })
        .catch(() => {});
    }
    const off = bridge?.onUpdateStatus?.((s) => {
      if (!active || !s) return;
      if (s.currentVersion) setAppVersion(s.currentVersion);
      setUpdateInfo(s);
    });
    return () => {
      active = false;
      off?.();
    };
  }, []);

  const handleCheckForUpdates = async () => {
    const bridge = window.peakDesktop;
    if (bridge?.checkForUpdates) {
      setCheckingUpdates(true);
      try {
        const res = await bridge.checkForUpdates();
        if (res) {
          if (res.currentVersion) setAppVersion(res.currentVersion);
          setUpdateInfo(res);
          if (res.state === 'none') {
            setNotice(`You are running the latest version (v${res.currentVersion || appVersion}).`);
          } else if (res.state === 'dev') {
            setNotice(`Dev build (v${res.currentVersion || appVersion}) — automatic updates run in the installed .exe.`);
          } else if (res.state === 'downloading') {
            setNotice(`Downloading update v${res.version} (${res.percent}%)...`);
          } else if (res.state === 'ready') {
            setNotice(`Update v${res.version} is ready to install.`);
          } else if (res.state === 'error') {
            setNotice(`Update check failed: ${res.error || 'Unknown error'}`);
          }
        }
      } finally {
        setCheckingUpdates(false);
      }
      return;
    }
    onOpenUpdates?.();
  };

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      setNotice(`Copy directly: ${value}`);
    }
  };

  const handleExport = () => {
    const payload = {
      app: 'Peak by FloresOps',
      exportedAt: new Date().toISOString(),
      profiles,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = 'peak-profiles-backup.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(href);
    setNotice('Exported both Standard and Work profiles to peak-profiles-backup.json.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { profiles?: Record<ProfileId, ProfileState> };
      const next = parsed.profiles ?? (parsed as unknown as Record<ProfileId, ProfileState>);
      if (!next?.standard?.tabs || !next?.work?.tabs) {
        throw new Error('Invalid backup structure');
      }
      onImportBackup(next);
      setNotice('Backup imported cleanly. Both Standard and Work profiles updated.');
    } catch {
      setNotice('Could not import file. Choose a valid Peak profiles backup JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll bg-[var(--vesper-canvas)]">
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <div className="border-b border-[var(--vesper-border)] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex items-start gap-3">
            <img
              src="/pwa-192x192.png"
              alt="Peak"
              className="w-10 h-10 rounded-[10px] shrink-0 mt-0.5"
            />
            <div>
              <p className="text-xs font-medium text-[var(--vesper-accent)] mb-1">
                Peak by FloresOps · v{appVersion} · Free Software
              </p>
              <h1 className="font-display font-semibold text-2xl tracking-tight">
                Support, Donations & Legal
              </h1>
              <p className="text-sm text-[var(--vesper-text-muted)] mt-1">
                Peak is free to use with optional community donations. Review support contact, GCash donation info, Terms of Service, and Privacy Policy below.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCheckForUpdates()}
              disabled={checkingUpdates}
              className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] disabled:opacity-60 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdates ? 'animate-spin' : ''}`} />
              {updateInfo?.state === 'ready' ? 'Update ready' : checkingUpdates ? 'Checking…' : 'Check for updates'}
            </button>
            {onOpenUpdates && (
              <button
                type="button"
                onClick={onOpenUpdates}
                className="px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] whitespace-nowrap cursor-pointer"
              >
                Updates
              </button>
            )}
            <button
              type="button"
              onClick={onOpenGuide}
              className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] whitespace-nowrap cursor-pointer"
            >
              Open User Guide
            </button>
          </div>
        </div>

        {/* Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-chrome)] border border-[var(--vesper-border)] w-fit">
          {(
            [
              { id: 'support', label: 'Support & Donate' },
              { id: 'terms', label: 'Terms of Service' },
              { id: 'privacy', label: 'Privacy Policy' },
              { id: 'backups', label: 'Backup & Reset' },
            ] as { id: LegalTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-sm'
                  : 'text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {notice && (
          <div className="px-4 py-2.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-xs text-[var(--vesper-text)]">
            {notice}
          </div>
        )}

        {/* SUPPORT & DONATE */}
        {tab === 'support' && (
          <div className="space-y-4">
            <section className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-display font-semibold text-sm">
                  <Smartphone className="w-4 h-4 text-[var(--vesper-accent)]" />
                  Install Peak on PC & Mobile
                </div>
                <p className="text-xs text-[var(--vesper-text-muted)] leading-relaxed">
                  Install Peak as a standalone app on Windows, macOS, Android, or iOS with offline shell caching. Host the built <code className="font-mono text-[11px]">dist/</code> folder on <strong className="text-[var(--vesper-text)]">peak.floresops.com</strong> over HTTPS to share it publicly.
                </p>
              </div>
              <PWAInstallButton variant="button" />
            </section>

            {isDesktop && (
              <section className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-display font-semibold text-sm">
                    <Globe className="w-4 h-4 text-[var(--vesper-accent)]" />
                    Default Browser (Windows Settings)
                  </div>
                  <p className="text-xs text-[var(--vesper-text-muted)] leading-relaxed">
                    {isDefaultBrowser
                      ? 'Peak Browser is currently your default HTTP/HTTPS browser on this PC.'
                      : 'Peak registers HTTP, HTTPS, .htm, and .html when installed with the Windows setup (.exe). Open Windows Default Apps and pick Peak Browser.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void window.peakDesktop?.openDefaultAppsSettings?.()}
                  className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Default Apps
                </button>
              </section>
            )}

            <section className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-5 space-y-3">
              <div className="flex items-center gap-2 font-display font-semibold text-sm">
                <Mail className="w-4 h-4 text-[var(--vesper-accent)]" />
                Contact & Bug Reports
              </div>
              <p className="text-xs text-[var(--vesper-text-muted)] leading-relaxed">
                Questions, feedback, or bug reports? Reach FloresOps directly by email.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=Peak%20Browser%20Support`}
                  className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)]"
                >
                  Email {SUPPORT_EMAIL}
                </a>
                <button
                  type="button"
                  onClick={() => copyValue('email', SUPPORT_EMAIL)}
                  className="px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'email' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[var(--vesper-success)]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy email
                    </>
                  )}
                </button>
              </div>
            </section>

            <section className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-5 space-y-3">
              <div className="flex items-center gap-2 font-display font-semibold text-sm">
                <Heart className="w-4 h-4 text-[var(--vesper-accent)]" />
                Support FloresOps (Free Software · Donations Welcome)
              </div>
              <p className="text-xs text-[var(--vesper-text-muted)] leading-relaxed">
                Peak is free to use with no paywall or ads. If it saves you time or memory, optional donations via GCash help fund ongoing maintenance and desktop builds. Donations are voluntary, non-refundable gifts and do not purchase a service-level agreement or commercial warranty.
              </p>
              <div className="rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <p className="text-[var(--vesper-text-muted)]">GCash Donation Details</p>
                  <p className="font-mono font-semibold text-base tabular-nums text-[var(--vesper-text)]">
                    {GCASH_NUMBER}
                  </p>
                  <p className="text-[var(--vesper-text-muted)]">
                    Account Name: <strong className="text-[var(--vesper-text)]">{GCASH_NAME}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyValue('gcash', GCASH_NUMBER)}
                  className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === 'gcash' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[var(--vesper-success)]" />
                      Copied Number
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy GCash Number
                    </>
                  )}
                </button>
              </div>
            </section>
          </div>
        )}

        {/* TERMS OF SERVICE */}
        {tab === 'terms' && (
          <article className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-5 space-y-4 text-xs text-[var(--vesper-text-muted)] leading-relaxed">
            <div>
              <h2 className="font-display font-semibold text-sm text-[var(--vesper-text)]">
                Terms of Service & Warranty Disclaimer
              </h2>
              <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
                Last updated: December 2026 · Operated by Timothy Dave Flores (FloresOps)
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">1. Provided &ldquo;AS IS&rdquo; Without Warranty</h3>
              <p className="mt-1">
                Peak is provided free of charge on an <strong>&ldquo;AS IS&rdquo; and &ldquo;AS AVAILABLE&rdquo;</strong> basis, without warranties of any kind, whether express or implied, including merchantability, fitness for a particular purpose, uninterrupted uptime, or non-infringement.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">2. Limitation of Liability</h3>
              <p className="mt-1">
                To the maximum extent permitted by applicable law, FloresOps and its developer shall not be liable for any direct, indirect, incidental, special, consequential, or punitive damages—including loss of data, passwords, profits, or security breaches—arising out of your use or inability to use Peak, even if advised of the possibility of such damages.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">3. Desktop Shield &amp; Encrypted DNS Boundaries</h3>
              <p className="mt-1">
                Peak does not include a built-in VPN and does not hide your IP address or change your location. Network-level ad blocking and optional Encrypted DNS (Cloudflare DoH) run only inside the Peak Desktop (.exe) app; the web preview runs inside a standard browser sandbox.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">4. Your Encrypted Vault Passphrase &amp; Recovery Key</h3>
              <p className="mt-1">
                Peak encrypts Vault records locally using Web Crypto (AES-GCM 256-bit). Because FloresOps never receives or stores your keys, save your downloadable <code className="font-mono text-[11px]">peak-recovery-key.txt</code> file when creating a vault. <strong>Losing both your passphrase and Recovery Key (or deleting local storage without a backup) cannot be recovered.</strong>
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">5. Third-Party Websites & Acceptable Use</h3>
              <p className="mt-1">
                External sites opened inside Peak (including social networks, streaming services, and linked tools) are governed by their own terms and privacy policies. You are solely responsible for how you use Peak and agree to comply with applicable laws.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">6. Voluntary Donations</h3>
              <p className="mt-1">
                Peak is free to use. Optional donations (including via GCash) are strictly voluntary gifts supporting development and are non-refundable unless required by law.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">7. Informal Dispute Resolution</h3>
              <p className="mt-1">
                Before initiating any formal legal claim, you agree to first contact <strong>{SUPPORT_EMAIL}</strong> and attempt in good faith to resolve the matter informally within 30 days.
              </p>
            </div>

            <p className="text-[11px] text-[var(--vesper-text-subtle)] pt-2 border-t border-[var(--vesper-border)]">
              Note: This template provides standard freeware disclaimers to help set clear expectations. For formal legal enforceability in your jurisdiction, consider having a licensed attorney review your final terms.
            </p>
          </article>
        )}

        {/* PRIVACY POLICY */}
        {tab === 'privacy' && (
          <article className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-5 space-y-4 text-xs text-[var(--vesper-text-muted)] leading-relaxed">
            <div>
              <h2 className="font-display font-semibold text-sm text-[var(--vesper-text)]">
                Privacy Policy
              </h2>
              <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5">
                Local-first · Zero advertising SDKs · Zero telemetry
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">1. No Tracking or Analytics</h3>
              <p className="mt-1">
                Peak does not run third-party advertising pixels, behavioral analytics, or background telemetry. Your browsing history, bookmarks, themes, Eco settings, and Web Panels notes remain exclusively on your own device in browser local storage.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">2. Private / Incognito Sessions</h3>
              <p className="mt-1">
                Tabs and notes created while Private Mode is enabled live solely in temporary memory and are discarded immediately when you exit Private Mode or close the window.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">3. End-to-End Encrypted Vault</h3>
              <p className="mt-1">
                Entries placed in your Vault are encrypted locally on your device using AES-GCM 256-bit and PBKDF2-SHA-256. FloresOps never sees your passphrase or decrypted entries.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">4. External Websites & Direct Support</h3>
              <p className="mt-1">
                When you open external sites (such as `finance.floresops.com`, YouTube, or social platforms), those websites may collect data under their own privacy policies. If you email <strong>{SUPPORT_EMAIL}</strong>, your email address and message are used solely to respond to your request.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--vesper-text)]">5. Your Control & Deletion</h3>
              <p className="mt-1">
                You may export your local data as JSON or erase everything stored by Peak at any time via the <strong>Backup &amp; Reset</strong> tab.
              </p>
            </div>
          </article>
        )}

        {/* BACKUP & RESET */}
        {tab === 'backups' && (
          <div className="space-y-4">
            <section className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display font-semibold text-sm">Portable Profile Backup & Restore</h2>
                <p className="text-xs text-[var(--vesper-text-muted)]">
                  Move both Standard and Work profiles (bookmarks, themes, tab layout, Eco sleep rules, Shield lists, and Web Panels) across Windows, macOS, Android, and iOS.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImport}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Import
                </button>
                <button
                  type="button"
                  onClick={handleExport}
                  className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Backup
                </button>
              </div>
            </section>

            <section className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-[var(--vesper-text-muted)]">
                Reset all local profiles, bookmarks, themes, Vault, and filter rules back to their factory defaults.
              </p>
              <button
                type="button"
                onClick={onResetWorkspace}
                className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-danger)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Workspace
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
