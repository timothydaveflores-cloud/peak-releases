import type { EncryptedEnvelope, VaultItem, WrappedDekSlot } from '../types/browser';

const ITERATIONS = 120000;
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function randomInt(max: number): number {
  const arr = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max;
  let val = 0;
  do {
    crypto.getRandomValues(arr);
    val = arr[0];
  } while (val >= limit);
  return val % max;
}

export function normalizeRecoveryKey(input: string): string {
  return input
    .toUpperCase()
    .replace(/^PEAK[-_\s]*/i, '')
    .replace(/[^A-Z2-9]/g, '');
}

export function generateRecoveryKey(): string {
  let raw = '';
  for (let i = 0; i < 32; i++) {
    raw += RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)];
  }
  const groups = raw.match(/.{1,4}/g) ?? [raw];
  return `PEAK-${groups.join('-')}`;
}

export interface PasswordOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}

export function generateStrongPassword(opts: PasswordOptions): string {
  const sets: string[] = [];
  if (opts.uppercase) sets.push('ABCDEFGHJKLMNPQRSTUVWXYZ');
  if (opts.lowercase) sets.push('abcdefghijkmnopqrstuvwxyz');
  if (opts.numbers) sets.push('23456789');
  if (opts.symbols) sets.push('!@#$%^&*-_=+?');
  if (sets.length === 0) sets.push('abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789');

  const all = sets.join('');
  const length = Math.max(8, Math.min(64, Math.round(opts.length)));
  const chars: string[] = [];

  for (const s of sets) {
    if (chars.length < length) {
      chars.push(s[randomInt(s.length)]);
    }
  }
  while (chars.length < length) {
    chars.push(all[randomInt(all.length)]);
  }
  // CSPRNG Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

async function deriveKey(
  secret: string,
  salt: Uint8Array,
  iterations: number = ITERATIONS
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function importRawDek(dekBytes: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    dekBytes as BufferSource,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function wrapDek(dekBytes: Uint8Array, secret: string): Promise<WrappedDekSlot> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const kek = await deriveKey(secret, salt, ITERATIONS);
  const wrapped = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    kek,
    dekBytes as BufferSource
  );
  return {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    wrappedKey: bytesToBase64(new Uint8Array(wrapped)),
  };
}

async function unwrapDek(
  slot: WrappedDekSlot,
  secret: string,
  iterations: number
): Promise<Uint8Array> {
  const salt = base64ToBytes(slot.salt);
  const iv = base64ToBytes(slot.iv);
  const wrapped = base64ToBytes(slot.wrappedKey);
  const kek = await deriveKey(secret, salt, iterations);
  const raw = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    kek,
    wrapped as BufferSource
  );
  return new Uint8Array(raw);
}

async function encryptItemsWithDek(
  items: VaultItem[],
  dekBytes: Uint8Array
): Promise<{ iv: string; ciphertext: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const dekKey = await importRawDek(dekBytes);
  const plaintext = new TextEncoder().encode(JSON.stringify(items));
  const ciphertextBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    dekKey,
    plaintext
  );
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertextBuffer)),
  };
}

async function decryptItemsWithDek(
  envelope: EncryptedEnvelope,
  dekBytes: Uint8Array
): Promise<VaultItem[]> {
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const dekKey = await importRawDek(dekBytes);
  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    dekKey,
    ciphertext as BufferSource
  );
  const parsed = JSON.parse(new TextDecoder().decode(decryptedBuffer));
  if (!Array.isArray(parsed)) {
    throw new Error('Decrypted payload has an unexpected format.');
  }
  return parsed as VaultItem[];
}

export interface VaultUnlockResult {
  items: VaultItem[];
  envelope: EncryptedEnvelope;
  dekBytes: Uint8Array;
  recovered: boolean;
}

/** Creates a brand-new v2 encrypted vault dual-wrapped with passphrase AND recovery key. */
export async function createVaultWithRecoveryKey(
  items: VaultItem[],
  passphrase: string
): Promise<{ envelope: EncryptedEnvelope; recoveryKey: string; dekBytes: Uint8Array }> {
  const dekBytes = crypto.getRandomValues(new Uint8Array(32));
  const recoveryKey = generateRecoveryKey();
  const [passphraseSlot, recoverySlot, encrypted] = await Promise.all([
    wrapDek(dekBytes, passphrase),
    wrapDek(dekBytes, normalizeRecoveryKey(recoveryKey)),
    encryptItemsWithDek(items, dekBytes),
  ]);

  return {
    envelope: {
      version: 2,
      algorithm: 'AES-GCM-256',
      kdf: 'PBKDF2-SHA-256',
      iterations: ITERATIONS,
      salt: passphraseSlot.salt,
      iv: encrypted.iv,
      ciphertext: encrypted.ciphertext,
      passphraseSlot,
      recoverySlot,
      updatedAt: Date.now(),
    },
    recoveryKey,
    dekBytes,
  };
}

