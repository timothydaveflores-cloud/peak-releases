import React, { useMemo, useState } from 'react';
import {
  X,
  ExternalLink,
  Plus,
  Trash2,
  Bell,
  BellOff,
  Check,
  Maximize2,
  Minimize2,
  Link2,
  ArrowLeft,
  Copy,
  Smartphone,
  Monitor,
  MoreHorizontal,
} from 'lucide-react';
import type {
  ProfileId,
  SocialAccount,
  SocialPlatformId,
  SocialStatusNote,
} from '../types/browser';

interface SocialsDrawerProps {
  open: boolean;
  onClose: () => void;
  accounts: SocialAccount[];
  notes?: SocialStatusNote[];
  profileId?: ProfileId;
  isPrivate: boolean;
  activeTabTitle?: string;
  activeTabUrl?: string;
  onRunBookmarklet?: (code: string) => boolean;
  onUpdateAccount: (id: SocialPlatformId, patch: Partial<SocialAccount>) => void;
  onAddNote?: (note: Omit<SocialStatusNote, 'id' | 'timestamp'>) => void;
  onDeleteNote?: (id: string) => void;
  onOpenInTab: (url: string, title?: string) => void;
  panelOverride?: { url: string; title?: string } | null;
  onClearPanelOverride?: () => void;
}

const MOBILE_SOCIAL_URLS: Partial<Record<SocialPlatformId, string>> = {
  youtube: 'https://m.youtube.com',
  facebook: 'https://m.facebook.com',
  x: 'https://x.com',
  instagram: 'https://www.instagram.com',
  threads: 'https://www.threads.net',
  linkedin: 'https://www.linkedin.com',
};

const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

function PlatformGlyph({ id }: { id: SocialPlatformId }) {
  switch (id) {
    case 'facebook':
      return <span className="font-display font-bold text-xs">f</span>;
    case 'instagram':
      return <span className="font-display font-bold text-[10px]">IG</span>;
    case 'x':
      return <span className="font-display font-bold text-xs">X</span>;
    case 'threads':
      return <span className="font-display font-bold text-xs">@</span>;
    case 'linkedin':
      return <span className="font-display font-bold text-[10px]">in</span>;
    case 'youtube':
      return <span className="font-display font-bold text-[10px]">YT</span>;
    case 'github':
      return <span className="font-display font-bold text-[10px]">GH</span>;
    case 'discord':
      return <span className="font-display font-bold text-[10px]">DC</span>;
    case 'slack':
      return <span className="font-display font-bold text-[10px]">SL</span>;
    case 'google-meet':
      return <span className="font-display font-bold text-[10px]">GM</span>;
    case 'zoom':
      return <span className="font-display font-bold text-[10px]">ZM</span>;
    case 'microsoft-teams':
      return <span className="font-display font-bold text-[10px]">MT</span>;
  }
}

