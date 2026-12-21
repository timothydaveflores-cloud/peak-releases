import React, { useEffect, useState } from 'react';
import { X, Minus, Plus, ExternalLink, BookOpen } from 'lucide-react';

export interface ReaderBlock {
  type: 'h2' | 'h3' | 'p' | 'blockquote' | 'li';
  text: string;
}

export interface ReaderArticle {
  title: string;
  byline: string;
  siteName: string;
  url: string;
  wordCount: number;
  readMinutes: number;
  blocks: ReaderBlock[];
}

type PaperTheme = 'light' | 'sepia' | 'dark';

const READER_PREFS_KEY = 'peak_reader_prefs_v1';

function loadReaderPrefs(): { paper: PaperTheme; fontSize: number } {
  try {
    const raw = JSON.parse(localStorage.getItem(READER_PREFS_KEY) || '{}') as {
      paper?: PaperTheme;
      fontSize?: number;
    };
    const paper: PaperTheme =
      raw.paper === 'sepia' || raw.paper === 'dark' ? raw.paper : 'light';
    const fontSize =
      typeof raw.fontSize === 'number' && raw.fontSize >= 14 && raw.fontSize <= 26
        ? raw.fontSize
        : 18;
    return { paper, fontSize };
  } catch {
    return { paper: 'light', fontSize: 18 };
  }
}

const PAPER_STYLES: Record<PaperTheme, string> = {
  light: 'bg-[#fdfdfc] text-[#1c1917]',
  sepia: 'bg-[#f4ecd8] text-[#3b2f21]',
  dark: 'bg-[#12151c] text-[#e5e7eb]',
};

const BAR_STYLES: Record<PaperTheme, string> = {
  light: 'bg-[#f4f4f1] border-[#e2e0da] text-[#3f3d38]',
  sepia: 'bg-[#ebe0c6] border-[#d7c8a5] text-[#4d3d2a]',
  dark: 'bg-[#1a1f29] border-[#2a3140] text-[#cbd5e1]',
};

interface ReaderModeOverlayProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  article: ReaderArticle | null;
  onClose: () => void;
}

export function ReaderModeOverlay({
  open,
  loading,
  error,
  article,
  onClose,
}: ReaderModeOverlayProps) {
  const [paper, setPaper] = useState<PaperTheme>(() => loadReaderPrefs().paper);
  const [fontSize, setFontSize] = useState<number>(() => loadReaderPrefs().fontSize);

  useEffect(() => {
    try {
      localStorage.setItem(READER_PREFS_KEY, JSON.stringify({ paper, fontSize }));
    } catch {
      // ignore storage errors
    }
  }, [paper, fontSize]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={`fixed inset-0 z-[92] flex flex-col ${PAPER_STYLES[paper]}`}>
      {/* Reader Toolbar */}
      <header
        className={`px-4 py-2.5 border-b flex items-center justify-between gap-3 shrink-0 ${BAR_STYLES[paper]}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 shrink-0 opacity-80" />
          <span className="text-xs font-semibold truncate">Reader Mode</span>
          {article && (
            <span className="hidden sm:inline text-xs opacity-65 truncate">
              · {article.wordCount} words · ~{article.readMinutes} min read
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Font size */}
          <div className="flex items-center rounded border border-current/20 overflow-hidden">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(14, s - 1))}
              aria-label="Decrease text size"
              className="px-2 py-1 hover:bg-black/10 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono tabular-nums">{fontSize}</span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(26, s + 1))}
              aria-label="Increase text size"
              className="px-2 py-1 hover:bg-black/10 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Paper themes */}
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'light', label: 'Light', swatch: 'bg-[#fdfdfc] border-slate-400' },
                { id: 'sepia', label: 'Sepia', swatch: 'bg-[#f4ecd8] border-amber-700/50' },
                { id: 'dark', label: 'Dark', swatch: 'bg-[#12151c] border-slate-500' },
              ] as { id: PaperTheme; label: string; swatch: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.label}
                aria-label={`${opt.label} reader theme`}
                onClick={() => setPaper(opt.id)}
                className={`w-6 h-6 rounded-full border ${opt.swatch} cursor-pointer ${
                  paper === opt.id ? 'ring-2 ring-indigo-500 ring-offset-1' : 'opacity-75 hover:opacity-100'
                }`}
              />
            ))}
          </div>

          {article?.url && (
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              title="View original page"
              className="p-1.5 rounded hover:bg-black/10 opacity-75 hover:opacity-100"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs font-medium rounded border border-current/25 hover:bg-black/10 flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Exit
          </button>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-10">
        <article className="max-w-[700px] mx-auto space-y-5">
          {loading ? (
            <p className="text-sm opacity-70 py-16 text-center">Extracting article text…</p>
          ) : error ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm font-medium">{error}</p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded border border-current/25 hover:bg-black/10 cursor-pointer"
              >
                Back to page
              </button>
            </div>
          ) : article ? (
            <>
              <div className="space-y-2 pb-4 border-b border-current/15">
                {article.siteName && (
                  <p className="text-xs font-medium uppercase tracking-wider opacity-60">
                    {article.siteName}
                  </p>
                )}
                <h1 className="font-display font-bold text-3xl leading-tight">
                  {article.title}
                </h1>
                {article.byline && (
                  <p className="text-xs opacity-65">{article.byline}</p>
                )}
              </div>

              <div
                style={{ fontSize: `${fontSize}px`, lineHeight: 1.72 }}
                className="space-y-4 font-serif"
              >
                {article.blocks.map((block, i) => {
                  if (block.type === 'h2') {
                    return (
                      <h2
                        key={i}
                        className="font-display font-semibold text-[1.3em] leading-snug pt-3"
                      >
                        {block.text}
                      </h2>
                    );
                  }
                  if (block.type === 'h3') {
                    return (
                      <h3
                        key={i}
                        className="font-display font-semibold text-[1.12em] leading-snug pt-2"
                      >
                        {block.text}
                      </h3>
                    );
                  }
                  if (block.type === 'blockquote') {
                    return (
                      <blockquote
                        key={i}
                        className="border-l-4 border-current/30 pl-4 italic opacity-85"
                      >
                        {block.text}
                      </blockquote>
                    );
                  }
                  if (block.type === 'li') {
                    return (
                      <p key={i} className="pl-5 relative">
                        <span aria-hidden className="absolute left-1 opacity-60">•</span>
                        {block.text}
                      </p>
                    );
                  }
                  return <p key={i}>{block.text}</p>;
                })}
              </div>
            </>
          ) : null}
        </article>
      </div>
    </div>
  );
}
