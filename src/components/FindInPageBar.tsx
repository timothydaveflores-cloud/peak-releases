import React, { useEffect, useRef } from 'react';
import { ChevronUp, ChevronDown, X } from 'lucide-react';

interface FindInPageBarProps {
  open: boolean;
  query: string;
  activeMatch: number;
  totalMatches: number;
  isDesktop: boolean;
  onChangeQuery: (value: string) => void;
  onFindNext: (forward: boolean) => void;
  onClose: () => void;
}

export function FindInPageBar({
  open,
  query,
  activeMatch,
  totalMatches,
  isDesktop,
  onChangeQuery,
  onFindNext,
  onClose,
}: FindInPageBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      const raf = window.requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="search"
      aria-label="Find in page"
      className="fixed top-24 right-4 z-40 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] shadow-xl"
    >
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => onChangeQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onFindNext(!e.shiftKey);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          }
        }}
        placeholder={isDesktop ? 'Find in page…' : 'Find (Desktop .exe)'}
        aria-label="Find text in current page"
        className="w-44 sm:w-52 px-2 py-1 text-xs bg-transparent text-[var(--vesper-text)] placeholder:text-[var(--vesper-text-subtle)] focus:outline-none"
      />

      {query.trim() && isDesktop && (
        <span className="text-[11px] font-mono tabular-nums text-[var(--vesper-text-subtle)] px-1 whitespace-nowrap">
          {totalMatches > 0 ? `${activeMatch}/${totalMatches}` : '0/0'}
        </span>
      )}

      <button
        type="button"
        onClick={() => onFindNext(false)}
        disabled={!query.trim()}
        aria-label="Previous match"
        className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] disabled:opacity-35 cursor-pointer"
      >
        <ChevronUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onFindNext(true)}
        disabled={!query.trim()}
        aria-label="Next match"
        className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] disabled:opacity-35 cursor-pointer"
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close find bar"
        className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