function formatRelativeTime(timestamp: number | null): string {
  if (!timestamp) return 'Not checked';
  const diffMin = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export function SocialsDrawer({
  open,
  onClose,
  accounts,
    profileId = 'standard',
  isPrivate,
  activeTabTitle = "",
  activeTabUrl = "",
  onRunBookmarklet,
  onUpdateAccount,
  onAddNote,
  onDeleteNote,
  onOpenInTab,
  panelOverride = null,
  onClearPanelOverride,
}: SocialsDrawerProps) {
  const isElectron =
    typeof window !== 'undefined' && Boolean(window.peakDesktop?.isElectron);
  const partition = isPrivate
    ? 'incognito'
    : profileId === 'work'
    ? 'persist:work'
    : 'persist:standard';

  const [drawerTab, setDrawerTab] = useState<'platforms' | 'drafts'>('platforms');
  const [liveAccount, setLiveAccount] = useState<SocialAccount | null>(null);
  const [miniMode, setMiniMode] = useState<'mobile' | 'desktop'>('desktop');
  const [selectedPlatform, setSelectedPlatform] = useState<'all' | SocialPlatformId>('all');
  const [floating, setFloating] = useState(false);
  const [isMediaPlaying, setIsMediaPlaying] = useState(false);
  React.useEffect(() => {
    if (!liveAccount) { setIsMediaPlaying(false); return; }
    const id = window.setInterval(() => {
      try {
        const el = webviewRef.current as any;
        if (el && typeof el.isCurrentlyAudible === "function") {
          setIsMediaPlaying(Boolean(el.isCurrentlyAudible()));
        }
      } catch {}
    }, 1000);
    return () => window.clearInterval(id);
  }, [liveAccount]);
  const webviewRef = React.useRef<any>(null);
  React.useEffect(() => {
    if (panelOverride) {
      setLiveAccount(null);
      setDrawerTab('platforms');
    }
  }, [panelOverride]);
  const [editingId, setEditingId] = useState<SocialPlatformId | null>(null);
  const [handleDraft, setHandleDraft] = useState('');
  // PEAK_SOCIALS_OPS_UPGRADE
  const [mutedIds, setMutedIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("peak_socials_muted_v1") || "[]"); } catch { return []; }
  });
  const [scriptDraft, setScriptDraft] = useState<string>(() => {
    try { return localStorage.getItem("peak_edd_bookmarklet_v1") || ""; } catch { return ""; }
  });
  const [scriptStatus, setScriptStatus] = useState<string>("");
  // PEAK_BOOKMARKLET_PRESETS_V1
  const [presetName, setPresetName] = useState<string>("");
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [scriptPresets, setScriptPresets] = useState<Array<{ id: string; name: string; code: string }>>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("peak_bookmarklet_presets_v1") || "[]");
      return Array.isArray(raw) ? raw.filter((x) => x && typeof x.name === "string" && typeof x.code === "string") : [];
    } catch { return []; }
  });
  const persistPresets = (next: Array<{ id: string; name: string; code: string }>) => {
    setScriptPresets(next);
    try { localStorage.setItem("peak_bookmarklet_presets_v1", JSON.stringify(next)); } catch {}
  };
  const handleSavePreset = () => {
    const code = scriptDraft.trim();
    if (!code) return;
    const name = (presetName.trim() || `Script ${scriptPresets.length + 1}`).slice(0, 60);
    if (editingPresetId) {
      persistPresets(scriptPresets.map((pr) => (pr.id === editingPresetId ? { ...pr, name, code } : pr)));
      setEditingPresetId(null);
    } else {
      persistPresets([{ id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, code }, ...scriptPresets]);
    }
    setPresetName("");
    setScriptStatus(`Saved "${name}".`);
  };
  const handleImportBookmarkHtml = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const html = String(reader.result || "");
      const matches = [...html.matchAll(/<A[^>]*HREF="(javascript:[^"]+)"[^>]*>([^<]+)<\/A>/gi)];
      if (!matches.length) { setScriptStatus("No javascript: bookmarklets found in HTML."); return; }
      const existingCodes = new Set(scriptPresets.map((x) => x.code.trim()));
      const imported = matches
        .map((m, idx) => ({
          id: `imp-${Date.now()}-${idx}`,
          name: m[2].replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim().slice(0, 60),
          code: m[1].replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim(),
        }))
        .filter((item) => item.code && !existingCodes.has(item.code.trim()));
      if (!imported.length) { setScriptStatus("All bookmarklets already imported."); return; }
      persistPresets([...imported, ...scriptPresets]);
      setScriptStatus(`Imported ${imported.length} bookmarklets.`);
    };
    reader.readAsText(file);
    e.target.value = "";
  };
  const toggleMute = (id: string) => {
    setMutedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { localStorage.setItem("peak_socials_muted_v1", JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const [noteContent, setNoteContent] = useState('');
  const [notePlatform, setNotePlatform] = useState<SocialPlatformId>('facebook');
  const [noteKind, setNoteKind] = useState<SocialStatusNote['kind']>('status');
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const [activeHook, setActiveHook] = useState<'raw' | 'take' | 'ship' | 'thread'>('raw');
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [includeSource, setIncludeSource] = useState(true);
  const [stagedPlatform, setStagedPlatform] = useState<SocialPlatformId | null>(null);
  const [showThreadPreview, setShowThreadPreview] = useState(false);

  const connectedAccounts = useMemo(
    () => accounts.filter((a) => a.connected),
    [accounts]
  );

  const filteredNotes: SocialStatusNote[] = [];

  const [panelSize, setPanelSize] = useState<'rail' | 'mini' | 'expanded'>('mini');
  const [menuOpen, setMenuOpen] = useState(false);
  if (!open) return null;

  const startConnect = (account: SocialAccount) => {
    setEditingId(account.id);
    setHandleDraft(account.handle);
  };

  const saveConnection = (account: SocialAccount) => {
    const clean = handleDraft.trim().replace(/^@/, '');
    let profileUrl = account.baseUrl;
    if (clean && !['slack', 'google-meet', 'zoom', 'microsoft-teams'].includes(account.id)) {
      if (account.id === 'linkedin') {
        profileUrl = `https://www.linkedin.com/in/${encodeURIComponent(clean)}`;
      } else if (account.id === 'youtube') {
        profileUrl = `https://www.youtube.com/@${encodeURIComponent(clean)}`;
      } else if (account.id === 'threads') {
        profileUrl = `https://www.threads.net/@${encodeURIComponent(clean)}`;
      } else {
        profileUrl = `${account.baseUrl}/${encodeURIComponent(clean)}`;
      }
    }
    onUpdateAccount(account.id, {
      connected: true,
      handle: clean ? `@${clean}` : '',
      profileUrl,
      lastCheckedAt: Date.now(),
    });
    setEditingId(null);
  };

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    onAddNote?.({
      platformId: notePlatform,
      content: noteContent.trim(),
      kind: noteKind,
    });
    setNoteContent('');
  };

  const handleCopyAndOpen = async () => {
    const text = noteContent.trim();
    const target = accounts.find((a) => a.id === notePlatform) ?? accounts[0];
    if (text) {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedNotice(`Draft copied - paste with Ctrl+V in ${target.name}`);
        window.setTimeout(() => setCopiedNotice(null), 6000);
      } catch {
        // clipboard blocked
      }
    }
    if (isElectron) {
      setLiveAccount(target);
      setDrawerTab('platforms');
    } else {
      onOpenInTab(target.baseUrl, target.name);
    }
  };

  const formatForPlatform = (text: string, platformId: SocialPlatformId) => {
    const clean = text.trim();
    if (!clean) return '';
    const limits: Partial<Record<SocialPlatformId, number>> = {
      x: 280,
      threads: 500,
      linkedin: 3000,
      facebook: 63206,
    };
    const limit = limits[platformId];
    if (!limit || clean.length <= limit) return clean;
    return clean.slice(0, limit - 1).trimEnd() + '...';
  };

  const handleSnipeClipboard = async () => {
    try {
      const rawClip = (await navigator.clipboard.readText()).trim();
      if (!rawClip) return;
      const urlMatch = rawClip.match(/https?:\/\/\S+/i);
      const cleaned = rawClip
        .replace(/https?:\/\/\S+/gi, '')
        .replace(/^(?:>\s*)+/gm, '')
        .replace(/^["?'']+|["?'']+$/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 360);
      if (!cleaned) return;
      if (urlMatch) setSourceUrl(urlMatch[0]);
      const quoted = `"${cleaned}"\n\n`;
      setNoteContent((prev) => {
        const base = prev.trim();
        return base ? `${quoted}${base}` : quoted;
      });
      setCopiedNotice('Sniped into composer');
      window.setTimeout(() => setCopiedNotice(null), 3000);
    } catch {}
  };

  const isWideMini = Boolean(liveAccount && miniMode === 'desktop');
  const isRail = panelSize === 'rail';
  const isExpanded = !isRail && panelSize === 'expanded';
  const containerClasses = floating
    ? `${
        isRail ? 'w-[68px] h-[660px]' : isExpanded ? 'w-[760px] h-[720px]' : 'w-[420px] h-[660px]'
      } fixed bottom-4 right-4 z-40 max-w-[calc(100vw-24px)] max-h-[calc(100vh-110px)] rounded-[var(--vesper-radius)] border border-[var(--vesper-border-strong)] shadow-2xl transition-all duration-200 ease-out`
    : `${
        isRail ? 'w-[68px]' : isExpanded ? 'w-full md:w-[680px] xl:w-[820px]' : 'w-full sm:w-[416px]'
      } shrink-0 border-l border-[var(--vesper-border)] h-full transition-all duration-200 ease-out`;

  return (
    <aside
      aria-label="Unified mini Web Panels status window"
      className={`${containerClasses} min-w-0 flex flex-col bg-[var(--vesper-surface)] text-[var(--vesper-text)] overflow-hidden`}
    >
      {isRail ? (
        <div className="flex flex-col h-full py-1.5 px-1 bg-[var(--vesper-chrome)]">
<div className="flex flex-col items-center gap-0.5 pb-1.5 mb-1.5 border-b border-[var(--vesper-border)] w-full shrink-0">
  <button type="button" title="Restore Mini view" onClick={() => setPanelSize('mini')} className="w-full py-0.5 text-[10px] text-[var(--vesper-text)] border-b border-transparent hover:border-[var(--vesper-accent)] cursor-pointer transition-colors">Mini</button>
  <button type="button" title="Expand panel" onClick={() => setPanelSize('expanded')} className="w-full py-0.5 text-[10px] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] border-b border-transparent hover:border-[var(--vesper-accent)] cursor-pointer transition-colors">Expand</button>
  <button type="button" title="Close panels" onClick={onClose} className="w-full py-0.5 text-[10px] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] border-b border-transparent hover:border-[var(--vesper-text-muted)] cursor-pointer transition-colors">X</button>
  {liveAccount && (
  <button
    type="button"
    title={isMediaPlaying ? `Pause ${liveAccount.name}` : `Play ${liveAccount.name}`}
    onClick={() => {
      try {
        const el = webviewRef.current as any;
        if (!el || typeof el.executeJavaScript !== "function") return;
        const script = isMediaPlaying
          ? "document.querySelectorAll('video, audio').forEach(m => m.pause()); false;"
          : "(() => { const m = document.querySelector('video, audio'); if (m) { m.play().catch(() => {}); return true; } return false; })();"
        el.executeJavaScript(script).then((playing: boolean) => {
          setIsMediaPlaying(Boolean(playing));
        }).catch(() => {});
      } catch {}
    }}
    className="mt-1 w-full py-0.5 px-1 rounded border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:border-[var(--vesper-accent)] text-[10px] font-semibold text-[var(--vesper-text)] cursor-pointer"
  >
    {isMediaPlaying ? <span className="inline-flex items-center justify-center gap-0.5"><span className="w-[2px] h-2.5 bg-current rounded-[1px]" /><span className="w-[2px] h-2.5 bg-current rounded-[1px]" /></span> : <span className="inline-block w-0 h-0 border-y-[4px] border-y-transparent border-l-[7px] border-l-current ml-[1px]" aria-hidden="true" />}
  </button>
)}
</div>
<div className="flex flex-col items-center gap-1.5 flex-1 overflow-y-auto w-full">
            {accounts.map((acc) => {
              const active = liveAccount?.id === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  title={acc.name}
                  onClick={() => {
                    const overrideUrl = panelOverride?.url || '';
                    let sameHost = false;
                    if (overrideUrl) {
                      try {
                        const oh = new URL(overrideUrl).hostname.replace(/^www\./i, '');
                        const ah = new URL(acc.baseUrl || acc.profileUrl || '').hostname.replace(/^www\./i, '');
                        sameHost = Boolean(oh && ah && (oh === ah || oh.endsWith('.' + ah) || ah.endsWith('.' + oh)));
                      } catch {}
                    }
                    if (sameHost) {
                      setPanelSize('mini');
                      return;
                    }
                    onClearPanelOverride?.();
                    setLiveAccount(acc);
                    setPanelSize('mini');
                  }}
                  className={`relative w-10 h-10 rounded-lg flex items-center justify-center border cursor-pointer shrink-0 ${
                    active
                      ? 'border-[var(--vesper-accent)] bg-[var(--vesper-surface-hover)] text-[var(--vesper-text)]'
                      : 'border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)]'
                  }`}
                >
                  {(() => {
                    let host = '';
                    try {
                      host = new URL(acc.baseUrl || acc.profileUrl || '').hostname;
                    } catch {}
                    if (!host) return <PlatformGlyph id={acc.id} />;
                    return (
                      <img
                        src={`https://www.google.com/s2/favicons?domain=${host}&sz=64`}
                        alt={acc.name}
                        className="w-5 h-5 rounded-sm object-contain"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          const next = e.currentTarget.nextElementSibling as HTMLElement | null;
                          if (next) next.style.display = 'inline-flex';
                        }}
                      />
                    );
                  })()}
                  <span style={{ display: 'none' }} className="items-center justify-center">
                    <PlatformGlyph id={acc.id} />
                  </span>
{active && isMediaPlaying && (
  <span aria-label="Playing audio" title="Playing audio" className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--vesper-accent)] ring-2 ring-[var(--vesper-chrome)]" />
)}
                </button>
              );
            })}
          </div>
