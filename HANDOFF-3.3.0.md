# Peak Browser 3.3.0 Handoff

- **Version:** 3.3.0 (bumped from 3.2.0)
- **Release Target:** New `3.3.0` release on `https://github.com/timothydaveflores-cloud/peak-releases/releases` (keep `3.2.0` unchanged)
- **Workspace:** `C:\projects\peak-browser` (Windows PowerShell 5.1, Electron + React/Vite)

## Changes in 3.3.0
- Fixed Electron Shield `onBeforeRequest` `types` list in `electron/main.cjs` (removed invalid `'other'` that prevented Shield from attaching and broke permissions/downloads on partitions).
- Wired webview right-click `PageContextMenu` (`electron/preload.cjs` + `src/App.tsx`) and `peak://downloads` (`Ctrl+J`, toolbar button, and `peak:open-internal-page` bridge).
- Added `F5`, `Ctrl+R`, `Alt+Left`/`Alt+Right`, and `F12` hotkey handling across guest/main `before-input-event` and renderer `keydown`.
- Added **Sidebar Wallpaper Blur** support and removed duplicate `sidebarWallpaper` entries in `src/data/defaults.ts`.
- Fixed `src/App.tsx` `handleOpenInternalPage` temporal dead zone (`useEffect` moved after `useCallback`) and added `onOpenInternalPage` to `PeakDesktopBridge`.
- Updated `tsconfig.json` `exclude` to include `_backup` after archiving legacy `PowerLabPage.tsx` and `VpnPage.tsx`.
- Cleaned old `release/`, `dist/`, `dev-dist/`, `.bak` patch files, and `_backup/` before rebuilding.

## Verification
- `npx tsc -p tsconfig.json --noEmit`: 0 errors
- `node --check electron\main.cjs` & `node --check electron\preload.cjs`: passed
- `npm run build`: passed
- Manual Electron smoke test: right-click context menu, `Ctrl+J` / `peak://downloads`, and hotkeys verified.
