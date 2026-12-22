# HANDOFF: Peak Browser (FloresOps) — v4.1.0 shipping; v4.0.0 shipped
(Merged: Claude's architecture/design notes + Gemini's latest status + current assistant's 4.0.0/4.1.0 audit/release notes. Inspect real files before editing.)

## Rules for the next LLM (read first)
- User is a "vibe coder" and has a weak memory: give ONE small step per message (baby steps). Never dump a long numbered list. Wait for the user to confirm each step. Exact PowerShell commands and exact file paths only. No fluff, save tokens (user is on a limited free plan).
- NEVER ask the user to hold two things on the clipboard. For patcher scripts use: `notepad "C:\projects\peak-browser\apply-v4.mjs"` -> Copy -> Ctrl+V -> Ctrl+S -> close Notepad -> `node .\apply-v4.mjs`.
- NEVER guess file contents. Ask the user to upload the current file first (Claude and Gemini both edit this project, so files drift). Prefer complete replacement files or patcher scripts with asserts.
- Test embedded `executeJavaScript` template strings by evaluating the final runtime string (`eval('`' + raw + '`')` + `new Function(...)`).
- Keep CRLF line endings; write config files as BOM-free UTF-8 in PowerShell 5.1.
- NEVER overwrite `HANDOFF.md` with release notes or short summaries; always append/merge or ask before replacing.
- Backup before big changes: `robocopy "C:\projects\peak-browser" "C:\projects\peak-browser-backup" /E /XD node_modules dist release`
- EVERY RELEASE (including patch versions 4.1.0, 4.1.1, 4.1.2, etc.):
  1. Bump `package.json` FIRST: `npm version X.Y.Z --no-git-tag-version` (confirm `peak-browser@X.Y.Z`).
  2. Run backup (`robocopy ...`).
  3. Build installer (`npm run desktop:build`).
  4. Verify `release\latest.yml` has `version: X.Y.Z` and matching `sha512`/`size` BEFORE uploading.
  5. Publish/update GitHub release in `timothydaveflores-cloud/peak-releases` with all 3 assets (`PeakBrowserSetup.exe`, `PeakBrowserSetup.exe.blockmap`, `latest.yml`), and update website if needed.
- BEFORE ANY TEST RUN: kill every running Peak first, or the new copy silently exits and the OLD installed app shows (looks like "reverted to an old version", fake "bug"). One-liner: `Get-Process Peak -ErrorAction SilentlyContinue | Stop-Process -Force; npm run lint; npm run build; npx electron .`. Symptom of the problem: "Unable to move the cache: Access is denied" errors in PowerShell.
- A recent backup exists at `C:\projects\peak-browser-backup` (robocopy excludes node_modules/dist/release). Also note: the earlier PowerShell `Set-Content` on `HANDOFF.md` overwrote the repo copy during commit `4cdea11`, and the `C:\projects\backups\peak-browser_<stamp>` snapshot only copied `src` and `package.json`.
- Verify fixes by what the user sees in the NEW build, not the installed app.
- User lets the assistant decide design (goal: parity or better vs Arc/Edge/Vivaldi/Brave). Keep user workflow/compliance details out of public release notes.

## Project
- Windows desktop browser. Electron 45 + React 19 + Vite 8 + Tailwind 4 + TypeScript. Folder `C:\projects\peak-browser`. PowerShell 5.1, Node v26 (nvm). Git repo exists, branch `main`, `origin` remote unset (`git remote -v` empty; `gh` CLI not installed). (Never run git in the installed app folder `C:\Users\timot\AppData\Local\Programs\Peak`.)
- Check: `npm run lint`, `npm run build`, then `npx electron .` (quiet: `npx electron . | Where-Object { $_ -notmatch "stun\.l\.google\.com" }`).
- Installer: `npm run desktop:build` (NOT `npm run dist`) -> `release\PeakBrowserSetup.exe`, `.exe.blockmap`, `latest.yml` (`nsis.artifactName` = `PeakBrowserSetup.exe`).
- Releases: GitHub `timothydaveflores-cloud/peak-releases` (new release, tag = version, upload those 3 files manually in browser if `gh` is unavailable). Website floresops.com Download button links to `https://github.com/timothydaveflores-cloud/peak-releases/releases/latest/download/PeakBrowserSetup.exe` (never changes). Bump `package.json` version first (must be higher for auto-update).
- Harmless console noise: `net_error -101`, STUN `-105` lines. Windows print dialog saying "doesn't support print preview" is expected in Electron.

## Architecture
- `electron/main.cjs` (main process: Shield ad-blocker, downloads + history, permissions, shortcut forwarding, auto-updater), `electron/preload.cjs` (bridge `window.peakDesktop`), `src/App.tsx` (all state), `src/components/BrowserChrome.tsx` (tabs, toolbar, side tabs, menus, bookmarks bar, address bar), `src/components/{PageContextMenu,DownloadsBar,CommandPalette,PeakPageBackdrop,SocialsDrawer}.tsx`, `src/components/pages/{NewTab,WebViewport,Bookmarks,Shield,Eco,Vault,Themes,Downloads,History,Updates,About}Page.tsx`, `src/utils/{bookmarks,history,crypto}.ts`, `src/data/defaults.ts`, `src/types/browser.ts`, `src/index.css` (CSS vars `--vesper-*`), `electron-builder.json`, `package.json`.
- Sites render in `<webview>` (partitions persist:standard, persist:work, incognito). Idle tabs sleep; active + keep-awake + up to 5 recent awake tabs stay mounted (`mountedWebTabs` in App.tsx; set `.slice(0, 5)` to `.slice(0, 0)` to disable if focus bugs return).
- Internal pages are lazy-loaded via `React.lazy` + `<React.Suspense>` in `App.tsx` (faster startup).

## v4.1.0 (themes & 8-platform Socials Hub committed in `4cdea11`; re-uploading rebuilt 4.1.0 assets)
- **Committed in `4cdea11` (working tree clean; local backup in `C:\projects\backups\peak-browser_<stamp>`):**
  - Pastel UI themes: `peach-sage` and `lavender-mist` added in `src/types/browser.ts`, `src/data/defaults.ts`, and `src/index.css`.
  - Socials Hub expanded from 6 to 8 platforms: added `github` and `discord` to `SocialPlatformId`, `createDefaultSocials`, and `PlatformGlyph` (`src/components/SocialsDrawer.tsx`).
  - Profile hydration fix: `hydrateProfile` in `src/App.tsx` now merges missing default socials from `createDefaultSocials(id)` (alongside `mergeSharedProfilePrefs`) so existing profiles expand from 6 to 8 platforms on load (verified UI count `3 of 8 saved`).
- **Release lesson learned (4.1.0 auto-update miss):**
  - Initial `4.1.0` upload had a stale `release\latest.yml` still pinned to `version: 4.0.0`, causing Peak `4.0.0` to report "Peak is up to date."
  - Fix: bump `package.json` to `4.1.0` (`npm version 4.1.0 --no-git-tag-version`), run `npm run desktop:build`, verify `release\latest.yml` shows `version: 4.1.0`, and replace all 3 assets on the `4.1.0` GitHub release.
- **Earlier committed v4.1.0 fixes:**
  - Address-bar Google cloud voice search popover (`BrowserChrome.tsx`) with trusted `sendInputEvent` mic auto-click via IPC `peak:google-voice-click-mic` (`main.cjs`, `preload.cjs`, `types/browser.ts`). Commits `2abc91e`, `d01e076`. Works with Filipino accent; direct site navigation supported.
  - Context menu now closes on left-click anywhere over the page via full-window backdrop (`PageContextMenu.tsx`). Commit `35e8491`.
  - Site microphone/permission prompt fix: `setPermissionCheckHandler` now returns true for "ask" (so Chromium reaches `setPermissionRequestHandler`), and `speechRecognition`/`audioCapture` map to microphone (`main.cjs`). Commit `35e8491`.
  - YouTube/tab restart fix: reload keys are per-tab (`tabReloadKeys` in `App.tsx`) instead of a single global `reloadKey` (switching tabs after any reload was remounting webviews and restarting videos). Commit `5fe424d`.
- **Uncommitted voice search work (do not lose/duplicate):**
  - Address-bar mic button + listening notice + stop button in `BrowserChrome.tsx`.
  - IPC `peak:start-voice-search` in `main.cjs` spawning PowerShell script `electron/voice-search.ps1`.
  - Bridge `startVoiceSearch` in `preload.cjs` + `PeakDesktopBridge` type in `src/types/browser.ts`.
  - `voice-search.ps1` currently tries WinRT SpeechRecognizer (better accents) then SAPI fallback; WinRT blocked by Windows Online Speech privacy not accepted. Next attempted test was reg add `HKCU\SOFTWARE\Microsoft\Speech_OneCore\Settings\OnlineSpeechPrivacy` HasAccepted=1, then `& "C:\projects\peak-browser\electron\voice-search.ps1"`.
  - User is Filipino; SAPI mishears accent badly; YouTube/Google voice works for them. Goal: make Peak address-bar voice search usable with their accent (WinRT online first; if still poor, consider local Whisper or other engine).
- **Other planned v4.1.0 items (user ideas):**
  - More themes, layout/background images, pastel signature full themes.
  - End-of-year and end-of-quarter recap (top sites per Standard / Work profile).
  - Expand Socials Hub sites and consider renaming (socials hub now covers non-social tools; candidate names: Peak Dock / Web Panels / Side Rail — research noted Arc Spaces/Pinned Tabs, Vivaldi Panels, Edge Sidebar).

## Current status: v4.0.0 (shipped)
- Version 4.0.0 shipped: installer built, GitHub release `4.0.0` published (Latest), floresops.com updated and deployed.
- **Gmail hovercard fix:** `WebViewport.tsx` ignores `did-navigate-in-page` when `isMainFrame === false` and blocks `contacts.google.com/widget/hovercard`; `loadURL` guard too. Commit `ca80bf9`.
- **Startup speed:** internal pages lazy-loaded with `React.lazy` + `React.Suspense` (`src/App.tsx`). Commit `6b6c081`.
- **Tabs squeeze to fit:** `BrowserChrome.tsx` tab class uses `flex-1 basis-0 min-w-[44px] overflow-hidden` so all tabs fit instead of sliding off. Commit `6b6c081`.
- **Shield audit:** fixed mojibake pill text (`Peak Shield · Skipping ad…`), MutationObserver re-attaches if YouTube replaces `#movie_player`, embedded YouTube iframes on other sites get skipper/CSS, wider ad/skip selectors, docs now say 8s safety fallback. Commits `1868e02`, `780ecbb`.
- **Release prep:** `package.json` 4.0.0, fallback versions 4.0.0 in About/Guide, PWA manifest description removed stale VPN claim. Commit `c8c2096`.
- **Verified already present (do not rebuild):** tab sound icon + mute, audible tabs never sleep, optional pause hidden videos, GPU switch behind Eco setting (`peak-gpu-settings.json`, off by default, restart required), full right-click menu (Save page as, Print, View source, Bookmark this page, private-window link, Copy image, Search image, PiP/Loop, spelling), command palette, address-bar history suggestions, shortcut forwarding, quiet auto-update.
- **Shipped release artifacts:**
  - Installer: `release\PeakBrowserSetup.exe`, `PeakBrowserSetup.exe.blockmap`, `latest.yml` (built from `peak-browser@4.0.0`).
  - GitHub release: `timothydaveflores-cloud/peak-releases` tag `4.0.0` (not `v4.0.0`), marked Latest, 3 assets uploaded.
  - Website `floresops.com` (`C:\projects\floresops-main\index.html`): Peak card updated to v4.0.0 + permanent latest download URL; deployed to Cloudflare.
  - About page verified; Guide/Tour updated; PWA manifest fixed.

## Shipped earlier (reference only)
- **v3.6.0:** version display fixed; About shows real version + Check for updates works; removed stale "Copy screenshot" menu item; old handoff files deleted.
- **v3.5.x:** Shield v2 blocklists (Peter Lowe + Hagezi light) + popup guard + cosmetic hiding + YouTube skipper; quiet auto-update; SocialsDrawer local script library; Vault autofill/save prompt; Site Passport + per-site permissions + Forget This Site; Home Tools / World Time; command palette; address bar suggestions; shortcut forwarding; multi-window profiles; bulk/per-tab sleep; encrypted Vault.
- **Earlier bug guards:** ad skipper only clicks skip buttons inside player while an ad shows (broad selector hit "Skip navigation" and stole focus); address-bar focus effect depends only on `addressFocusSignal`; Gmail hovercard subframe guard (above).

## Guardrails (do not reintroduce)
- Ad skipper must only click skip buttons INSIDE the player while an ad shows. Never use a broad "Skip" selector.
- Ad skipper safety fallback is 8s; keep pill text unicode-safe (`Peak Shield · Skipping ad…`).
- Address-bar focus effect must depend only on `addressFocusSignal`, not `activeTab.url`.
- `WebViewport.tsx` must ignore `did-navigate-in-page` when `isMainFrame === false` and block `contacts.google.com/widget/hovercard`.
- Keep `mountedWebTabs` up to 5 recent awake tabs; set `.slice(0, 5)` to `.slice(0, 0)` if focus bugs return.
- Kill all Peak processes before test runs; verify fixes in the new build, not the installed app.

## Leftover cleanup (optional, not blocking)
- `onTakeScreenshot('copy')` support in `App.tsx` is unused in UI.
- `isBlockedGoogleHovercardUrl` helper in `electron/main.cjs` is currently unused (guard lives in `WebViewport.tsx`).

## Later ideas
Default download folder / ask where to save, tab hover previews, import history/passwords from Chrome/Edge. (Reader mode and tab search already implemented: Alt+R, Ctrl+Shift+A.)

## Out of scope
Windows code signing (SmartScreen warns on the unsigned installer: More info -> Run anyway), MV3 extensions, Android .apk, switching page-injection language, raw `javascript:` bookmark parity.
- Release workflow: Automated via PowerShell (`gh` CLI + `publish-release.ps1` targeting `timothydaveflores-cloud/peak-releases`) instead of manually opening the GitHub releases page and clicking Draft a new release.
