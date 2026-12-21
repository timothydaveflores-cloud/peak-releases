import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-warning)]/40 bg-[var(--vesper-surface)] px-3 py-2 text-xs font-medium text-[var(--vesper-text)] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[var(--vesper-warning)] shrink-0" />
      <span>Offline mode — cached workspace active.</span>
    </div>
  );
}