</div>
      ) : (
        <>
{/* Header */}
      <div className="px-3 py-2 border-b border-[var(--vesper-border)] flex items-center justify-between gap-2 bg-[var(--vesper-chrome)] shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {liveAccount ? (
            <span className="text-xs font-semibold truncate text-[var(--vesper-text)]">{liveAccount.name}</span>
          ) : panelOverride ? (
            <span className="text-xs font-semibold truncate text-[var(--vesper-text)]">{panelOverride.title || 'Web Panel'}</span>
          ) : (
            <span className="text-xs font-semibold text-[var(--vesper-text-muted)]">Socials</span>
          )}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {(liveAccount || panelOverride) && (
            <button
              type="button"
              onClick={() => {
                if (liveAccount) {
                  onOpenInTab(liveAccount.profileUrl, liveAccount.name);
                } else if (panelOverride) {
                  const target = panelOverride;
                  onClearPanelOverride?.();
                  onOpenInTab(target.url, target.title);
                }
              }}
              title={panelOverride ? 'Return to tab' : `Open ${liveAccount?.name} in new tab`}
              aria-label={panelOverride ? 'Return to tab' : 'Open in new tab'}
              className="p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              title="More options"
              aria-label="More options"
              className="p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] transition-colors cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-1 z-50 w-44 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] shadow-xl py-1">
                  {(liveAccount || panelOverride) && (
                    <button type="button" onClick={() => { setLiveAccount(null); onClearPanelOverride?.(); setMenuOpen(false); }} className="w-full text-left px-3 py-1.5 text-xs text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer">Back to Socials</button>
                  )}
                  <button type="button" onClick={() => { setFloating((p) => !p); setMenuOpen(false); }} className="w-full text-left px-3 py-1.5 text-xs text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer">{floating ? 'Dock panel' : 'Detach window'}</button>
                  <div className="my-1 border-t border-[var(--vesper-border)]" />
                  <div className="px-3 py-1 text-[10px] uppercase tracking-wide text-[var(--vesper-text-subtle)]">Size</div>
                  {(['rail', 'mini', 'expanded'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => { setPanelSize(sz); setMenuOpen(false); }}
                      className={`w-full text-left px-3 py-1.5 text-xs cursor-pointer ${panelSize === sz ? 'text-[var(--vesper-accent)] font-semibold' : 'text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)]'}`}
                    >
                      {sz === 'rail' ? 'Rail' : sz === 'mini' ? 'Mini' : 'Expand'}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Web Panels"
            className="p-1.5 rounded-[var(--vesper-radius-sm)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)] hover:text-[var(--vesper-text)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Switcher when not inside a live mini view */}
      {!(liveAccount || panelOverride) && (
        <div className="px-3 py-2 border-b border-[var(--vesper-border)] bg-[var(--vesper-canvas)] shrink-0">
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-chrome)] border border-[var(--vesper-border)]">
            <button
              type="button"
              onClick={() => setDrawerTab('platforms')}
              className={`py-1.5 text-[11px] font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] cursor-pointer ${
                drawerTab === 'platforms'
                  ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-sm'
                  : 'text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)]'
              }`}
            >
              Platforms
            </button>
            
          </div>
        </div>
      )}

      {/* LIVE EMBEDDED SOCIAL MINI-BROWSER (Peak Desktop) */}
      {(liveAccount || panelOverride) && isElectron ? (
        <div className={`${(liveAccount || panelOverride) ? "shrink-0" : "flex-1 min-h-0"} flex flex-col bg-[var(--vesper-surface)]`}>
          {copiedNotice && (
            <div className="px-3 py-1.5 bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)] text-[11px] font-medium border-b border-[var(--vesper-border)] shrink-0">
              {copiedNotice}
            </div>
          )}
          {/* Live webview hoisted below to preserve playback in Rail */}
        </div>
      ) : (
        <div className={(liveAccount || panelOverride) ? "hidden" : "flex-1 overflow-y-auto vesper-scroll"}>
          {drawerTab === 'platforms' ? (
            <div className="p-4 space-y-3">
              <p className="text-[11px] text-[var(--vesper-text-muted)] leading-relaxed">
                {isElectron
                  ? 'Click Mini view to sign in and post directly on Facebook, X, Instagram, or YouTube without leaving your current tab — or Open tab to launch full size.'
                  : 'Peak never asks for your social passwords. Open any platform in a new tab to sign in and post directly.'}
              </p>

              <div className="space-y-1.5">
                {accounts.map((acc) => {
                  const isEditing = editingId === acc.id;
                  return (
                    <div
                      key={acc.id}
                      className="rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] px-3 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-7 h-7 rounded-[var(--vesper-radius-sm)] flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: acc.accentColor }}
                          >
                            <PlatformGlyph id={acc.id} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-medium leading-tight truncate">
                              {acc.name}
                              {acc.handle && (
                                <span className="text-[var(--vesper-text-muted)] font-normal ml-1.5">
                                  {acc.handle}
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-[var(--vesper-text-subtle)] mt-0.5 tabular-nums truncate">
                              {acc.connected ? `Active session · ${formatRelativeTime(acc.lastCheckedAt)}` : 'Quick launcher'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isElectron && (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateAccount(acc.id, { lastCheckedAt: Date.now() });
                                setLiveAccount(acc);
                              }}
                              className="px-2 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] whitespace-nowrap cursor-pointer"
                            >
                              Mini view
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateAccount(acc.id, { lastCheckedAt: Date.now() });
                              onOpenInTab(acc.connected ? acc.profileUrl : acc.baseUrl, acc.name);
                            }}
                            title={`Open ${acc.name} in new tab`}
                            className="px-2 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <Link2 className="w-3 h-3" />
                            Tab
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        {acc.connected && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateAccount(acc.id, {
                                  muteNotifications: !acc.muteNotifications,
                                })
                              }
                              title={acc.muteNotifications ? 'Unmute reminders' : 'Mute reminders'}
                              className="text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer"
                            >
                              {acc.muteNotifications ? (
                                <BellOff className="w-3 h-3" />
                              ) : (
                                <Bell className="w-3 h-3" />
                              )}
                            </button>
                                                          <button
                                type="button"
                                onClick={() => toggleMute(acc.id)}
                                className="text-[11px] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer mr-2"
                              >
                                {mutedIds.includes(acc.id) ? "Muted" : "Mute"}
                              </button>
<button
                              type="button"
                              onClick={() => onUpdateAccount(acc.id, { connected: false })}
                              className="text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>

                      {isEditing && (
                        <div className="mt-2.5 pt-2.5 border-t border-[var(--vesper-border)] flex items-center gap-2">
                          <input
                            type="text"
                            value={handleDraft}
                            onChange={(e) => setHandleDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveConnection(acc);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            placeholder="@username (optional)"
                            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => saveConnection(acc)}
                            className="px-2.5 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-2 py-1.5 text-xs text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-4">
              <p className="text-[11px] text-[var(--vesper-text-muted)] leading-relaxed mb-3">
                Drafts stay private on your device and <strong>do not auto-post</strong>. Click <strong>Copy &amp; Open</strong> to paste straight into Facebook, X, or LinkedIn.
              </p>

              {/* Filter strip */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-2 mb-3">
                <button
                  type="button"
                  onClick={() => setSelectedPlatform('all')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedPlatform === 'all'
                      ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)]'
                      : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)]'
                  }`}
                >
                  All
                </button>
                {accounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setSelectedPlatform(acc.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedPlatform === acc.id
                        ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)]'
                        : 'text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)]'
                    }`}
                  >
                    {acc.name}
                  </button>
                ))}
              </div>

              {/* Composer */}
                                          <div className="mb-4 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)]/80 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold text-[var(--vesper-text)]">Bookmarklet Library ({scriptPresets.length})</span>
                  <div className="flex items-center gap-1.5">
                    <label className="text-[10px] px-2 py-0.5 rounded border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer">
                      Import HTML
                      <input type="file" accept=".html,.htm" onChange={handleImportBookmarkHtml} className="hidden" />
                    </label>
                    {activeTabUrl && !activeTabUrl.startsWith("peak://") && (
                      <button
                        type="button"
                        onClick={() => {
                          const line = `${activeTabTitle || "Page"} â€” ${activeTabUrl}`;
                          void navigator.clipboard?.writeText?.(line);
                          setScriptStatus("Copied active tab link to clipboard.");
                        }}
                        className="text-[10px] px-2 py-0.5 rounded border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                      >
                        + Copy tab URL
                      </button>
                    )}
                  </div>
                </div>
                {scriptPresets.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-0.5">
                    {scriptPresets.map((pr) => (
                      <div key={pr.id} className="inline-flex items-center rounded border border-[var(--vesper-border)] bg-[var(--vesper-surface)] overflow-hidden">
                        <button
                          type="button"
                          title={`Run ${pr.name}`}
                          onClick={() => {
                            const ok = onRunBookmarklet ? onRunBookmarklet(pr.code) : false;
                            setScriptStatus(ok ? `Ran "${pr.name}".` : "Open a web tab first.");
                          }}
                          className="px-2 py-0.5 text-[10px] font-medium text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                        >
                          {pr.name}
                        </button>
                        <button
                          type="button"
                          title="Load into editor"
                          onClick={() => { setEditingPresetId(pr.id); setPresetName(pr.name); setScriptDraft(pr.code); }}
                          className="px-1.5 py-0.5 text-[9px] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] border-l border-[var(--vesper-border)] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          title="Delete preset"
                          onClick={() => persistPresets(scriptPresets.filter((x) => x.id !== pr.id))}
                          className="px-1.5 py-0.5 text-[9px] text-[var(--vesper-text-muted)] hover:text-red-400 border-l border-[var(--vesper-border)] cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset name (e.g. Log TM Alert, 2. Log EDD Review)"
                  className="w-full px-2.5 py-1 text-[11px] rounded border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)]"
                />
                <textarea
                  rows={3}
                  value={scriptDraft}
                  onChange={(e) => {
                    setScriptDraft(e.target.value);
                    try { localStorage.setItem("peak_edd_bookmarklet_v1", e.target.value); } catch {}
                  }}
                  placeholder="Paste javascript:... or Retool script here"
                  className="w-full px-2.5 py-1.5 text-[11px] font-mono rounded border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)]"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[var(--vesper-text-muted)] truncate">{scriptStatus || "Saved presets run in active webview"}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleSavePreset}
                      className="px-2 py-1 text-[11px] font-medium rounded border border-[var(--vesper-border)] hover:bg-[var(--vesper-surface-hover)] cursor-pointer"
                    >
                      {editingPresetId ? "Update" : "Save preset"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const ok = onRunBookmarklet ? onRunBookmarklet(scriptDraft) : false;
                        setScriptStatus(ok ? "Injected into active tab." : "Open a web tab first.");
                      }}
                      className="px-2.5 py-1 text-[11px] font-medium rounded bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] cursor-pointer"
                    >
                      Run script
                    </button>
                  </div>
                </div>
              </div>
<form onSubmit={handleSubmitNote} className="mb-4 space-y-2">
                <textarea
                  rows={3}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write a draft status or reminder..."
                  className="w-full px-3 py-2 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)] placeholder:text-[var(--vesper-text-subtle)] focus:border-[var(--vesper-accent)] focus:outline-none resize-none"
                />
                  <div className="mt-2.5 rounded-xl border border-white/10 bg-white/[0.03] backdrop-blur-md p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-lg border border-white/10 bg-black/25 p-0.5">
                        {[
                          { id: 'raw', label: 'Quote', prefix: '' },
                          { id: 'take', label: 'Hot take', prefix: 'Hot take \u2014 ' },
                          { id: 'ship', label: 'Shipped', prefix: 'Shipped: ' },
                          { id: 'thread', label: '1/ Thread', prefix: '1/ ' },
                        ].map((hook) => {
                          const active = activeHook === hook.id;
                          return (
                            <button
                              key={hook.id}
                              type="button"
                              onClick={() => {
                                setActiveHook(hook.id as typeof activeHook);
                                const stripped = noteContent.replace(/^(Hot take (?:\u2014|\?|-)? |Shipped: |1\/ )/i, '');
                                setNoteContent(hook.prefix + stripped);
                              }}
                              className={`px-2 py-1 text-[10px] rounded-md transition-colors ${active ? 'bg-white/15 text-white font-medium' : 'text-[var(--vesper-text-muted)] hover:text-white'}`}
                            >
                              {hook.label}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleSnipeClipboard}
                          className="px-2.5 py-1 text-[11px] rounded-lg border border-white/15 bg-white/[0.06] text-white hover:border-[var(--vesper-accent)] transition-colors"
                        >
                          Snipe
                        </button>
                        {noteContent.trim() && (
                          <button
                            type="button"
                            onClick={() => { setNoteContent(''); setSourceUrl(null); setStagedPlatform(null); }}
                            aria-label="Clear draft"
                            className="px-1.5 py-1 text-[11px] rounded-lg text-[var(--vesper-text-muted)] hover:text-white hover:bg-white/10"
                          >
                            &times;
                          </button>
                        )}
                      </div>
                    </div>

                    {sourceUrl && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/20 px-2.5 py-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setIncludeSource((v) => !v)}
                          className="truncate text-[var(--vesper-text-muted)] hover:text-white"
                          title={sourceUrl}
                        >
                          {includeSource ? 'Source attached: ' : 'Source muted: '}
                          <span className="text-white/90">{sourceUrl.replace(/^https?:\/\//, '')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSourceUrl(null)}
                          className="text-[var(--vesper-text-muted)] hover:text-white"
                        >
                          ?
                        </button>
                      </div>
                    )}

                    {noteContent.trim() && (() => {
                      const limits: Partial<Record<SocialPlatformId, number>> = {
                        x: 280,
                        threads: 500,
                        linkedin: 3000,
                        facebook: 63206,
                      };
                      const suffix = sourceUrl && includeSource ? `\n\n${sourceUrl}` : '';
                      const fullDraft = noteContent.trim() + suffix;
                      const currentPlatform = stagedPlatform ?? notePlatform;
                      const currentLimit = limits[currentPlatform] ?? 2000;
                      const overCurrent = fullDraft.length > currentLimit;
                      const chunks: string[] = [];
                      if (overCurrent && currentLimit <= 500) {
                        const step = currentLimit - 8;
                        for (let i = 0; i < fullDraft.length; i += step) {
                          chunks.push(fullDraft.slice(i, i + step).trim());
                        }
                      }
                      return (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-1.5">
                            {accounts.slice(0, 4).map((acc) => {
                              const limit = limits[acc.id] ?? 2000;
                              const over = fullDraft.length > limit;
                              const pct = Math.min(100, Math.round((fullDraft.length / limit) * 100));
                              const isSelected = currentPlatform === acc.id;
                              return (
                                <button
                                  key={acc.id}
                                  type="button"
                                  onClick={async () => {
                                    setStagedPlatform(acc.id);
                                    const adapted = formatForPlatform(fullDraft, acc.id);
                                    try {
                                      await navigator.clipboard.writeText(adapted);
                                      setCopiedNotice(`Copied ${acc.name} ? ${adapted.length}/${limit}`);
                                      window.setTimeout(() => setCopiedNotice(null), 3500);
                                    } catch {}
                                  }}
                                  className={`text-left rounded-lg border px-2.5 py-1.5 transition-colors tabular-nums ${isSelected ? 'border-[var(--vesper-accent)] bg-white/[0.07]' : 'border-white/10 bg-black/20 hover:border-white/25'}`}
                                >
                                  <div className="flex items-center justify-between text-[10px]">
                                    <span className="font-medium text-white truncate">{acc.name}</span>
                                    <span className={over ? 'text-amber-300' : 'text-[var(--vesper-text-muted)]'}>
                                      {fullDraft.length}/{limit}
                                    </span>
                                  </div>
                                  <div className="mt-1.5 h-1 w-full rounded-full bg-white/10 overflow-hidden">
                                    <div
                                      className={over ? 'h-full bg-amber-300' : 'h-full bg-[var(--vesper-accent)]'}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {overCurrent && (
                            <div className="rounded-lg border border-amber-300/25 bg-amber-400/[0.06] p-2 text-[10px] space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-amber-200 tabular-nums">
                                  Over by {fullDraft.length - currentLimit} chars on {currentPlatform}
                                </span>
                                {chunks.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => setShowThreadPreview((v) => !v)}
                                    className="px-1.5 py-0.5 rounded bg-amber-300/15 text-amber-100 hover:bg-amber-300/25"
                                  >
                                    {showThreadPreview ? 'Hide split' : `Split (${chunks.length})`}
                                  </button>
                                )}
                              </div>
                              {showThreadPreview && chunks.length > 1 && (
                                <div className="space-y-1 max-h-28 overflow-y-auto">
                                  {chunks.map((part, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={async () => {
                                        const numbered = `${idx + 1}/${chunks.length} ${part}`;
                                        try {
                                          await navigator.clipboard.writeText(numbered);
                                          setCopiedNotice(`Copied part ${idx + 1}/${chunks.length}`);
                                          window.setTimeout(() => setCopiedNotice(null), 3000);
                                        } catch {}
                                      }}
                                      className="w-full text-left rounded border border-white/10 bg-black/30 px-2 py-1 text-white/90 hover:border-amber-300/40"
                                    >
                                      <span className="text-amber-200 mr-1">{idx + 1}/{chunks.length}</span>
                                      <span className="line-clamp-2">{part}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <select
                      aria-label="Select platform"
                      value={notePlatform}
                      onChange={(e) => setNotePlatform(e.target.value as SocialPlatformId)}
                      className="px-2 py-1 text-[11px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] cursor-pointer"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Select note type"
                      value={noteKind}
                      onChange={(e) => setNoteKind(e.target.value as SocialStatusNote['kind'])}
                      className="px-2 py-1 text-[11px] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text)] cursor-pointer"
                    >
                      <option value="status">Draft</option>
                      <option value="reminder">Check-in</option>
                      <option value="saved-link">Saved</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopyAndOpen}
                      className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      Copy &amp; Open
                    </button>
                    <button
                      type="submit"
                      className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Save
                    </button>
                  </div>
                </div>

                {copiedNotice && (
                  <p className="text-[11px] text-[var(--vesper-success)]">{copiedNotice}</p>
                )}
              </form>

                          </div>
          )}
        </div>
      )}
        </>
      )}
{(liveAccount || panelOverride) && (
  <div className={isRail ? 'fixed -left-[9999px] top-0 w-[380px] h-[640px] opacity-0 pointer-events-none transition-opacity duration-200 ease-out' : 'flex-1 flex flex-col min-h-0 transition-opacity duration-200 ease-out'}>
    {React.createElement('webview', {
            key: liveAccount ? `social-${partition}-${liveAccount.id}` : `panel-${partition}-${panelOverride?.url}`,
            ref: (el: any) => {
              webviewRef.current = el;
              if (el && !el.__peakMediaBound) {
                el.__peakMediaBound = true;
                el.addEventListener('media-started-playing', () => setIsMediaPlaying(true));
                el.addEventListener('media-paused', () => setIsMediaPlaying(false));
              }
            },
            src: liveAccount
              ? (miniMode === 'mobile' ? MOBILE_SOCIAL_URLS[liveAccount.id] ?? liveAccount.baseUrl : liveAccount.baseUrl)
              : panelOverride?.url,
            useragent: undefined,
            partition,
            allowpopups: 'true',
            style: { width: '100%', height: '100%', flex: '1 1 auto' },
          })}
  </div>
)}
</aside>
  );
}
