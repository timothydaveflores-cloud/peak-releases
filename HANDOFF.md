# HANDOFF: Peak Browser (FloresOps) - version 3.5.5

## Rules for the next LLM
- User is a "vibe coder": numbered step-by-step instructions, exact PowerShell commands, exact file paths. No fluff, save tokens.
- NEVER ask the user to hold two things on the clipboard at once. When delivering patcher scripts, use the Notepad workflow: `notepad "C:\projects\peak-browser\apply-v35x.mjs"` → Copy → `Ctrl+V` → `Ctrl+S` → close Notepad → `node .\apply-v35x.mjs`.
- NEVER guess file contents — always inspect the current file version before editing (`C:\projects\peak-browser` is edited across sessions).
- Use BOM-free UTF-8 when writing config files (`.gitignore`, etc.) from PowerShell 5.1.
- Preserve existing line endings (CRLF on Windows) in all patched files.
- Always remind user to back up `C:\projects\peak-browser` WITHOUT `node_modules`/`dist`/`release` (`robocopy "C:\projects\peak-browser" "C:\projects\peak-browser-backup" /E /XD node_modules dist release`).

## Project
- Windows desktop browser. Electron 45 + React 19 + Vite 8 + Tailwind 4 + TypeScript.
- Folder: `C:\projects\peak-browser` (PowerShell 5.1, Node v26 via nvm).
- Test without installer: `npm run lint`, `npm run build`, then `npx electron .`.
- Build installer: `npm run desktop:build` (NOT `npm run dist`) → `release\PeakBrowserSetup.exe`, `release\PeakBrowserSetup.exe.blockmap`, `release\latest.yml`.
- GitHub Releases repo: `timothydaveflores-cloud/peak-releases` (floresops.com links to `/releases/latest/download/PeakBrowserSetup.exe`).
- Stray `C:\Users\timot\AppData\Local\Programs\Peak\.git` has already been removed.
- `.gitignore` excludes `node_modules/`, `dist/`, `release/`, `.env`, `.env.local`, `*.log`, `.DS_Store`, `Thumbs.db`, `apply-*.mjs`, `peak-bundle*.txt`, `peak-browser-backup*`.

## Git History (branch: `main`)
- `9c9353c` (`tag: v3.5.5`) Peak 3.5.5 (Ctrl + Mouse Wheel zoom + address bar zoom controls)
- `82cff4c` (`tag: v3.5.4`) Peak 3.5.4 (Downloads, Site Zoom & Tab Previews)
- `27acc1b` (`tag: v3.5.3`) Peak 3.5.3 (3.5.2 core + Speed & Reading)
- `413f72f` docs: update HANDOFF for v3.5.3
- `59ce436` Peak 3.5.0

## Completed Releases
- **v3.5.2** (Core Release):
  - Dynamic `__APP_VERSION__` in `vite.config.ts` + `AboutPage.tsx`/`GuidePage.tsx` + **Check for updates** button.
  - `BookmarkImportModal.tsx`: stripped root folder prefixes, searchable folder picker, `<`/`>` scroll arrows, wrap toggle.
  - Bookmarks Bar: pinned folders dropdown + **Open all in tabs** + visible scrollbar.
  - `PageContextMenu.tsx` + IPCs: Save page as, Print, View source, Bookmark, Private link, Copy link text, Copy/Search image, Video PiP/Loop/Save, spelling suggestions + dictionary.
  - Tab audio icon + mute toggle + sleep protection (`canSleepTab`, bulk sleep, `mountedWebTabs`).
  - `EcoPage.tsx`: **Pause video in hidden tabs** (`eco.pauseHiddenVideos`) and **Laptop high-performance GPU** (`peak-gpu-settings.json`).
- **v3.5.3** (Speed & Reading):
  - Per-Site Zoom Memory (`peak_site_zoom_v1` in `src/App.tsx`).
  - Quick Tab Search (`src/components/TabSearchModal.tsx`, `Ctrl+Shift+A` + button in `BrowserChrome.tsx`).
  - Distraction-Free Reader Mode (`src/components/ReaderModeOverlay.tsx`, `Alt+R` + book icon in address bar, Light/Sepia/Dark themes, `peak_reader_prefs_v1`).
- **v3.5.4** (Downloads, Site Zoom & Tab Previews):
  - Default download folder + **Ask where to save each file** (`peak-download-settings.json`, `will-download` wiring + IPCs).
  - `src/components/SettingsModal.tsx` (Menu `•••` → **Downloads & Site Zoom**) with Per-Site Zoom Manager.
  - Tab Hover Preview cards in `BrowserChrome.tsx`.