/** Fast re-encryption of items using the already-unlocked in-memory DEK (no PBKDF2 delay). */
export async function reencryptVaultWithDek(
  envelope: EncryptedEnvelope,
  items: VaultItem[],
  dekBytes: Uint8Array
): Promise<EncryptedEnvelope> {
  const encrypted = await encryptItemsWithDek(items, dekBytes);
  return {
    ...envelope,
    iv: encrypted.iv,
    ciphertext: encrypted.ciphertext,
    updatedAt: Date.now(),
  };
}

/** Updates the passphrase slot for a v2 vault (or upgrades v1 → v2). */
export async function changeVaultPassphrase(
  envelope: EncryptedEnvelope,
  items: VaultItem[],
  dekBytes: Uint8Array,
  newPassphrase: string
): Promise<EncryptedEnvelope> {
  const [passphraseSlot, encrypted] = await Promise.all([
    wrapDek(dekBytes, newPassphrase),
    encryptItemsWithDek(items, dekBytes),
  ]);
  return {
    ...envelope,
    version: 2,
    iterations: ITERATIONS,
    salt: passphraseSlot.salt,
    iv: encrypted.iv,
    ciphertext: encrypted.ciphertext,
    passphraseSlot,
    updatedAt: Date.now(),
  };
}

/** Generates a new Recovery Key and binds it to the vault's DEK (works for both v1 upgrade & v2 rotation). */
export async function rotateRecoveryKey(
  envelope: EncryptedEnvelope,
  items: VaultItem[],
  dekBytes: Uint8Array,
  currentPassphrase?: string
): Promise<{ envelope: EncryptedEnvelope; recoveryKey: string }> {
  const recoveryKey = generateRecoveryKey();
  const recoverySlot = await wrapDek(dekBytes, normalizeRecoveryKey(recoveryKey));
  let passphraseSlot = envelope.passphraseSlot;
  if (!passphraseSlot) {
    if (!currentPassphrase) {
      throw new Error('Passphrase required to upgrade vault to recovery key support.');
    }
    passphraseSlot = await wrapDek(dekBytes, currentPassphrase);
  }
  const encrypted = await encryptItemsWithDek(items, dekBytes);
  return {
    envelope: {
      ...envelope,
      version: 2,
      iterations: ITERATIONS,
      salt: passphraseSlot.salt,
      iv: encrypted.iv,
      ciphertext: encrypted.ciphertext,
      passphraseSlot,
      recoverySlot,
      updatedAt: Date.now(),
    },
    recoveryKey,
  };
}

/** Unlocks either a v2 vault or legacy v1 vault with the user's passphrase. */
export async function unlockVaultWithPassphrase(
  envelope: EncryptedEnvelope,
  passphrase: string
): Promise<VaultUnlockResult> {
  const iterations = envelope.iterations || ITERATIONS;
  if (envelope.version === 2 && envelope.passphraseSlot) {
    const dekBytes = await unwrapDek(envelope.passphraseSlot, passphrase, iterations);
    const items = await decryptItemsWithDek(envelope, dekBytes);
    return { items, envelope, dekBytes, recovered: false };
  }

  // Legacy v1 vault fallback: decrypt directly then keep a fresh DEK ready for optional upgrade
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const key = await deriveKey(passphrase, salt, iterations);
  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
  const parsed = JSON.parse(new TextDecoder().decode(decryptedBuffer));
  if (!Array.isArray(parsed)) {
    throw new Error('Decrypted payload has an unexpected format.');
  }
  const dekBytes = crypto.getRandomValues(new Uint8Array(32));
  return { items: parsed as VaultItem[], envelope, dekBytes, recovered: false };
}

/** Unlocks a v2 vault using the user's saved Recovery Key file / string. */
export async function unlockVaultWithRecoveryKey(
  envelope: EncryptedEnvelope,
  rawRecoveryKey: string
): Promise<VaultUnlockResult> {
  if (!envelope.recoverySlot) {
    throw new Error('This vault does not have a Recovery Key set up.');
  }
  const normalized = normalizeRecoveryKey(rawRecoveryKey);
  if (normalized.length < 16) {
    throw new Error('Recovery Key looks incomplete.');
  }
  const iterations = envelope.iterations || ITERATIONS;
  const dekBytes = await unwrapDek(envelope.recoverySlot, normalized, iterations);
  const items = await decryptItemsWithDek(envelope, dekBytes);
  return { items, envelope, dekBytes, recovered: true };
}

export async function encryptVaultItems(
  items: VaultItem[],
  passphrase: string
): Promise<EncryptedEnvelope> {
  const { envelope } = await createVaultWithRecoveryKey(items, passphrase);
  return envelope;
}

export async function computeSha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(input));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function isWebCryptoAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.crypto !== 'undefined' &&
    typeof window.crypto.subtle !== 'undefined'
  );
}
