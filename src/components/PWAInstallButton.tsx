import { useState } from 'react';
import { Download, Smartphone, Check, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'menu' | 'button';
  onAction?: () => void;
}

export function PWAInstallButton({
  variant = 'button',
  onAction,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'button') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vesper-success)] whitespace-nowrap shrink-0">
          <Check className="w-3.5 h-3.5" />
          Installed
        </span>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onAction?.();
      return;
    }
    setShowGuide(true);
  };

  // In compact menu variant, only show native install or iOS guide so menu stays clean
  if (variant === 'menu' && !isInstallable && !isIOS) {
    return null;
  }

  const label = isInstallable
    ? 'Install Peak App'
    : isIOS
    ? 'Install on iOS'
    : 'Install Guide';

  return (
    <>
      {variant === 'menu' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full px-2 py-1.5 rounded-[var(--vesper-radius-sm)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-2 text-left text-xs font-medium text-[var(--vesper-accent)] cursor-pointer"
        >
          {isIOS ? (
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Download className="w-3.5 h-3.5 shrink-0" />
          )}
          {label}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className={`px-3.5 py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            isInstallable
              ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)]'
              : 'border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)]'
          }`}
        >
          {isIOS ? (
            <Smartphone className="w-3.5 h-3.5" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          {label}
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="peak-install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="peak-install-guide-title"
                  className="font-display font-semibold text-base"
                >
                  {isIOS ? 'Install Peak on iPhone / iPad' : 'Install Peak on Your Device'}
                </h3>
                <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
                  Runs standalone with offline shell caching and no app store required.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-1 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-xs text-[var(--vesper-text-muted)] leading-relaxed list-decimal list-inside">
                <li>
                  Open Peak in <strong className="text-[var(--vesper-text)]">Safari</strong>.
                </li>
                <li>
                  Tap the <strong className="text-[var(--vesper-text)]">Share</strong> button in the toolbar.
                </li>
                <li>
                  Scroll down and tap{' '}
                  <strong className="text-[var(--vesper-text)]">Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <div className="space-y-2.5 text-xs text-[var(--vesper-text-muted)] leading-relaxed">
                <p>
                  <strong className="text-[var(--vesper-text)]">Windows / macOS (Chrome or Edge):</strong>{' '}
                  Click the install icon in the browser address bar, or open menu → <em>Save and share / Apps → Install Peak</em>.
                </p>
                <p>
                  <strong className="text-[var(--vesper-text)]">macOS (Safari):</strong>{' '}
                  Choose <em>File → Add to Dock</em>.
                </p>
                <p>
                  <strong className="text-[var(--vesper-text)]">Android (Chrome / Edge):</strong>{' '}
                  Tap the menu (⋮) → <em>Install app</em> or <em>Add to Home screen</em>.
                </p>
                <p>
                  <strong className="text-[var(--vesper-text)]">iPhone / iPad (Safari):</strong>{' '}
                  Tap <em>Share</em> → <em>Add to Home Screen</em>.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
