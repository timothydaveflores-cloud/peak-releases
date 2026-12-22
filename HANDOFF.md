# HANDOFF: Peak Browser (FloresOps) - v4.0.0 (committed in main; installer/release pending)
(Merged: Claude's architecture/design notes + Gemini's latest status. Where they disagree, Gemini's status wins, but inspect real files before editing.)

## Rules for the next LLM (read first)
- User is a "vibe coder" and has a weak memory: give ONE small step per message (baby steps). Never dump a long numbered list. Wait for the user to confirm each step. Exact PowerShell commands and exact file paths only. No fluff, save tokens (user is on a limited free plan).
- NEVER ask the user to hold two things on the clipboard. For patcher scripts use: `notepad "C:\projects\peak-browser\apply-v4.mjs"` -> Copy -> Ctrl+V -> Ctrl+S -> close Notepad -> `node .\apply-v4.mjs`.
- NEVER guess file contents. Ask the user to upload the current file first (Claude and Gemini both edit this project, so files drift). Prefer complete replacement files or patcher scripts with asserts.
- Test embedded `executeJavaScript` template strings by evaluating the final runtime string (`eval('`' + raw + '`')` + `new Function(...)`).
- Keep CRLF line endings; write config files as BOM-free UTF-8 in PowerShell 5.1.
- Backup before big changes: `robocopy "C:\projects\peak-browser" "C:\projects\peak-browser-backup" /E /XD node_modules dist release`
- BEFORE ANY TEST RUN: kill every running Peak first, or the new copy silently exits and the OLD installed app shows (looks like "reverted to an old version", fake "bug"). One-liner: `Get-Process Peak -ErrorAction SilentlyContinue | Stop-Process -Force; npm run build; npx electron .`. Symptom of the problem: "Unable to move the cache: Access is denied" errors in PowerShell.
- BEFORE ANY INSTALLER BUILD: bump the version first with `npm version X.Y.Z --no-git-tag-version` (package.json had been stuck at 3.5.7 while 3.5.8/3.5.9 were released, which broke the About page version and confuses the auto-updater). Confirm the `peak-browser@X.Y.Z` line printed by `npm run build`.
- Verify fixes by what the user sees in the NEW build, not the installed app.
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

## Done in 4.0.0 (committed)
- Fixed Gmail white-page / URL hijack: WebViewport.tsx ignores did-navigate-in-page from subframes (isMainFrame === false) and blocks contacts.google.com/widget/hovercard; loadURL guard too. Commit ca80bf9.
- Startup speed: internal pages lazy-loaded with React.lazy + React.Suspense in App.tsx (6b6c081).
- Tabs squeeze to fit instead of sliding off: BrowserChrome.tsx tab class now flex-1 basis-0 min-w-[44px] overflow-hidden; keeps icon + close readable (6b6c081).
- Shield audit: fixed mojibake pill text (Peak Shield · Skipping ad…), MutationObserver re-attaches if YouTube replaces #movie_player, embedded YouTube iframes on other sites get skipper/CSS, wider ad/skip selectors, docs now say 8s fallback (1868e02, 780ecbb).
- Release prep: package.json 4.0.0, fallback versions 4.0.0, PWA manifest description removed stale VPN claim (c8c2096).
- Verified already present: tab sound icon + mute, never sleep audible tabs, optional pause hidden videos, GPU switch behind Eco setting, fuller right-click (Save page as, Print, View source, Bookmark this page, private-window link, Copy image, Search image, PiP/Loop, spelling).

## Bugs fixed earlier (do not reintroduce)
- Ad skipper must only click skip buttons INSIDE the player while an ad shows (broad "Skip" selector hit "Skip navigation" and stole focus from YouTube search).
- Address-bar focus effect must depend only on `addressFocusSignal`, not `activeTab.url`.

## Fixed in 3.6.0 (committed `90b753b`)
- Package version set to 3.6.0 (About page now shows the real version and has a working Check for updates button; AboutPage.tsx reads the version from the desktop bridge).
- Removed the stale "Copy screenshot" item from the `...` menu (BrowserChrome.tsx); Guide and Tour text now say "Save screenshot (PNG)" only. `onTakeScreenshot('copy')` support still exists in App.tsx (unused in UI; can be cleaned up in the 4.0 audit).
- Old handoff files HANDOFF-3.3.0/3.4.1/3.5.0.md deleted from the repo.

## Remaining for 4.0.0 release
- Build installer: npm run desktop:build (confirm peak-browser@4.0.0 line).
- Create GitHub release in timothydaveflores-cloud/peak-releases (tag v4.0.0, not draft, upload PeakBrowserSetup.exe, .exe.blockmap, latest.yml).
- Update website floresops.com Peak card text/download link (link URL unchanged).
- Verify About page Support/Donate/Legal links and copy; Guide/Tour already updated.
- Final HANDOFF.md commit before shipping.

## Verified/cleanup notes
- All v4.0.0 feature-list items checked and exist; full dead-code cleanup not done yet.
- onTakeScreenshot(copy) support remains unused in UI (safe to remove later).
- isBlockedGoogleHovercardUrl helper exists in both electron/main.cjs and WebViewport.tsx; main.cjs helper is still unused.

## Release checklist for 4.0.0 (status)
1. package.json version bumped to 4.0.0 (done, c8c2096).
2. About page version auto-reads bridge; verify Support/Donate/Legal links/copy (pending check).
3. Guide and Tour updated for 4.0.0 and 8s wording (done, 780ecbb).
4. GitHub release (pending): tag v4.0.0, notes, 3 assets (PeakBrowserSetup.exe, .blockmap, latest.yml), not draft.
5. Website floresops.com Peak card text/download link (pending); PWA manifest text done (c8c2096).
6. HANDOFF.md updated and committed (pending).

## Later ideas
Default download folder / ask where to save, import history/passwords from Chrome/Edge.

## Out of scope
Windows code signing (SmartScreen warns on the unsigned installer: More info -> Run anyway), MV3 extensions, Android .apk, switching page-injection language, raw `javascript:` bookmark parity.
