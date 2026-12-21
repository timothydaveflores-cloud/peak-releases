import React, { useRef, useState } from 'react';
import { Sun, Moon, Monitor, Check, Upload, Trash2, Image as ImageIcon } from 'lucide-react';
import type {
  CornerStyle,
  DensityMode,
  ProfileId,
  TabLayout,
  ThemeMode,
  ThemePreferences,
} from '../../types/browser';
import { SIGNATURE_THEMES, THEME_PALETTES, WALLPAPERS } from '../../data/defaults';

interface ThemesPageProps {
  profileId: ProfileId;
  theme: ThemePreferences;
  resolvedDark: boolean;
  onUpdateTheme: (patch: Partial<ThemePreferences>) => void;
}

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image.'));
      img.onload = () => {
        const maxW = 1920;
        const maxH = 1080;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ThemesPage({
  profileId,
  theme,
  resolvedDark,
  onUpdateTheme,
}: ThemesPageProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const dimLevel = Math.max(0, Math.min(80, theme.wallpaperDim ?? 25));

  const handleUploadWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      setUploadNote('Please choose a JPG, PNG, or WebP image.');
      e.target.value = '';
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      onUpdateTheme({ wallpaper: 'custom', customWallpaper: dataUrl });
      setUploadNote('Custom background applied and optimized for fast local loading.');
    } catch (err) {
      setUploadNote(err instanceof Error ? err.message : 'Failed to load image.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto vesper-scroll bg-[var(--vesper-canvas)]">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        <div className="border-b border-[var(--vesper-border)] pb-5">
          <h1 className="font-display font-semibold text-2xl tracking-tight">
            Themes & Layout
          </h1>
          <p className="text-sm text-[var(--vesper-text-muted)] mt-1">
            Customize appearance separately for your {profileId === 'work' ? 'Work' : 'Standard'} profile. Changes apply instantly with zero reload.
          </p>
        </div>

        {/* Appearance Mode */}
        <section className="space-y-3">
          <h2 className="font-display font-semibold text-sm">Color Mode</h2>
          <div className="grid grid-cols-3 gap-3">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor },
              ] as { id: ThemeMode; label: string; icon: typeof Sun }[]
            ).map(({ id, label, icon: Icon }) => {
              const active = theme.mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateTheme({ mode: id })}
                  className={`p-4 rounded-[var(--vesper-radius)] border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)] text-[var(--vesper-text)]'
                      : 'border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-text-muted)] hover:bg-[var(--vesper-surface-hover)]'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-medium">
                    <Icon className="w-4 h-4" />
                    {label}
                  </span>
                  {active && <Check className="w-4 h-4 text-[var(--vesper-accent)]" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Signature Full Themes */}
        <section className="space-y-3">
          <div>
            <h2 className="font-display font-semibold text-sm">Signature Full Themes</h2>
            <p className="text-xs text-[var(--vesper-text-muted)] mt-0.5">
              Transforms the entire browser — toolbar, tabs, surfaces, borders, and highlights.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SIGNATURE_THEMES.map((sig) => {
              const active = theme.palette === sig.id;
              return (
                <button
                  key={sig.id}
                  type="button"
                  onClick={() => onUpdateTheme({ palette: sig.id, mode: sig.defaultMode })}
                  className={`p-4 rounded-[var(--vesper-radius)] border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)]'
                      : 'border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center -space-x-1.5 shrink-0">
                        {sig.swatches.map((hex, i) => (
                          <span
                            key={`${sig.id}-${i}`}
                            className="w-4 h-4 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                      <span className="text-xs font-semibold text-[var(--vesper-text)] truncate">
                        {sig.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--vesper-text-muted)]">
                      {sig.description}
                    </p>
                  </div>
                  {active && <Check className="w-4 h-4 text-[var(--vesper-accent)] shrink-0" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Accent Palette */}
        <section className="space-y-3">
          <h2 className="font-display font-semibold text-sm">Classic Accent Palettes</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {THEME_PALETTES.map((pal) => {
              const active = theme.palette === pal.id;
              return (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => onUpdateTheme({ palette: pal.id })}
                  className={`p-3.5 rounded-[var(--vesper-radius)] border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)]'
                      : 'border-[var(--vesper-border)] bg-[var(--vesper-surface)] hover:bg-[var(--vesper-surface-hover)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-xs font-medium">
                    <span
                      className="w-5 h-5 rounded-full border border-black/10 shrink-0"
                      style={{
                        backgroundColor: resolvedDark ? pal.swatchDark : pal.swatchLight,
                      }}
                    />
                    {pal.label}
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-[var(--vesper-accent)]" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Peak Pages Wallpaper */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-semibold text-sm">Peak Pages Wallpaper</h2>
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUploadWallpaper}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] hover:bg-[var(--vesper-accent-hover)] flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Background
              </button>
              {theme.customWallpaper && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateTheme({
                      customWallpaper: undefined,
                      wallpaper: theme.wallpaper === 'custom' ? 'alpine' : theme.wallpaper,
                    });
                    setUploadNote('Custom background removed.');
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] text-[var(--vesper-danger)] hover:bg-[var(--vesper-surface-hover)] flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>

          <p className="text-[11px] text-[var(--vesper-text-muted)] rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] px-3.5 py-2.5 leading-relaxed">
            <strong className="text-[var(--vesper-text)]">Applies across New Tab and all Peak pages</strong> (Bookmarks, Shield, Vault, Themes, Tabs &amp; Sleep, Guide, and About) — never behind external websites. Dark wallpapers like Obsidian Night automatically keep text crisp and readable in both Light and Dark mode.{' '}
            <strong className="text-[var(--vesper-text)]">Recommended size:</strong>{' '}
            1920 × 1080 px (16:9 JPG, PNG, or WebP; min 1280 × 720 px). Large photos are auto-resized locally.
          </p>

          {uploadNote && (
            <p className="text-xs text-[var(--vesper-accent)]">{uploadNote}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {theme.customWallpaper && (
              <button
                type="button"
                onClick={() => onUpdateTheme({ wallpaper: 'custom' })}
                className={`rounded-[var(--vesper-radius)] border overflow-hidden text-left transition-colors cursor-pointer ${
                  theme.wallpaper === 'custom'
                    ? 'border-[var(--vesper-accent)]'
                    : 'border-[var(--vesper-border)] hover:border-[var(--vesper-border-strong)]'
                }`}
              >
                <div className="h-28 bg-[var(--vesper-chrome)] relative overflow-hidden">
                  <img
                    src={theme.customWallpaper}
                    alt="Custom uploaded wallpaper"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3 bg-[var(--vesper-surface)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ImageIcon className="w-3.5 h-3.5 text-[var(--vesper-accent)] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--vesper-text)] truncate">Custom Image</p>
                      <p className="text-[11px] text-[var(--vesper-text-muted)]">Saved locally on this device</p>
                    </div>
                  </div>
                  {theme.wallpaper === 'custom' && (
                    <Check className="w-4 h-4 text-[var(--vesper-accent)] shrink-0" />
                  )}
                </div>
              </button>
            )}

            {WALLPAPERS.map((wp) => {
              const active = theme.wallpaper === wp.id;
              return (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => onUpdateTheme({ wallpaper: wp.id })}
                  className={`rounded-[var(--vesper-radius)] border overflow-hidden text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--vesper-accent)]'
                      : 'border-[var(--vesper-border)] hover:border-[var(--vesper-border-strong)]'
                  }`}
                >
                  <div className="h-28 bg-[var(--vesper-chrome)] relative overflow-hidden">
                    {wp.src ? (
                      <img
                        src={wp.src}
                        alt={wp.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[var(--vesper-text-subtle)]">
                        Plain neutral canvas
                      </div>
                    )}
                  </div>
                  <div className="p-3 bg-[var(--vesper-surface)] flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[var(--vesper-text)]">{wp.label}</p>
                      <p className="text-[11px] text-[var(--vesper-text-muted)]">{wp.description}</p>
                    </div>
                    {active && <Check className="w-4 h-4 text-[var(--vesper-accent)] shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>

          {theme.wallpaper !== 'none' && (
            <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold">Background Softness (Overlay)</p>
                <p className="text-xs text-[var(--vesper-text-muted)]">
                  Lower shows a vivid photo; higher makes text easier to read.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <input
                  type="range"
                  min={0}
                  max={70}
                  step={5}
                  value={dimLevel}
                  onChange={(e) => onUpdateTheme({ wallpaperDim: Number(e.target.value) })}
                  aria-label="Background overlay softness"
                  className="w-36 accent-[var(--vesper-accent)] cursor-pointer"
                />
                <span className="text-xs font-mono tabular-nums w-9 text-right text-[var(--vesper-text-muted)]">
                  {dimLevel}%
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Chrome & Speed Options */}
        <section className="space-y-3">
          <h2 className="font-display font-semibold text-sm">Chrome & Performance</h2>
          <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)] divide-y divide-[var(--vesper-border)]">
            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold">Tab Orientation</p>
                <p className="text-xs text-[var(--vesper-text-muted)]">
                  Switch between a classic top tab strip or a focused vertical sidebar.
                </p>
              </div>
              <div className="flex items-center p-0.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] shrink-0">
                {(['horizontal', 'vertical'] as TabLayout[]).map((layout) => (
                  <button
                    key={layout}
                    type="button"
                    onClick={() => onUpdateTheme({ tabLayout: layout })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] capitalize cursor-pointer ${
                      theme.tabLayout === layout
                        ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-sm'
                        : 'text-[var(--vesper-text-muted)]'
                    }`}
                  >
                    {layout}
                  </button>
                ))}
              </div>
            </div>

            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold">Toolbar Density</p>
                <p className="text-xs text-[var(--vesper-text-muted)]">
                  Compact maximizes vertical webpage viewport space.
                </p>
              </div>
              <div className="flex items-center p-0.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] shrink-0">
                {(['comfortable', 'compact'] as DensityMode[]).map((density) => (
                  <button
                    key={density}
                    type="button"
                    onClick={() => onUpdateTheme({ density })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] capitalize cursor-pointer ${
                      theme.density === density
                        ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-sm'
                        : 'text-[var(--vesper-text-muted)]'
                    }`}
                  >
                    {density}
                  </button>
                ))}
              </div>
            </div>

            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold">Interface Corners</p>
                <p className="text-xs text-[var(--vesper-text-muted)]">
                  Soft rounded edges or crisp architectural corners.
                </p>
              </div>
              <div className="flex items-center p-0.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-canvas)] border border-[var(--vesper-border)] shrink-0">
                {(['rounded', 'sharp'] as CornerStyle[]).map((corners) => (
                  <button
                    key={corners}
                    type="button"
                    onClick={() => onUpdateTheme({ corners })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] capitalize cursor-pointer ${
                      theme.corners === corners
                        ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] shadow-sm'
                        : 'text-[var(--vesper-text-muted)]'
                    }`}
                  >
                    {corners}
                  </button>
                ))}
              </div>
            </div>

            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold">Show Bookmarks Bar</p>
                <p className="text-xs text-[var(--vesper-text-muted)]">
                  Keep pinned sites one click away beneath the address bar.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateTheme({ showBookmarksBar: !theme.showBookmarksBar })
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 cursor-pointer ${
                  theme.showBookmarksBar
                    ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                    : 'border border-[var(--vesper-border)] text-[var(--vesper-text-muted)]'
                }`}
              >
                {theme.showBookmarksBar ? 'Visible' : 'Hidden'}
              </button>
            </div>

            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold">Sidebar Wallpaper Blur</p>
                <p className="text-xs text-[var(--vesper-text-muted)]">Show frosted wallpaper behind the vertical sidebar tabs.</p>
              </div>
              <button type="button" onClick={() => onUpdateTheme({ sidebarWallpaper: !(theme.sidebarWallpaper ?? true) })} className="px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] cursor-pointer">
                {(theme.sidebarWallpaper ?? true) ? 'On' : 'Off'}
              </button>
            </div>
              <div>
                <p className="text-xs font-semibold">Simple Mode (Minimal Toolbar)</p>
                <p className="text-xs text-[var(--vesper-text-muted)]">
                  Hide Tabs &amp; Sleep, Split, and Socials buttons into the Menu (•••) for a calmer view.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateTheme({ simpleMode: !theme.simpleMode })
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-[var(--vesper-radius-sm)] whitespace-nowrap shrink-0 cursor-pointer ${
                  theme.simpleMode
                    ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                    : 'border border-[var(--vesper-border)] text-[var(--vesper-text-muted)]'
                }`}
              >
                {theme.simpleMode ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