- **v3.5.5** (Ctrl + Mouse Wheel Zoom + Address Bar Zoom Controls):
  - `electron/main.cjs`: listens for `webview` `zoom-changed` and forwards `peak:zoom-wheel` (`1` / `-1`) to the owning window.
  - `electron/preload.cjs` & `src/types/browser.ts`: exposes `onZoomWheel`.
  - `src/App.tsx`: subscribes to `onZoomWheel` (web pages) and `window` `wheel` event with `Ctrl`/`Meta` (Peak chrome / internal pages); both call `applySiteZoom` so zoom saves to `peak_site_zoom_v1`.
  - `src/components/BrowserChrome.tsx`: fixed overlapping `right-9` address bar icons by grouping **Zoom Out**, **% (click to reset to 100%)**, **Zoom In**, **Reset icon** (when zoomed ≠ 100%), **Reader Mode** book icon, and **Bookmark** star inside one flex container with dynamic input `pr-*` padding.
  - `src/components/pages/GuidePage.tsx` & `src/components/SettingsModal.tsx`: updated zoom hints to mention `Ctrl + Scroll`.

## Key Files
- `electron/main.cjs`, `electron/preload.cjs`, `vite.config.ts`, `package.json`
- `src/App.tsx`, `src/types/browser.ts`, `src/data/defaults.ts`
- `src/components/BrowserChrome.tsx`, `src/components/SettingsModal.tsx`, `src/components/PageContextMenu.tsx`, `src/components/BookmarkImportModal.tsx`, `src/components/ReaderModeOverlay.tsx`, `src/components/TabSearchModal.tsx`
- `src/components/pages/{WebViewport,BookmarksPage,AboutPage,GuidePage,EcoPage,UpdatesPage}.tsx`

## Release Checklist (v3.5.5)
- [x] `npm run lint && npm run build && npx electron .` tested
- [x] Committed & tagged `v3.5.5` (`9c9353c`)
- [ ] Verify `release\latest.yml` shows `version: 3.5.5` after `npm run desktop:build`
- [ ] Upload `PeakBrowserSetup.exe`, `PeakBrowserSetup.exe.blockmap`, `latest.yml` to GitHub Releases tag `3.5.5`
- [ ] Commit updated `HANDOFF.md` (`git add HANDOFF.md && git commit -m "docs: update HANDOFF for v3.5.5"`)
- [ ] Backup folder without `node_modules`/`dist`/`release`

## Pending Backlog (after 3.5.5)
1. Vault password autofill.
2. Per-site permissions (camera, microphone, notifications, location).
3. Windows code signing (removes SmartScreen warning).
4. Extension support (large; Electron supports partial MV3 unpacked extensions).
5. Android `.apk` build in `/android/` + `.github/workflows/build-android.yml` (separate from Windows `.exe`).

## v3.5.6 Direction & Brainstorm Prompt (for LLM sign-off)
Core committed scope for v3.5.6:
1. Per-site permissions (camera, mic, notifications, location — allow/block/ask per domain).
2. Vault password autofill (using existing encrypted Vault — requires inspecting VaultPage.tsx + crypto.ts).
3. Cleanup: switch `__dirname` -> `import.meta.dirname` in `vite.config.ts` to clear the Vite native loader warning.
(Out of scope for now: Windows code signing, MV3 extensions, Android .apk.)

Signature differentiator ideas — pick 1 (or propose a bolder one that fits Peak's privacy-first, eco/inverter, indie-desktop ethos):
- **Site Passport + "Forget This Site" Nuke Button**: Click one icon in the address bar to see a plain-English card for the current domain (permissions, saved zoom, Vault logins, last visited) plus a single button to wipe cookies, storage, cache, permissions, zoom, and history for *just that domain*.
- **Auto-Burner Tabs (Self-Destructing Tabs)**: Mark any tab with a timer (15m / 1h / on close) that auto-closes the tab and scrubs its cookies, history, and site data when it expires.
- **Sync-Scroll Split View**: Lock vertical scrolling between two split tabs to compare pricing pages, docs, or diffs side-by-side.
- **Vault Session Time Capsules**: Save an entire workspace (tabs, split layout, scroll positions) as an encrypted snapshot inside the Vault and restore it anytime.
- **Battery-Aware Quiet Mode**: One-click mode that mutes non-whitelisted tabs, blocks notification prompts, and sleeps background tabs aggressively.

Question for the next LLM: Which ONE signature feature gives the biggest "wow, Chrome doesn't do this" moment while staying clean, fast, and maintainable in Electron 45 + React 19? Suggest concrete UX details and any security edge cases before coding.