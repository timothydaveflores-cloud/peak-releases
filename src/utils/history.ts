import type { ProfileId } from '../types/browser';

export interface HistoryEntry {
  url: string;
  title: string;
  visitedAt: number;
  favicon?: string;
}

const MAX_ENTRIES = 2000;
const SAME_PAGE_WINDOW_MS = 30 * 60 * 1000;

const cache: Partial<Record<ProfileId, HistoryEntry[]>> = {};
const saveTimers: Partial<Record<ProfileId, number>> = {};
const listeners = new Set<() => void>();
const tabUrls = new Map<string, string>();

const storageKey = (profile: ProfileId) => `peak_history_v1_${profile}`;

function isValid(e: unknown): e is HistoryEntry {
  const x = e as HistoryEntry;
  return Boolean(x) && typeof x.url === 'string' && typeof x.visitedAt === 'number';
}

function load(profile: ProfileId): HistoryEntry[] {
  const hit = cache[profile];
  if (hit) return hit;
  let list: HistoryEntry[] = [];
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey(profile)) ?? '[]');
    if (Array.isArray(raw)) list = raw.filter(isValid).slice(0, MAX_ENTRIES);
  } catch {
    list = [];
  }
  cache[profile] = list;
  return list;
}

function notify() {
  listeners.forEach((fn) => fn());
}

function persist(profile: ProfileId) {
  const prev = saveTimers[profile];
  if (prev) window.clearTimeout(prev);
  saveTimers[profile] = window.setTimeout(() => {
    try {
      localStorage.setItem(storageKey(profile), JSON.stringify(cache[profile] ?? []));
    } catch {
      // storage full: ignore
    }
  }, 600);
  notify();
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key && e.key.startsWith('peak_history_v1_')) {
      delete cache.standard;
      delete cache.work;
      notify();
    }
  });
}

export function getHistory(profile: ProfileId): HistoryEntry[] {
  return load(profile);
}

export function subscribeHistory(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Call from webview updates. Only http(s) pages are saved. Never call for Private tabs. */
export function recordNavigation(
  profile: ProfileId,
  tabId: string,
  patch: { url?: string; title?: string; favicon?: string }
) {
  if (patch.url) tabUrls.set(tabId, patch.url);
  const url = patch.url ?? tabUrls.get(tabId);
  if (!url || !/^https?:\/\//i.test(url)) return;
  const list = load(profile);
  const now = Date.now();

  if (patch.url) {
    const top = list[0];
    if (top && top.url === url && now - top.visitedAt < SAME_PAGE_WINDOW_MS) {
      top.visitedAt = now;
      if (patch.title) top.title = patch.title;
      if (patch.favicon) top.favicon = patch.favicon;
    } else {
      list.unshift({ url, title: patch.title ?? '', visitedAt: now, favicon: patch.favicon });
      if (list.length > MAX_ENTRIES) list.length = MAX_ENTRIES;
    }
    persist(profile);
    return;
  }

  // title / favicon arrived after the page: update the matching recent entry
  const match = list.slice(0, 6).find((e) => e.url === url);
  if (!match) return;
  let changed = false;
  if (patch.title && patch.title !== match.title) {
    match.title = patch.title;
    changed = true;
  }
  if (patch.favicon && patch.favicon !== match.favicon) {
    match.favicon = patch.favicon;
    changed = true;
  }
  if (changed) persist(profile);
}

export function forgetTab(tabId: string) {
  tabUrls.delete(tabId);
}

export function removeHistoryEntry(profile: ProfileId, url: string, visitedAt: number) {
  cache[profile] = load(profile).filter((e) => !(e.url === url && e.visitedAt === visitedAt));
  persist(profile);
}

/** Remove everything newer than `sinceMs` (use 0 for all). */
export function clearHistorySince(profile: ProfileId, sinceMs: number) {
  cache[profile] = sinceMs <= 0 ? [] : load(profile).filter((e) => e.visitedAt < sinceMs);
  persist(profile);
}
