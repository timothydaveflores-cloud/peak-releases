import React from 'react';
import {
  Camera,
  Mic,
  Video,
  MapPin,
  Bell,
  MonitorUp,
  ShieldAlert,
} from 'lucide-react';
import type {
  PendingPermissionRequest,
  SitePermissionDecision,
  SitePermissionRequestType,
} from '../types/browser';

interface PermissionPromptProps {
  request: PendingPermissionRequest | null;
  queueCount: number;
  onRespond: (requestId: string, decision: SitePermissionDecision) => void;
}

const PERMISSION_META: Record<
  SitePermissionRequestType,
  { label: string; icon: typeof Camera }
> = {
  camera: { label: 'use your camera', icon: Camera },
  microphone: { label: 'use your microphone', icon: Mic },
  'camera-microphone': { label: 'use your camera and microphone', icon: Video },
  geolocation: { label: 'know your location', icon: MapPin },
  notifications: { label: 'show notifications', icon: Bell },
  'display-capture': { label: 'share your screen', icon: MonitorUp },
};

function formatOriginLabel(origin: string): string {
  try {
    return new URL(origin).host;
  } catch {
    return origin;
  }
}

export function PermissionPrompt({
  request,
  queueCount,
  onRespond,
}: PermissionPromptProps) {
  if (!request) return null;

  const meta = PERMISSION_META[request.permission] ?? {
    label: 'access a device permission',
    icon: ShieldAlert,
  };
  const Icon = meta.icon;
  const host = formatOriginLabel(request.origin);
  const isPrivateRequest = request.partition === 'incognito';

  return (
    <div
      role="dialog"
      aria-live="assertive"
      aria-label="Site permission request"
      className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,430px)] rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-xl p-4 space-y-3.5"
    >
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)] flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold font-display truncate" title={request.origin}>
              {host}
            </p>
            {queueCount > 1 && (
              <span className="text-[11px] font-medium text-[var(--vesper-text-subtle)] shrink-0">
                +{queueCount - 1} more
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5 leading-relaxed">
            wants to <strong className="text-[var(--vesper-text)]">{meta.label}</strong>.
          </p>
          <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-1">
            {isPrivateRequest
              ? 'Private session · saved in memory only until exit.'
              : 'Blocked until you approve. Manage anytime in Shield.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onRespond(request.requestId, 'block-always')}
          className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] text-[var(--vesper-danger)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
        >
          Always block
        </button>
        <button
          type="button"
          onClick={() => onRespond(request.requestId, 'allow-always')}
          className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] cursor-pointer"
        >
          Always allow
        </button>
        <button
          type="button"
          onClick={() => onRespond(request.requestId, 'block-once')}
          className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
        >
          Block this time
        </button>
        <button
          type="button"
          onClick={() => onRespond(request.requestId, 'allow-once')}
          className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
        >
          Allow this time
        </button>
      </div>
    </div>
  );
}
