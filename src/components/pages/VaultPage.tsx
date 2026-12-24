import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyRound,
  Lock,
  Unlock,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Download,
  Upload,
  Code2,
  Copy,
  Check,
  RefreshCw,
  Search,
  Pencil,
  ExternalLink,
  ShieldCheck,
  Settings,
  X,
} from 'lucide-react';
import type { EncryptedEnvelope, VaultItem } from '../../types/browser';
import {
  changeVaultPassphrase,
  computeSha256Hex,
  createVaultWithRecoveryKey,
  generateStrongPassword,
  isWebCryptoAvailable,
  reencryptVaultWithDek,
  rotateRecoveryKey,
  unlockVaultWithPassphrase,
  unlockVaultWithRecoveryKey,
} from '../../utils/crypto';

interface VaultPageProps {
  envelope: EncryptedEnvelope | null;
  unlockedItems: VaultItem[] | null;
  unlockedDek: Uint8Array | null;
  recoveredMode: boolean;
  autoLockMinutes: number;
  onChangeAutoLockMinutes: (mins: number) => void;
  onSaveEnvelope: (envelope: EncryptedEnvelope) => void;
  onUnlock: (
    items: VaultItem[],
    envelope: EncryptedEnvelope,
    dekBytes: Uint8Array,
    recovered: boolean,
    legacyPassphrase?: string
  ) => void;
  onClearRecoveredMode: () => void;
  onLock: () => void;
  onUpdateItems: (items: VaultItem[]) => Promise<void>;
  onResetVault: () => void;
  onOpenInTab?: (url: string) => void;
  legacyPassphrase: string | null;
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
}

function formatRecoveryKeyFile(recoveryKey: string): string {
  return [
    'Peak Browser — Encrypted Vault Recovery Key',
    '==========================================',
    `Created: ${new Date().toISOString()}`,
    '',
    'Keep this file somewhere safe and offline (USB drive, cloud notes, or printed).',
    'If you forget your Vault Master Passphrase, upload or paste this key in Peak Vault',
    'to unlock your saved logins and set a new passphrase.',
    '',
    `RECOVERY KEY: ${recoveryKey}`,
    '',
    'Security note: Peak never sends or stores this key on any server.',
    'Anyone with this key and your local vault file can unlock your entries.',
  ].join('\n');
}

function extractRecoveryKeyFromText(text: string): string {
  const match = text.match(/PEAK-(?:[A-Z2-9]{4}-){7}[A-Z2-9]{4}/i);
  if (match) return match[0].toUpperCase();
  const labelMatch = text.match(/RECOVERY KEY:\s*([A-Z0-9-\s]+)/i);
  if (labelMatch) return labelMatch[1].trim();
  return text.trim();
}

