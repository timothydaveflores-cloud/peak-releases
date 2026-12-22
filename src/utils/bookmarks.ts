import type {
  BookmarkCategory,
  BookmarkItem,
  ImportedBookmarkCandidate,
} from '../types/browser';

export const BOOKMARK_CATEGORIES: BookmarkCategory[] = [
  'Development',
  'Design',
  'Work & Docs',
  'News & Reading',
  'Social',
  'Finance',
  'Shopping',
  'Entertainment',
  'General',
];

const CATEGORY_RULES: { category: BookmarkCategory; keywords: string[] }[] = [
  {
    category: 'Development',
    keywords: [
      'github',
      'gitlab',
      'stackoverflow',
      'mdn',
      'mozilla',
      'npmjs',
      'crates.io',
      'rust-lang',
      'typescriptlang',
      'react.dev',
      'vite',
      'vercel',
      'netlify',
      'cloudflare',
      'docker',
      'kubernetes',
      'postgres',
      'python',
      'dev.to',
      'hackernews',
      'news.ycombinator',
      'api',
      'docs.',
      'developer',
      'code',
    ],
  },
  {
    category: 'Design',
    keywords: [
      'figma',
      'dribbble',
      'behance',
      'linear.style',
      'fonts.google',
      'unsplash',
      'are.na',
      'read.cv',
      'framer',
      'tailwind',
      'color',
      'typewolf',
      'ui',
      'ux',
      'design',
      'icon',
      'mobbin',
      'layers',
    ],
  },
  {
    category: 'Work & Docs',
    keywords: [
      'notion',
      'linear',
      'jira',
      'confluence',
      'slack',
      'zoom',
      'meet.google',
      'calendar',
      'docs.google',
      'drive.google',
      'sheets',
      'airtable',
      'asana',
      'trello',
      'dropbox',
      'miro',
      'loom',
      'mail',
      'outlook',
      'proton',
      'atlassian',
      'work',
      'dashboard',
      'analytics',
      'floresops',
    ],
  },
  {
    category: 'Social',
    keywords: [
      'facebook',
      'instagram',
      'x.com',
      'twitter',
      'threads.net',
      'linkedin',
      'mastodon',
      'bsky',
      'bluesky',
      'reddit',
      'discord',
      'signal',
      'telegram',
      'whatsapp',
      'community',
      'forum',
    ],
  },
  {
    category: 'Entertainment',
    keywords: [
      'youtube',
      'netflix',
      'spotify',
      'twitch',
      'vimeo',
      'imdb',
      'letterboxd',
      'soundcloud',
      'bandcamp',
      'music',
      'podcast',
      'steam',
      'game',
      'plex',
    ],
  },
  {
    category: 'Finance',
    keywords: [
      'bank',
      'stripe',
      'wise',
      'paypal',
      'venmo',
      'revolut',
      'coinbase',
      'kraken',
      'robinhood',
      'fidelity',
      'vanguard',
      'bloomberg',
      'yahoo.com/finance',
      'finance',
      'invest',
      'tax',
      'invoice',
      'ledger',
    ],
  },
  {
    category: 'Shopping',
    keywords: [
      'amazon',
      'ebay',
      'etsy',
      'shopify',
      'ikea',
      'apple.com/shop',
      'bestbuy',
      'store',
      'shop',
      'market',
      'cart',
      'buy',
    ],
  },
  {
    category: 'News & Reading',
    keywords: [
      'nytimes',
      'theguardian',
      'bbc',
      'reuters',
      'apnews',
      'theverge',
      'arstechnica',
      'wired',
      'substack',
      'medium',
      'wikipedia',
      'arxiv',
      'eff.org',
      'privacyguides',
      'news',
      'journal',
      'blog',
      'article',
      'essay',
      'book',
      'read',
    ],
  },
];

export function isBookmarkletUrl(rawUrl: string): boolean {
  return /^\s*javascript:/i.test(rawUrl || '');
}

export function normalizeBookmarkUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (isBookmarkletUrl(trimmed)) return trimmed;
  if (/^(https?:\/\/|peak:\/\/|vesper:\/\/|file:\/\/|about:)/i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}
export function normalizeUrlKey(rawUrl: string): string {
  if (isBookmarkletUrl(rawUrl)) return rawUrl.trim();
  try {
    const isInternal = rawUrl.startsWith('peak://') || rawUrl.startsWith('vesper://');
    const u = new URL(rawUrl.startsWith('http') || isInternal ? rawUrl : `https://${rawUrl}`);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    const path = u.pathname.replace(/\/+$/, '').toLowerCase();
    return `${host}${path}${u.search}`;
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  }
}

export function extractDomain(rawUrl: string): string {
  if (isBookmarkletUrl(rawUrl)) return 'Bookmarklet';
  if (rawUrl.startsWith('peak://') || rawUrl.startsWith('vesper://')) {
    return 'peak://';
  }
  try {
    const u = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function classifyBookmark(url: string, title: string): BookmarkCategory {
  const haystack = `${url} ${title}`.toLowerCase();
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((kw) => haystack.includes(kw))) {
      return rule.category;
    }
  }
  return 'General';
}

export interface AutoSortResult {
  bookmarks: BookmarkItem[];
  reclassifiedCount: number;
  removedDuplicatesCount: number;
}

