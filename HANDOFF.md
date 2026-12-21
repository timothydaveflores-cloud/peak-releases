# HANDOFF: Peak Browser (FloresOps) - version 3.5.6

## Rules for the next LLM
- User is a "vibe coder": numbered step-by-step instructions, exact PowerShell commands, exact file paths. No fluff, save tokens.
- NEVER ask the user to hold two things on the clipboard at once. Use the Notepad workflow for patcher scripts: `notepad "C:\projects\peak-browser\apply-v35x.mjs"` → Copy → `Ctrl+V` → `Ctrl+S` → close Notepad → `node .\apply-v35x.mjs`.
- NEVER guess file contents — inspect the actual source before editing.
- Always test embedded `executeJavaScript` template strings by evaluating the final runtime string (`eval('`' + rawTemplate + '`')` + `new Function(...)`) so escaped newlines/regexes never slip through.
- Preserve existing line endings (CRLF on Windows) and use BOM-free UTF-8 when writing config files in PowerShell 5.1.
- Backup command (no `node_modules`/`dist`/`release`): `robocopy "C:\projects\peak-browser" "C:\projects\peak-browser-backup" /E /XD node_modules dist release`.

## Project
- Windows desktop browser. Electron 45 + React 19 + Vite 8 + Tailwind 4 + TypeScript.
- Folder: `C:\projects\peak-browser` (PowerShell 5.1, Node v26 via nvm).
- Test: `npm run lint`, `npm run build`, then `npx electron .`.
- Build installer: `npm run desktop:build` (NOT `npm run dist`) → `release\PeakBrowserSetup.exe`, `release\PeakBrowserSetup.exe.blockmap`, `release\latest.yml`.
- GitHub Releases repo: `timothydaveflores-cloud/peak-releases`.
- Note: `net_error -101` (`ERR_CONNECTION_RESET`) lines in Electron console are harmless Chromium/tracker-block background noise.

## Completed Releases (branch: `main`)
- **v3.5.2** — Dynamic `__APP_VERSION__`, Bookmark Import Trimmer fix, pinned folders dropdown, richer right-click menu, tab audio/mute + sleep protection, pause-hidden-videos & high-performance GPU toggles.
- **v3.5.3** — Per-Site Zoom Memory (`peak_site_zoom_v1`), Quick Tab Search (`Ctrl+Shift+A`), Distraction-Free Reader Mode (`Alt+R`).
- **v3.5.4** — Default download folder + "Ask where to save" (`peak-download-settings.json`), `SettingsModal.tsx` (Per-Site Zoom Manager), Tab Hover Preview cards.
- **v3.5.5** (`9c9353c`) — `Ctrl + Mouse Wheel` zoom (`peak:zoom-wheel` via `zoom-changed` + window `wheel` handler), non-overlapping address bar Zoom Out / % / Zoom In / Reset controls beside Reader Mode.
- **v3.5.6** — **Site Passport** (`src/components/SitePassportModal.tsx`, clickable address bar Lock & Key icons), Per-Site Permissions (`Ask` / `Allow` / `Block` + `SettingsModal` manager), **Vault Password Autofill** (origin-verified injection into login forms + Copy fallbacks), **Auto-Prompt Save/Update Login** banner (unlocked Vault only, never Private mode, `dom-ready` gated, synchronous capture on submit/Enter/Sign-In click), **Forget This Site** (wipes cookies/storage/cache/permissions/zoom/recentUrls for that origin only), `vite.config.ts` `__dirname` → `import.meta.dirname`.

## Out of Scope (for now)
- Windows code signing, MV3 extension support, Android `.apk` build.

## Candidate Ideas for v3.5.7 (Practical Daily-Driver Upgrades)
1. **Vault Autofill & Save Polish** (approved direction): add *"Never ask for this site"* blocklist on the Save Login banner, plus Edit/Delete login shortcuts inside Site Passport.
2. **Copy Clean Link**: auto-strip tracking params (`utm_*`, `fbclid`, `gclid`, `ref`, etc.) when copying links from address bar or context menu.
3. **Per-Site Dark Mode Toggle**: force a clean dark stylesheet on bright white websites right inside Site Passport.
4. **Built-in Screenshot Capture**: one-click capture visible page to PNG (save or copy to clipboard).
5. **Right-Click "Fill from Peak Vault"**: fill credentials straight from any password/email box context menu.
6. **Password Health Check in Vault**: flag weak, reused, or duplicate passwords inside `peak://vault`.