export function VaultPage({
  envelope,
  unlockedItems,
  unlockedDek,
  recoveredMode,
  autoLockMinutes,
  onChangeAutoLockMinutes,
  onSaveEnvelope,
  onUnlock,
  onClearRecoveredMode,
  onLock,
  onUpdateItems,
  onResetVault,
  onOpenInTab,
  legacyPassphrase,
}: VaultPageProps) {
  const [passphraseInput, setPassphraseInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [unlockMode, setUnlockMode] = useState<'passphrase' | 'recovery'>('passphrase');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showCiphertext, setShowCiphertext] = useState(false);
  const [fingerprint, setFingerprint] = useState<string>('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Shown once after creation / recovery-key rotation so user can download/copy safely
  const [pendingRecoveryKey, setPendingRecoveryKey] = useState<string | null>(null);
  const [showKeyTools, setShowKeyTools] = useState(false);
  const [newPass, setNewPass] = useState('');
  const [newPassConfirm, setNewPassConfirm] = useState('');

  // Search & category filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCat, setFilterCat] = useState<'All' | VaultItem['category']>('All');

  // Add / Edit record form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<VaultItem['category']>('Credential');
  const [username, setUsername] = useState('');
  const [secret, setSecret] = useState('');
  const [url, setUrl] = useState('');
  const [showFormSecret, setShowFormSecret] = useState(false);

  // Password generator state
  const [showGenerator, setShowGenerator] = useState(false);
  const [pwLen, setPwLen] = useState(20);
  const [pwUpper, setPwUpper] = useState(true);
  const [pwLower, setPwLower] = useState(true);
  const [pwNums, setPwNums] = useState(true);
  const [pwSyms, setPwSyms] = useState(true);
  const [generatedPw, setGeneratedPw] = useState(() =>
    generateStrongPassword({ length: 20, uppercase: true, lowercase: true, numbers: true, symbols: true })
  );

  const importFileRef = useRef<HTMLInputElement | null>(null);
  const recoveryFileRef = useRef<HTMLInputElement | null>(null);

  const [detectedPasswordSources, setDetectedPasswordSources] = useState<Array<{ id: string; label: string; count: number; protectedCount: number }>>([]);
  const [importingPasswordSource, setImportingPasswordSource] = useState<string | null>(null);

  useEffect(() => {
    const api = (window as any).peakDesktop;
    if (!api || typeof api.detectBrowserPasswords !== 'function') return;
    let cancelled = false;
    api.detectBrowserPasswords()
      .then((list: any) => {
        if (!cancelled && Array.isArray(list)) setDetectedPasswordSources(list);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [unlockedItems]);

  useEffect(() => {
    let cancelled = false;
    if (envelope && isWebCryptoAvailable()) {
      computeSha256Hex(envelope.ciphertext)
        .then((hex) => {
          if (!cancelled) setFingerprint(hex.slice(0, 20));
        })
        .catch(() => {
          if (!cancelled) setFingerprint('');
        });
    } else {
      setFingerprint('');
    }
    return () => {
      cancelled = true;
    };
  }, [envelope]);

  const regeneratePassword = (nextOpts?: Partial<{ len: number; u: boolean; l: boolean; n: boolean; s: boolean }>) => {
    const length = nextOpts?.len ?? pwLen;
    const uppercase = nextOpts?.u ?? pwUpper;
    const lowercase = nextOpts?.l ?? pwLower;
    const numbers = nextOpts?.n ?? pwNums;
    const symbols = nextOpts?.s ?? pwSyms;
    setGeneratedPw(generateStrongPassword({ length, uppercase, lowercase, numbers, symbols }));
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      setNotice('Clipboard blocked in this view. Select and copy manually.');
    }
  };

  const handleCreateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (passphraseInput.length < 6) {
      setError('Use a passphrase of at least 6 characters.');
      return;
    }
    if (passphraseInput !== confirmInput) {
      setError('Passphrases do not match.');
      return;
    }
    setBusy(true);
    try {
      const seedItems: VaultItem[] = [];
      const { envelope: nextEnvelope, recoveryKey, dekBytes } =
        await createVaultWithRecoveryKey(seedItems, passphraseInput);
      onSaveEnvelope(nextEnvelope);
      onUnlock(seedItems, nextEnvelope, dekBytes, false);
      setPendingRecoveryKey(recoveryKey);
      setPassphraseInput('');
      setConfirmInput('');
    } catch {
      setError('Could not initialize encrypted vault in this browser.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!envelope) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (unlockMode === 'recovery') {
        const res = await unlockVaultWithRecoveryKey(envelope, recoveryInput);
        onUnlock(res.items, res.envelope, res.dekBytes, true);
        setRecoveryInput('');
        setShowKeyTools(true);
      } else {
        const res = await unlockVaultWithPassphrase(envelope, passphraseInput);
        const passedLegacy = res.envelope.version === 1 ? passphraseInput : undefined;
        onUnlock(res.items, res.envelope, res.dekBytes, false, passedLegacy);
        setPassphraseInput('');
      }
    } catch {
      setError(
        unlockMode === 'recovery'
          ? 'Recovery Key did not match this vault. Check the code or upload peak-recovery-key.txt.'
          : 'Incorrect passphrase or corrupted encrypted vault file.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUploadRecoveryFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setRecoveryInput(extractRecoveryKeyFromText(text));
      setError(null);
    } catch {
      setError('Could not read recovery key file.');
    } finally {
      e.target.value = '';
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('Credential');
    setUsername('');
    setSecret('');
    setUrl('');
    setShowFormSecret(false);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockedItems || !title.trim() || !secret.trim()) return;
    const cleanUrl = url.trim()
      ? /^https?:\/\//i.test(url.trim())
        ? url.trim()
        : `https://${url.trim()}`
      : undefined;

    if (editingId) {
      const next = unlockedItems.map((i) =>
        i.id === editingId
          ? {
              ...i,
              title: title.trim(),
              category,
              username: username.trim() || undefined,
              secret: secret.trim(),
              url: cleanUrl,
              updatedAt: Date.now(),
            }
          : i
      );
      await onUpdateItems(next);
      setNotice(`Updated "${title.trim()}".`);
    } else {
      const nextItem: VaultItem = {
        id: `vault-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim(),
        category,
        username: username.trim() || undefined,
        secret: secret.trim(),
        url: cleanUrl,
        updatedAt: Date.now(),
      };
      await onUpdateItems([nextItem, ...unlockedItems]);
      setNotice(`Saved "${title.trim()}" securely.`);
    }
    resetForm();
  };

  const handleEditStart = (item: VaultItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setUsername(item.username ?? '');
    setSecret(item.secret);
    setUrl(item.url ?? '');
    setShowFormSecret(false);
    setShowGenerator(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteItem = async (id: string) => {
    if (!unlockedItems) return;
    await onUpdateItems(unlockedItems.filter((i) => i.id !== id));
    if (editingId === id) resetForm();
  };

  const handleChangePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!envelope || !unlockedItems || !unlockedDek) return;
    setError(null);
    setNotice(null);
    if (newPass.length < 6) {
      setError('New passphrase must be at least 6 characters.');
      return;
    }
    if (newPass !== newPassConfirm) {
      setError('New passphrases do not match.');
      return;
    }
    setBusy(true);
    try {
      const nextEnv = await changeVaultPassphrase(envelope, unlockedItems, unlockedDek, newPass);
      onSaveEnvelope(nextEnv);
      onClearRecoveredMode();
      setNewPass('');
      setNewPassConfirm('');
      setNotice('Master passphrase updated! Your existing Recovery Key still works.');
    } catch {
      setError('Could not update passphrase.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateOrRotateRecoveryKey = async () => {
    if (!envelope || !unlockedItems || !unlockedDek) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const { envelope: nextEnv, recoveryKey } = await rotateRecoveryKey(
        envelope,
        unlockedItems,
        unlockedDek,
        legacyPassphrase ?? undefined
      );
      onSaveEnvelope(nextEnv);
      setPendingRecoveryKey(recoveryKey);
      setNotice('New Recovery Key created! Download or copy it now — the old key will no longer work.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate Recovery Key.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportEncrypted = async () => {
    if (!envelope) return;
    let exportEnv = envelope;
    if (unlockedItems && unlockedDek && envelope.version === 2) {
      exportEnv = await reencryptVaultWithDek(envelope, unlockedItems, unlockedDek);
    }
    downloadTextFile('peak-encrypted-vault.json', JSON.stringify(exportEnv, null, 2));
    setNotice('Exported encrypted backup to peak-encrypted-vault.json.');
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || !unlockedItems) return;
    setError(null);
    setNotice(null);
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      const rows: string[][] = [];
      let row: string[] = [], cell = '', quoted = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
          if (c !== '"') cell += c;
          else if (text[i + 1] === '"') { cell += '"'; i++; }
          else quoted = false;
        } else if (c === '"') quoted = true;
        else if (c === ',') { row.push(cell); cell = ''; }
        else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
        else if (c !== '\r') cell += c;
      }
      if (cell || row.length) { row.push(cell); rows.push(row); }
      const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
      const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
      const iName = col('name', 'title'), iUrl = col('url', 'login_uri'), iUser = col('username', 'login_username'), iPass = col('password', 'login_password');
      if (iPass < 0) throw new Error('No password column');
      const keyOf = (u?: string, n?: string, p?: string) => JSON.stringify([u || '', n || '', p || '']);
      const seen = new Set(unlockedItems.map((i) => keyOf(i.url, i.username, i.secret)));
      const added: VaultItem[] = [];
      for (const r of rows) {
        const password = r[iPass];
        if (!password) continue;
        const rawUrl = (r[iUrl] || '').trim();
        const link = /^https?:\/\//i.test(rawUrl) ? rawUrl : undefined;
        const user = (r[iUser] || '').trim() || undefined;
        const key = keyOf(link, user, password);
        if (seen.has(key)) continue;
        seen.add(key);
        added.push({
          id: `vault-${Date.now()}-${added.length}-${Math.random().toString(36).slice(2, 6)}`,
          title: (r[iName] || '').trim() || rawUrl.replace(/^\w+:\/\//, '').split('/')[0] || 'Imported login',
          category: 'Credential',
          username: user,
          secret: password,
          url: link,
          updatedAt: Date.now(),
        });
      }
      if (added.length) await onUpdateItems([...added, ...unlockedItems]);
      setNotice(`Imported ${added.length} logins, skipped ${rows.length - added.length}. Now delete the CSV file.`);
    } catch {
      setError('Import failed. Choose a passwords CSV exported from your browser.');
    } finally {
      input.value = '';
    }
  };

  const handleImportPasswordsFromBrowser = async (browserId: string) => {
    if (!unlockedItems) return;
    const api = (window as any).peakDesktop;
    if (!api || typeof api.readBrowserPasswords !== 'function') return;
    setError(null);
    setNotice(null);
    setImportingPasswordSource(browserId);
    try {
      const result = await api.readBrowserPasswords(browserId);
      if (!result || !Array.isArray(result.items)) {
        setError('Could not read saved passwords from that browser.');
        return;
      }
      const keyOf = (u?: string, n?: string, p?: string) => JSON.stringify([u || '', n || '', p || '']);
      const seen = new Set(unlockedItems.map((i) => keyOf(i.url, i.username, i.secret)));
      const added: VaultItem[] = [];
      for (const item of result.items) {
        if (!item || !item.password) continue;
        const link = item.url && /^https?:\/\//i.test(item.url) ? item.url : undefined;
        const user = item.username ? String(item.username).trim() || undefined : undefined;
        const pass = String(item.password);
        const key = keyOf(link, user, pass);
        if (seen.has(key)) continue;
        seen.add(key);
        added.push({
          id: `vault-${Date.now()}-${added.length}-${Math.random().toString(36).slice(2, 6)}`,
          title: String(item.title || 'Imported login'),
          category: 'Credential',
          username: user,
          secret: pass,
          url: link,
          updatedAt: Date.now(),
        });
      }
      if (added.length) await onUpdateItems([...added, ...unlockedItems]);
      const protectedCount = Number(result.protectedCount) || 0;
const skippedDupes = result.items.length - added.length;
let msg = 'Imported ' + added.length + ' logins from ' + (result.sourceLabel || browserId);
if (skippedDupes > 0) msg += ', skipped ' + skippedDupes + ' duplicates';
if (protectedCount > 0) msg += '. ' + protectedCount + ' newer logins use Chrome App-Bound Encryption (v20) and cannot be imported automatically - use Chrome Password Manager > Export passwords (CSV), then Import CSV (delete the CSV after)';
setNotice(msg + '.');
    } catch {
      setError('Import failed while reading saved passwords.');
    } finally {
      setImportingPasswordSource(null);
    }
  };

  const handleImportEncrypted = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as EncryptedEnvelope;
      if (!parsed || !parsed.ciphertext || !parsed.salt || !parsed.iv) {
        throw new Error('Invalid encrypted vault envelope.');
      }
      onLock();
      onSaveEnvelope(parsed);
      setNotice('Encrypted vault imported. Enter your passphrase (or Recovery Key) to unlock it.');
    } catch {
      setError('Could not read encrypted backup JSON. Choose a valid Peak vault export.');
    } finally {
      e.target.value = '';
    }
  };

  const isUnlocked = unlockedItems !== null;
  const hasRecoveryKey = Boolean(envelope?.version === 2 && envelope.recoverySlot);

  const filteredItems = useMemo(() => {
    if (!unlockedItems) return [];
    const q = searchQuery.trim().toLowerCase();
    return unlockedItems.filter((item) => {
      if (filterCat !== 'All' && item.category !== filterCat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.username ?? '').toLowerCase().includes(q) ||
        (item.url ?? '').toLowerCase().includes(q)
      );
    });
  }, [unlockedItems, searchQuery, filterCat]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll bg-[var(--vesper-canvas)]">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--vesper-border)] pb-5">
          <div>
            <h1 className="font-display font-semibold text-2xl tracking-tight">
              Encrypted Vault
            </h1>
            <p className="text-sm text-[var(--vesper-text-muted)] mt-1">
              Local LastPass-style login manager with strong password generator, auto-lock, and downloadable Recovery Key. Encrypted with AES-GCM 256-bit.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={importFileRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportEncrypted}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importFileRef.current?.click()}
              className="px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import
            </button>
            {isUnlocked && (
              <>
                <select
                  aria-label="Auto-lock timer"
                  value={autoLockMinutes}
                  onChange={(e) => onChangeAutoLockMinutes(Number(e.target.value))}
                  className="px-2.5 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] cursor-pointer"
                >
                  <option value={5}>Auto-lock: 5 min</option>
                  <option value={15}>Auto-lock: 15 min</option>
                  <option value={30}>Auto-lock: 30 min</option>
                  <option value={0}>Auto-lock: Off</option>
                </select>
                <button
                  type="button"
                  onClick={() => setShowKeyTools((v) => !v)}
                  className={`px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    showKeyTools
                      ? 'border-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                      : 'border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)]'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  Keys &amp; Backup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingRecoveryKey(null);
                    setShowKeyTools(false);
                    onLock();
                  }}
                  className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Lock
                </button>
              </>
            )}
          </div>
        </div>

        {/* Spec strip */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--vesper-text-muted)]">
          <span>
            Cipher: <strong className="text-[var(--vesper-text)] font-medium">AES-GCM 256-bit</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            KDF: <strong className="text-[var(--vesper-text)] font-medium">PBKDF2-SHA-256 (120k)</strong>
          </span>
          {envelope && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Recovery Key:{' '}
                <strong
                  className={
                    hasRecoveryKey
                      ? 'text-[var(--vesper-success)] font-medium'
                      : 'text-[var(--vesper-warning)] font-medium'
                  }
                >
                  {hasRecoveryKey ? 'Configured' : 'Not set up'}
                </strong>
              </span>
            </>
          )}
          {fingerprint && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] tabular-nums">SHA-256: {fingerprint}</span>
            </>
          )}
        </div>

        {/* Inline notices / errors */}
        {notice && (
          <div className="px-4 py-2.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-accent-soft)] text-xs text-[var(--vesper-text)] flex items-center justify-between gap-2">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notice"
              className="p-0.5 text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {error && (
          <div className="px-4 py-2.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-danger)]/40 bg-[var(--vesper-surface)] text-xs text-[var(--vesper-danger)]">
            {error}
          </div>
        )}

        {/* Save your Recovery Key banner (shown after creating or rotating) */}
        {pendingRecoveryKey && isUnlocked && (
          <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-accent)] bg-[var(--vesper-surface)] p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-display font-semibold text-sm flex items-center gap-2 text-[var(--vesper-text)]">
                  <ShieldCheck className="w-4 h-4 text-[var(--vesper-success)]" />
                  Save Your Recovery Key Now
                </p>
                <p className="text-xs text-[var(--vesper-text-muted)] leading-relaxed">
                  Since Peak has zero servers and cannot email your password, this key is the <strong className="text-[var(--vesper-text)]">only way</strong> to unlock your Vault if you forget your master passphrase. Download it and store it safely offline.
                </p>
              </div>
            </div>
            <div className="p-3 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] font-mono text-xs sm:text-sm tracking-wide break-all text-[var(--vesper-text)]">
              {pendingRecoveryKey}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadTextFile('peak-recovery-key.txt', formatRecoveryKeyFile(pendingRecoveryKey))
                }
                className="px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download peak-recovery-key.txt
              </button>
              <button
                type="button"
                onClick={() => void handleCopy('recovery-key', pendingRecoveryKey)}
                className="px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 cursor-pointer"
              >
                {copiedKey === 'recovery-key' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--vesper-success)]" />
                    Copied Key
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Key
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setPendingRecoveryKey(null)}
                className="ml-auto px-3 py-2 text-xs text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer"
              >
                I saved it
              </button>
            </div>
          </div>
        )}

        {/* First-time setup */}
        {!envelope ? (
          <form
            onSubmit={handleCreateVault}
            className="max-w-md rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-6 space-y-4"
          >
            <div className="flex items-center gap-2 font-display font-semibold text-base">
              <KeyRound className="w-4 h-4 text-[var(--vesper-accent)]" />
              Create your Vault
            </div>
            <p className="text-xs text-[var(--vesper-text-muted)] leading-relaxed">
              Pick a master passphrase you remember. Right after creation, Peak will generate a <strong className="text-[var(--vesper-text)]">downloadable Recovery Key</strong> so you can recover your logins if you ever forget it.
            </p>
            <div className="space-y-3">
              <input
                type="password"
                value={passphraseInput}
                onChange={(e) => setPassphraseInput(e.target.value)}
                placeholder="Master passphrase (min 6 characters)"
                className="w-full px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
              />
              <input
                type="password"
                value={confirmInput}
                onChange={(e) => setConfirmInput(e.target.value)}
                placeholder="Confirm passphrase"
                className="w-full px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Creating encrypted vault…' : 'Create Vault & Recovery Key'}
            </button>
          </form>
        ) : !isUnlocked ? (
          /* Locked state */
          <div className="max-w-md space-y-4">
            <form
              onSubmit={handleUnlock}
              className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display font-semibold text-base">
                  <Lock className="w-4 h-4 text-[var(--vesper-accent)]" />
                  {unlockMode === 'recovery' ? 'Recover Vault' : 'Vault is locked'}
                </div>
                {hasRecoveryKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setUnlockMode(unlockMode === 'recovery' ? 'passphrase' : 'recovery');
                      setError(null);
                    }}
                    className="text-[11px] font-medium text-[var(--vesper-accent)] hover:underline cursor-pointer"
                  >
                    {unlockMode === 'recovery' ? 'Use passphrase' : 'Forgot passphrase?'}
                  </button>
                )}
              </div>

              {unlockMode === 'recovery' ? (
                <div className="space-y-3">
                  <p className="text-xs text-[var(--vesper-text-muted)] leading-relaxed">
                    Paste your saved Recovery Key (<code className="font-mono text-[11px]">PEAK-XXXX-…</code>) or upload <code className="font-mono text-[11px]">peak-recovery-key.txt</code> to unlock and set a new passphrase.
                  </p>
                  <input
                    type="text"
                    value={recoveryInput}
                    onChange={(e) => setRecoveryInput(e.target.value)}
                    placeholder="PEAK-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                    className="w-full px-3 py-2 text-xs font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
                  />
                  <input
                    ref={recoveryFileRef}
                    type="file"
                    accept=".txt,text/plain"
                    onChange={handleUploadRecoveryFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => recoveryFileRef.current?.click()}
                    className="w-full py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Load peak-recovery-key.txt
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-xs text-[var(--vesper-text-muted)]">
                    Enter your master passphrase to decrypt your logins and notes locally in memory.
                  </p>
                  <input
                    type="password"
                    value={passphraseInput}
                    onChange={(e) => setPassphraseInput(e.target.value)}
                    placeholder="Enter master passphrase"
                    className="w-full px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
                  />
                </>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  {busy
                    ? 'Decrypting…'
                    : unlockMode === 'recovery'
                    ? 'Unlock with Recovery Key'
                    : 'Unlock'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportEncrypted()}
                  className="px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                >
                  Export JSON
                </button>
              </div>
            </form>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="text-xs text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] cursor-pointer"
              >
                Erase encrypted vault and start fresh
              </button>
            ) : (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-[var(--vesper-danger)]">Delete all saved vault entries?</span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onResetVault();
                  }}
                  className="px-2.5 py-1 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-danger)] text-white font-medium cursor-pointer"
                >
                  Yes, erase
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Unlocked Vault Workspace */
          <div className="space-y-6">
            {/* Keys & Backup Panel (also auto-opened after Recovery Key unlock) */}
            {(showKeyTools || recoveredMode) && (
              <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] p-5 space-y-5">
                {recoveredMode && (
                  <p className="text-xs text-[var(--vesper-accent)] font-medium">
                    Vault unlocked via Recovery Key — please set a new master passphrase below.
                  </p>
                )}

                <form onSubmit={handleChangePassphrase} className="space-y-3">
                  <h2 className="font-display font-semibold text-sm">
                    {recoveredMode ? 'Set New Master Passphrase' : 'Change Master Passphrase'}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="password"
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      placeholder="New passphrase (min 6 chars)"
                      className="px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
                    />
                    <input
                      type="password"
                      value={newPassConfirm}
                      onChange={(e) => setNewPassConfirm(e.target.value)}
                      placeholder="Confirm new passphrase"
                      className="px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] cursor-pointer disabled:opacity-60"
                    >
                      Save Passphrase
                    </button>
                  </div>
                </form>

                <div className="border-t border-[var(--vesper-border)] pt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[var(--vesper-text-muted)]">
                    {hasRecoveryKey
                      ? 'Need a fresh Recovery Key? Rotating creates a new downloadable key and invalidates the old one.'
                      : 'Upgrade your vault to add a downloadable Recovery Key (recommended).'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleGenerateOrRotateRecoveryKey()}
                      className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />
                      {hasRecoveryKey ? 'Rotate Recovery Key' : 'Create Recovery Key'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportEncrypted()}
                      className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export Backup JSON
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Add / Edit Login or Note Form */}
            <form
              onSubmit={handleSaveItem}
              className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-semibold text-sm">
                  {editingId ? 'Edit saved entry' : 'Add login or note'}
                </h2>
                <div className="flex items-center gap-2">
                  <label className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] cursor-pointer">
                    Import CSV
                    <input type="file" accept=".csv" className="hidden" onChange={(e) => void handleImportCsv(e)} />
                  </label>
                  {detectedPasswordSources.map((src) => {
  const canImport = src.count > 0;
  const title = canImport
    ? 'Import ' + src.count + ' legacy v10 logins from ' + src.label + (src.protectedCount > 0 ? '. ' + src.protectedCount + ' newer v20 logins are App-Bound encrypted and need CSV export.' : '')
    : src.protectedCount + ' ' + src.label + ' logins are protected by App-Bound Encryption (v20). Use the browser Password Manager > Export passwords (CSV), then Import CSV.';
  return (
    <button
      key={src.id}
      type="button"
      title={title}
      disabled={!canImport || importingPasswordSource === src.id}
      onClick={() => void handleImportPasswordsFromBrowser(src.id)}
      className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] cursor-pointer disabled:opacity-50"
    >
      {importingPasswordSource === src.id
        ? 'Importing ' + src.label + '...'
        : canImport
        ? 'Import ' + src.count + ' from ' + src.label
        : src.protectedCount + ' protected (CSV)'}
    </button>
  );
})}
                  <button
                    type="button"
                    onClick={() => setShowGenerator((v) => !v)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border flex items-center gap-1 cursor-pointer ${
                      showGenerator
                        ? 'border-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                        : 'border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)]'
                    }`}
                  >
                    <RefreshCw className="w-3 h-3" />
                    Password Generator
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-xs text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Strong Password Generator */}
              {showGenerator && (
                <div className="p-3.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="flex-1 min-w-[180px] px-3 py-1.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-surface)] border border-[var(--vesper-border)] font-mono text-xs break-all text-[var(--vesper-text)]">
                      {generatedPw}
                    </code>
                    <button
                      type="button"
                      onClick={() => regeneratePassword()}
                      title="Generate another"
                      className="p-2 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy('gen-pw', generatedPw)}
                      className="px-2.5 py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                    >
                      {copiedKey === 'gen-pw' ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSecret(generatedPw);
                        setCategory('Credential');
                        setShowFormSecret(true);
                      }}
                      className="px-3 py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] cursor-pointer"
                    >
                      Use Password
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-[var(--vesper-text-muted)]">
                    <label className="flex items-center gap-2">
                      <span>Length: <strong className="text-[var(--vesper-text)] font-mono tabular-nums">{pwLen}</strong></span>
                      <input
                        type="range"
                        min={8}
                        max={48}
                        value={pwLen}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setPwLen(next);
                          regeneratePassword({ len: next });
                        }}
                        className="w-24 accent-[var(--vesper-accent)] cursor-pointer"
                      />
                    </label>
                    {[
                      { label: 'A–Z', checked: pwUpper, toggle: (v: boolean) => { setPwUpper(v); regeneratePassword({ u: v }); } },
                      { label: 'a–z', checked: pwLower, toggle: (v: boolean) => { setPwLower(v); regeneratePassword({ l: v }); } },
                      { label: '0–9', checked: pwNums, toggle: (v: boolean) => { setPwNums(v); regeneratePassword({ n: v }); } },
                      { label: '!@#$', checked: pwSyms, toggle: (v: boolean) => { setPwSyms(v); regeneratePassword({ s: v }); } },
                    ].map((opt) => (
                      <label key={opt.label} className="inline-flex items-center gap-1 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={opt.checked}
                          onChange={(e) => opt.toggle(e.target.checked)}
                          className="accent-[var(--vesper-accent)]"
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Site or title (e.g. Facebook)"
                  className="px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
                />
                <select
                  aria-label="Entry type"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VaultItem['category'])}
                  className="px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
                >
                  <option value="Credential">Login (Email / Password)</option>
                  <option value="Note">Private Note</option>
                  <option value="Recovery Key">Recovery Key</option>
                </select>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Email or username"
                  className="px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
                />
              </div>

              {category === 'Note' ? (
                <textarea
                  required
                  rows={2}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder="Encrypted note content..."
                  className="w-full px-3 py-2 text-xs font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)] resize-none"
                />
              ) : (
                <div className="relative flex items-center">
                  <input
                    type={showFormSecret ? 'text' : 'password'}
                    required
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                    placeholder={category === 'Recovery Key' ? 'Recovery code...' : 'Password'}
                    className="w-full pl-3 pr-20 py-2 text-xs font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
                  />
                  <div className="absolute right-1.5 flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        const pw = generateStrongPassword({
                          length: pwLen,
                          uppercase: pwUpper,
                          lowercase: pwLower,
                          numbers: pwNums,
                          symbols: pwSyms,
                        });
                        setSecret(pw);
                        setGeneratedPw(pw);
                        setShowFormSecret(true);
                      }}
                      title="Fill strong random password"
                      aria-label="Fill strong random password"
                      className="p-1.5 rounded text-[var(--vesper-accent)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowFormSecret((v) => !v)}
                      aria-label={showFormSecret ? 'Hide password' : 'Show password'}
                      className="p-1.5 rounded text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                    >
                      {showFormSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="Website URL (e.g. facebook.com)"
                  className="sm:w-72 px-3 py-1.5 text-xs font-mono rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingId ? 'Save Changes' : 'Encrypt & Save'}
                </button>
              </div>
            </form>

            {/* Search & Filter bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 text-[var(--vesper-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search logins, emails, or sites..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-chrome)] border border-[var(--vesper-border)] w-fit">
                {(
                  [
                    { id: 'All', label: 'All' },
                    { id: 'Credential', label: 'Logins' },
                    { id: 'Note', label: 'Notes' },
                    { id: 'Recovery Key', label: 'Keys' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterCat(tab.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] cursor-pointer ${
                      filterCat === tab.id
                        ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-sm'
                        : 'text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Records list */}
            <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] divide-y divide-[var(--vesper-border)]">
              {filteredItems.length === 0 ? (
                <p className="p-8 text-center text-xs text-[var(--vesper-text-muted)]">
                  {unlockedItems.length === 0
                    ? 'Your vault is empty. Save your first login or note above.'
                    : 'No entries match your search.'}
                </p>
              ) : (
                filteredItems.map((item) => {
                  const revealed = Boolean(revealedIds[item.id]);
                  return (
                    <div key={item.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs font-semibold text-[var(--vesper-text)]">
                              {item.title}
                            </p>
                            <span className="text-[11px] text-[var(--vesper-text-subtle)]">
                              {item.category === 'Credential' ? 'Login' : item.category}
                            </span>
                          </div>
                          {item.username && (
                            <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5 flex items-center gap-1.5">
                              <span className="truncate font-mono text-[11px]">{item.username}</span>
                              <button
                                type="button"
                                onClick={() => void handleCopy(`u-${item.id}`, item.username!)}
                                className="text-[11px] text-[var(--vesper-accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {copiedKey === `u-${item.id}` ? 'Copied' : 'Copy user'}
                              </button>
                            </p>
                          )}
                          {item.url && (
                            <button
                              type="button"
                              onClick={() => onOpenInTab?.(item.url!)}
                              className="text-[11px] font-mono text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-accent)] mt-0.5 inline-flex items-center gap-1 cursor-pointer"
                            >
                              {item.url}
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                            }
                            aria-label={revealed ? 'Hide secret' : 'Reveal secret'}
                            title={revealed ? 'Hide' : 'Reveal'}
                            className="p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                          >
                            {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopy(`s-${item.id}`, item.secret)}
                            aria-label="Copy password or secret"
                            title="Copy password"
                            className="p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                          >
                            {copiedKey === `s-${item.id}` ? (
                              <Check className="w-3.5 h-3.5 text-[var(--vesper-success)]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditStart(item)}
                            aria-label={`Edit ${item.title}`}
                            title="Edit"
                            className="p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteItem(item.id)}
                            aria-label={`Delete ${item.title}`}
                            title="Delete"
                            className="p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-danger)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs font-mono bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] rounded-[var(--vesper-radius-sm)] px-3 py-2 break-words">
                        {revealed
                          ? item.secret
                          : '•'.repeat(Math.min(36, Math.max(12, item.secret.length)))}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Raw Ciphertext Inspector */}
        {envelope && (
          <div className="pt-2 space-y-2">
            <button
              type="button"
              onClick={() => setShowCiphertext((v) => !v)}
              className="text-xs font-medium text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              {showCiphertext
                ? 'Hide raw encrypted payload stored locally'
                : 'Inspect raw encrypted payload stored locally'}
            </button>
            {showCiphertext && (
              <pre className="p-4 rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[11px] font-mono text-[var(--vesper-text-muted)] overflow-x-auto max-h-56 vesper-scroll">
                {JSON.stringify(envelope, null, 2)}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
