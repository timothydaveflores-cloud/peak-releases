import React from 'react';
import { X, ArrowLeft, ArrowRight, Check } from 'lucide-react';

interface TourOverlayProps {
  open: boolean;
  stepIndex: number;
  onChangeStep: (next: number) => void;
  onClose: () => void;
  onNavigate: (url: string) => void;
}

export const TOUR_STEPS: {
  title: string;
  body: string;
  targetUrl?: string;
  actionLabel?: string;
}[] = [
  {
    title: 'Welcome to Peak by FloresOps',
    body: 'Peak is a calm, open-source-spirited browser designed for speed, privacy, and low memory usage. This quick tour walks through the essentials—you can skip or replay it anytime from the User Guide.',
    targetUrl: 'peak://newtab',
  },
  {
    title: 'Standard, Work & Separate Windows',
    body: 'Keep personal and work browsing completely separated. Open Work and Standard in separate browser windows for multi-monitor setups, pop any tab into its own window, or launch a Private window.',
  },
  {
    title: 'Simple Mode & Tab Layout',
    body: 'Want fewer buttons? Turn on Simple Mode from the Menu button (•••) to tuck extra buttons neatly into one menu. Prefer classic tabs or a sidebar? Switch anytime with the Top tabs / Side tabs button.',
    targetUrl: 'peak://themes',
    actionLabel: 'Preview Themes & Simple Mode',
  },
  {
    title: 'Real Shield & Encrypted DNS',
    body: 'Peak Desktop blocks known ad & tracker networks, auto-skips YouTube ads with a 2.5s safety fallback, supports custom allow/block domains, and offers optional Cloudflare DNS-over-HTTPS.',
    targetUrl: 'peak://shield',
    actionLabel: 'Open Peak Shield',
  },
  {
    title: 'Site Passport, Zoom & Permissions',
    body: 'Click the lock icon in the address bar on any site to manage Camera, Mic, Location, Notifications, and Screen Share, adjust zoom (also works with Ctrl + Mouse Wheel), or click Forget This Site to clear cookies and history for just that domain.',
  },
  {
    title: 'Encrypted Vault Autofill & Auto-Save',
    body: 'When your Vault is unlocked, Peak automatically offers to save or update submitted logins. Click the Key icon in the address bar — or right-click inside any login box and choose Fill from Peak Vault — to autofill securely.',
    targetUrl: 'peak://vault',
    actionLabel: 'Open Encrypted Vault',
  },
  {
    title: 'Peak Home Tools, World Time & Screenshots',
    body: 'Peak Home includes a built-in Unit Converter (temperature, weight, volume, length, speed, kitchen, area) and a World Time Buddy–style 24-hour comparer. Capture any page via Menu (•••) or right-click → Copy / Save screenshot, and customize your Home page in Settings.',
    targetUrl: 'peak://newtab',
    actionLabel: 'Open Peak Home',
  },
  {
    title: 'Split View, Reader Mode & Quick Tab Search',
    body: 'Tile two pages side-by-side with Split View, press Alt+R (or click the book icon) for distraction-free Reader Mode, press Ctrl+Shift+A to search open tabs, and pin bookmarks or folders to the Bookmarks Bar.',
    targetUrl: 'peak://bookmarks',
    actionLabel: 'Open Bookmarks',
  },
];

export function TourOverlay({
  open,
  stepIndex,
  onChangeStep,
  onClose,
  onNavigate,
}: TourOverlayProps) {
  if (!open) return null;

  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-label="Peak guided tour"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[440px] max-w-[calc(100vw-24px)] rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-2xl p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[var(--vesper-accent)] tabular-nums">
            Guided Tour · Step {stepIndex + 1} of {TOUR_STEPS.length}
          </p>
          <h3 className="font-display font-semibold text-base mt-0.5 leading-snug">
            {step.title}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close tour"
          className="p-1 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-[var(--vesper-text-muted)] leading-relaxed">
        {step.body}
      </p>

      {step.targetUrl && step.actionLabel && (
        <button
          type="button"
          onClick={() => onNavigate(step.targetUrl!)}
          className="text-xs font-medium text-[var(--vesper-accent)] hover:underline cursor-pointer"
        >
          {step.actionLabel}
        </button>
      )}

      {/* Progress dots (minimal line bars) */}
      <div className="flex items-center gap-1.5">
        {TOUR_STEPS.map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onChangeStep(idx)}
            aria-label={`Go to tour step ${idx + 1}`}
            className={`h-1 flex-1 rounded-full transition-colors cursor-pointer ${
              idx <= stepIndex
                ? 'bg-[var(--vesper-accent)]'
                : 'bg-[var(--vesper-border)]'
            }`}
          />
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-text)] cursor-pointer"
        >
          Skip tour
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onChangeStep(stepIndex - 1)}
            className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] disabled:opacity-35 flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Done
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                const nextIdx = stepIndex + 1;
                onChangeStep(nextIdx);
                const nextStep = TOUR_STEPS[nextIdx];
                if (nextStep?.targetUrl) {
                  onNavigate(nextStep.targetUrl);
                }
              }}
              className="px-3.5 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1 cursor-pointer"
            >
              Next
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
