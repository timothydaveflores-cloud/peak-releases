import React, { useEffect, useState } from 'react';
import type { ThemePreferences } from '../types/browser';
import { WALLPAPERS } from '../data/defaults';

export interface WallpaperState {
  wallpaperSrc: string | null;
  wallpaperDim: number;
  hasPhoto: boolean;
  isDarkPhoto: boolean;
  onImgError: () => void;
}

export function useWallpaperState(
  theme: ThemePreferences,
  isPrivate: boolean
): WallpaperState {
  const [imgError, setImgError] = useState(false);
  const [customIsDark, setCustomIsDark] = useState(false);

  const activeWallpaper = isPrivate
    ? WALLPAPERS.find((w) => w.id === 'obsidian')
    : WALLPAPERS.find((w) => w.id === theme.wallpaper);

  const wallpaperSrc =
    !isPrivate && theme.wallpaper === 'custom' && theme.customWallpaper
      ? theme.customWallpaper
      : activeWallpaper?.src ?? null;

  const wallpaperDim = Math.max(0, Math.min(80, theme.wallpaperDim ?? 25));
  const hasPhoto = Boolean(wallpaperSrc && !imgError);

  useEffect(() => {
    setImgError(false);
  }, [wallpaperSrc]);

  // Auto-detect dark vs bright custom uploaded wallpapers so text stays crisp in Light Mode
  useEffect(() => {
    if (!hasPhoto || isPrivate || theme.wallpaper !== 'custom' || !theme.customWallpaper) {
      setCustomIsDark(false);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 24, 24);
        const { data } = ctx.getImageData(0, 0, 24, 24);
        let sum = 0;
        const pixels = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        }
        setCustomIsDark(sum / pixels < 138);
      } catch {
        setCustomIsDark(false);
      }
    };
    img.src = theme.customWallpaper;
  }, [hasPhoto, isPrivate, theme.wallpaper, theme.customWallpaper]);

  const isDarkPhoto =
    hasPhoto &&
    (isPrivate ||
      activeWallpaper?.tone === 'dark' ||
      (theme.wallpaper === 'custom' && customIsDark));

  return {
    wallpaperSrc,
    wallpaperDim,
    hasPhoto,
    isDarkPhoto,
    onImgError: () => setImgError(true),
  };
}

interface PeakPageBackdropProps {
  wallpaper: WallpaperState;
  variant: 'newtab' | 'sheet';
  children: React.ReactNode;
}

export function PeakPageBackdrop({
  wallpaper,
  variant,
  children,
}: PeakPageBackdropProps) {
  const { wallpaperSrc, wallpaperDim, hasPhoto, isDarkPhoto, onImgError } = wallpaper;

  return (
    <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden bg-[var(--vesper-canvas)]">
      {hasPhoto && wallpaperSrc && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={wallpaperSrc}
            alt=""
            referrerPolicy="no-referrer"
            onError={onImgError}
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 transition-opacity duration-200"
            style={{
              backgroundColor: isDarkPhoto ? '#090d16' : 'var(--vesper-canvas)',
              opacity: isDarkPhoto ? Math.max(0.28, wallpaperDim / 100) : wallpaperDim / 100,
            }}
          />
        </div>
      )}
      <div
        className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden"
        data-peak-sheet={hasPhoto && variant === 'sheet' ? 'true' : 'false'}
        data-peak-newtab-photo={hasPhoto && variant === 'newtab' ? 'true' : 'false'}
      >
        {children}
      </div>
    </div>
  );
}
