# HANDOFF: Peak Browser (FloresOps) - v3.5.9, next target v4.0.0
(Merged: Claude's architecture/design notes + Gemini's latest status. Where they disagree, Gemini's status wins, but inspect real files before editing.)

## Rules for the next LLM (read first)
- User is a "vibe coder" and has a weak memory: give ONE small step per message (baby steps). Never dump a long numbered list. Wait for the user to confirm each step. Exact PowerShell commands and exact file paths only. No fluff, save tokens (user is on a limited free plan).
- NEVER ask the user to hold two things on the clipboard. For patcher scripts use: `notepad "C:\projects\peak-browser\apply-v4.mjs"` -> Copy -> Ctrl+V -> Ctrl+S -> close Notepad -> `node .\apply-v4.mjs`.
- NEVER guess file contents. Ask the user to upload the current file first (Claude and Gemini both edit this project, so files drift). Prefer complete replacement files or patcher scripts with asserts.
- Test embedded `executeJavaScript` template strings by evaluating the final runtime string (`eval('`' + raw + '`')` + `new Function(...)`).
- Keep CRLF line endings; write config files as BOM-free UTF-8 in PowerShell 5.1.
- Backup before big changes: `robocopy "C:\projects\peak-browser" "C:\projects\peak-browser-backup" /E /XD node_modules dist release`
- User lets the assistant decide design (goal: parity or better vs Arc/Edge/Vivaldi/Brave). Keep user workflow/compliance details out of public release notes.

## Project
- Windows desktop browser. Electron 45 + React 19 + Vite 8 + Tailwind 4 + TypeScript. Folder `C:\projects\peak-browser`. PowerShell 5.1, Node v26 (nvm). Git repo exists, branch `main`, `origin` remote unset. (Never run git in the installed app folder `C:\Users\timot\AppData\Local\Programs\Peak`.)
- Check: `npm run lint`, `npm run build`, then `npx electron .` (quiet: `npx electron . | Where-Object { $_ -notmatch "stun\.l\.google\.com" }`).
- Installer: `npm run desktop:build` (NOT `npm run dist`) -> `release\PeakBrowserSetup.exe`, `.exe.blockmap`, `latest.yml` (`nsis.artifactName` = `PeakBrowserSetup.exe`).
- Releases: GitHub `timothydaveflores-cloud/peak-releases` (new release, tag = version, upload those 3 files). Website floresops.com Download button links to `https://github.com/timothydaveflores-cloud/peak-releases/releases/latest/download/PeakBrowserSetup.exe` (never changes). Bump `package.json` version first (must be higher for auto-update).
- Harmless console noise: `net_error -101`, STUN `-105` lines. Windows print dialog saying "doesn't support print preview" is expected in Electron.

## Architecture
- `electron/main.cjs` (main process: Shield ad-blocker, downloads + history, permissions, shortcut forwarding, auto-updater), `electron/preload.cjs` (bridge `window.peakDesktop`), `src/App.tsx` (all state), `src/components/BrowserChrome.tsx` (tabs, toolbar, side tabs, menus, bookmarks bar, address bar), `src/components/{PageContextMenu,DownloadsBar,CommandPalette,PeakPageBackdrop,SocialsDrawer}.tsx`, `src/components/pages/{NewTab,WebViewport,Bookmarks,Shield,Eco,Vault,Themes,Downloads,History,Updates,About}Page.tsx`, `src/utils/{bookmarks,history,crypto}.ts`, `src/data/defaults.ts`, `src/types/browser.ts`, `src/index.css` (CSS vars `--vesper-*`), `electron-builder.json`, `package.json`.
- Sites render in `<webview>` (partitions persist:standard, persist:work, incognito). Idle tabs sleep; active + keep-awake + up to 5 recent awake tabs stay mounted (`mountedWebTabs` in App.tsx; set `.slice(0, 5)` to `.slice(0, 0)` to disable if focus bugs return).

## Features done
- Shield v2: downloaded blocklists (Peter Lowe + Hagezi light, cached in userData), popup guard, cosmetic hiding, YouTube skipper (best effort), `PEAK_BLOCK_HOVERCARD_NAV` guard.
- Performance: debounced profile saves, GPU raster + zero-copy, non-blocking startup, window state remembered.
- Tabs: drag reorder, accent-line style, sidebar wallpaper (toggle in Themes).
- Right-click menu in pages (PageContextMenu: links, images, selection, edit, back/forward via `navigationHistory`, inspect, Fill from Peak Vault, save-only PNG screenshot) and on bookmarks bar.
- Pages: Downloads (Ctrl+J), History (Ctrl+H, per profile, max 2000, never in Private), Updates, Site Passport + per-site permissions + Forget This Site, Home Tools / Home Page setting + Home button, World Time 12h/24h toggle.
- Vault autofill/save prompt (v3.5.6). Command palette: Ctrl+K in chrome, Ctrl+Shift+K inside pages.
- Address bar: history suggestions, arrow keys, dropdown only after typing, no focus stealing.
- Shortcuts Ctrl+T/L/W/N/R/F, Ctrl+Shift+N/T/B, Ctrl+/-/0 forwarded from web pages via IPC `peak:shortcut` (main -> preload).
- Quiet auto-update (3.5.1+): electron-updater downloads in background, never popups/restarts (installs on quit); `peak://updates` page + "Update ready" toolbar pill; status via IPC `peak:update-status`. (Verify Gemini did not change this.)
- v3.5.9: SocialsDrawer local script library (HTML import, presets, Base64 loader, active-webview targeting in App.tsx, `javascript:` interception, per-platform mute).

## Bugs fixed earlier (do not reintroduce)
- Ad skipper must only click skip buttons INSIDE the player while an ad shows (broad "Skip" selector hit "Skip navigation" and stole focus from YouTube search).
- Address-bar focus effect must depend only on `addressFocusSignal`, not `activeTab.url`.

## Known bugs to fix first
1. About page shows a stale hard-coded version (3.5.7 now; earlier 3.2.0). Make it read `window.peakDesktop.getUpdateStatus().currentVersion` (fallback: Vite `__APP_VERSION__` define from package.json) and add a "Check for updates" button (open `peak://updates` or call `checkForUpdates()`). Search all of `src` for other hard-coded versions (`Get-ChildItem -Recurse src | Select-String "3.5"`).
2. Stale "Copy screenshot" item in the `...` overflow menu (removed from right-click in v3.5.8). Remove it or align with save-only PNG flow.

## Goal v4.0.0 (stability, speed, polish)
- Careful code audit and safe cleanup (do not break tabs, vault, bookmarks, webview flows).
- Speed: startup, tab switching, `<webview>` lifecycle/targeting, UI transitions.
- Shield audit: newer YouTube ad formats and dynamic embeds.
- Verify before building (some may already exist): fuller right-click (Save page as, Print, View source, Bookmark this page, private-window link, Copy image, Search image, PiP/Loop/Save video, spelling), tab sound icon + mute, never sleep tabs playing media, optional pause video in hidden tabs, laptop GPU switch (`force_high_performance_gpu` behind a setting).

## Later ideas
Default download folder / ask where to save, tab search + hover previews, reader mode, import history/passwords from Chrome/Edge.

## Out of scope
Windows code signing (SmartScreen warns on the unsigned installer: More info -> Run anyway), MV3 extensions, Android .apk, switching page-injection language, raw `javascript:` bookmark parity.