export function autoSortBookmarks(
  items: BookmarkItem[],
  removeDuplicates: boolean = true
): AutoSortResult {
  const seen = new Set<string>();
  let removedDuplicatesCount = 0;
  let reclassifiedCount = 0;

  const processed: BookmarkItem[] = [];

  for (const item of items) {
    const key = normalizeUrlKey(item.url);
    if (removeDuplicates && seen.has(key)) {
      removedDuplicatesCount += 1;
      continue;
    }
    seen.add(key);

    const suggested = classifyBookmark(item.url, item.title);
    if (suggested !== item.category) {
      reclassifiedCount += 1;
    }
    processed.push({
      ...item,
      category: suggested,
    });
  }

  processed.sort((a, b) => {
    const catCompare =
      BOOKMARK_CATEGORIES.indexOf(a.category) - BOOKMARK_CATEGORIES.indexOf(b.category);
    if (catCompare !== 0) return catCompare;
    return a.title.localeCompare(b.title);
  });

  return {
    bookmarks: processed,
    reclassifiedCount,
    removedDuplicatesCount,
  };
}

export function sortBookmarks(
  items: BookmarkItem[],
  mode: 'category' | 'alpha' | 'domain' | 'recent'
): BookmarkItem[] {
  const copy = [...items];
  switch (mode) {
    case 'alpha':
      return copy.sort((a, b) => a.title.localeCompare(b.title));
    case 'domain':
      return copy.sort((a, b) => extractDomain(a.url).localeCompare(extractDomain(b.url)));
    case 'recent':
      return copy.sort((a, b) => b.addedAt - a.addedAt);
    case 'category':
    default:
      return copy.sort((a, b) => {
        const diff =
          BOOKMARK_CATEGORIES.indexOf(a.category) - BOOKMARK_CATEGORIES.indexOf(b.category);
        return diff !== 0 ? diff : a.title.localeCompare(b.title);
      });
  }
}

export function cleanBookmarkTitle(rawTitle: string, url: string): string {
  const trimmed = rawTitle.replace(/\s+/g, ' ').trim();
  if (trimmed) return trimmed.slice(0, 120);
  return extractDomain(url);
}

export function mapFolderToCategory(
  folder: string,
  url: string,
  title: string
): BookmarkCategory {
  const lower = folder.toLowerCase();
  if (/(dev|code|program|tech|git|api|server|cloud|software)/.test(lower)) return 'Development';
  if (/(design|ui|ux|figma|art|photo|font|color|creative)/.test(lower)) return 'Design';
  if (/(work|office|doc|job|client|project|school|study|admin|ops|team)/.test(lower)) return 'Work & Docs';
  if (/(news|read|article|blog|wiki|research|reference)/.test(lower)) return 'News & Reading';
  if (/(social|chat|forum|community|network|mail)/.test(lower)) return 'Social';
  if (/(bank|finance|money|crypto|invest|tax|bill|budget|pay)/.test(lower)) return 'Finance';
  if (/(shop|store|buy|deal|cart|amazon|lazada|shopee)/.test(lower)) return 'Shopping';
  if (/(fun|game|music|video|movie|stream|watch|youtube|netflix|media|anime)/.test(lower)) return 'Entertainment';
  return classifyBookmark(url, title);
}

export function parseBookmarksHtml(htmlText: string): ImportedBookmarkCandidate[] {
  if (!htmlText || typeof htmlText !== 'string') return [];
  if (typeof DOMParser === 'undefined') return [];

  const doc = new DOMParser().parseFromString(htmlText, 'text/html');
  const results: ImportedBookmarkCandidate[] = [];
  const seen = new Set<string>();
  const MAX_ITEMS = 5000;

  const walkDl = (dlEl: Element, folderPath: string) => {
    if (results.length >= MAX_ITEMS) return;
    const children = Array.from(dlEl.children);
    for (let i = 0; i < children.length && results.length < MAX_ITEMS; i += 1) {
      const child = children[i];
      if (child.tagName === 'DT') {
        const heading = child.querySelector(':scope > H3');
        const nestedDl = child.querySelector(':scope > DL');
        const link = child.querySelector(':scope > A');

        if (link) {
          const href = (link.getAttribute('href') || '').trim();
          if (/^(https?:\/\/|javascript:)/i.test(href)) {
            const key = normalizeUrlKey(href);
            if (!seen.has(key)) {
              seen.add(key);
              results.push({
                title: cleanBookmarkTitle(link.textContent || '', href),
                url: href,
                folder: folderPath || 'General',
              });
            }
          }
        }

        if (heading) {
          const folderName = (heading.textContent || '').replace(/\s+/g, ' ').trim();
          const nextFolder = folderName
            ? folderPath && !/^(bookmarks bar|favorites bar|other bookmarks|other favorites|mobile bookmarks)$/i.test(folderPath)
              ? `${folderPath} / ${folderName}`
              : folderName
            : folderPath;
          if (nestedDl) {
            walkDl(nestedDl, nextFolder);
          } else if (children[i + 1]?.tagName === 'DL') {
            walkDl(children[i + 1], nextFolder);
          }
        } else if (nestedDl) {
          walkDl(nestedDl, folderPath);
        }
      } else if (child.tagName === 'DL') {
        walkDl(child, folderPath);
      }
    }
  };

  const rootDls = doc.querySelectorAll('body > dl, dl');
  if (rootDls.length > 0) {
    walkDl(rootDls[0], '');
  }

  // Fallback for non-nested HTML exports
  if (results.length === 0) {
    for (const a of Array.from(doc.querySelectorAll('a[href]'))) {
      if (results.length >= MAX_ITEMS) break;
      const href = (a.getAttribute('href') || '').trim();
      if (!/^https?:\/\//i.test(href)) continue;
      const key = normalizeUrlKey(href);
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({
        title: cleanBookmarkTitle(a.textContent || '', href),
        url: href,
        folder: 'General',
      });
    }
  }

  return results;
}
