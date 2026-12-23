# HANDOFF: Peak Browser (FloresOps) — v4.3.0 (Published)
(Merged: Claude's architecture/design notes + Gemini's latest status + 4.0.0/4.1.0/4.3.0 audit & release notes. Inspect real files before editing.)

## Rules for the next LLM (read first)
- User is a "vibe coder" and has a weak memory: give ONE small step per message (baby steps). Never dump a long numbered list. Wait for the user to confirm each step. Exact PowerShell commands and exact file paths only. No fluff, save tokens (user is on a limited free plan).
- Patchers: use Notepad or stdin `@' ... '@ | node -` (never two clipboard items or `node -e`).
- Never guess file contents; verify/upload first. CRLF line endings; UTF-8 without BOM.
- Never overwrite `HANDOFF.md` with short release notes without asking; keep user workflow/compliance details out of public notes.
- Kill Peak before test/build runs (`Get-Process Peak -ErrorAction SilentlyContinue | Stop-Process -Force; npm run lint; npm run build; npx electron .`). Verify in the NEW build, not the installed app.
- Release flow: `npm version X.Y.Z --no-git-tag-version` -> `robocopy "C:\projects\peak-browser" "C:\projects\peak-browser-backup" /MIR /XD node_modules dist release` -> `npm run desktop:build` -> verify `release\latest.yml` -> `.\publish-release.ps1 -Version X.Y.Z` (`gh` CLI is authed for `timothydaveflores-cloud/peak-releases`).

## Project & Architecture
- Repo: `C:\projects\peak-browser` (Electron 45, React 19, Vite 8, Tailwind 4, TS; PowerShell 5.1, Node v26). Never run git in `C:\Users\timot\AppData\Local\Programs\Peak`.
- Key files: `electron/main.cjs`, `electron/preload.cjs`, `src/App.tsx`, `src/components/BrowserChrome.tsx`, `src/components/pages/WebViewport.tsx`, `package.json`.
- Partitions: `persist:standard`, `persist:work`, `incognito`. Keep `mountedWebTabs` `.slice(0, 5)` (or `.slice(0, 0)` if focus bugs return). Lazy-load internal pages.

## v4.3.0 Status
- Screen-share thumbnail picker + **Share audio** checkbox (`loopback` when requested) in `electron/main.cjs`.
- Gmail/Drive/Sheets popups allowed via `isWorkspaceContext` / `targetIsWorkspace` (floating window for now).
- Tab-close returns to prior/opener tab via `tabFocusHistoryRef` in `src/App.tsx`.
- Resolved patch issues: `isGoogleWorkspaceHandoff` `ReferenceError` and duplicate `parentUrl` `SyntaxError` (both passed `node -c`).

## Carried Forward & Backlog
- Keep from v4.0/4.1: Session Snapshots (verify no duplicate `a-snap-save` / mojibake), pastel themes, 8-platform Socials Hub, voice/permission/tab-reload fixes, Shield v2 + 8s YouTube skipper, Eco GPU switch, Vault.
- Unfinished: `voice-search.ps1` accent/privacy test; live Meet audio check; Sheets popups as Peak tabs instead of floating windows; themes/recaps; Socials Hub rename.

## Guardrails
- YouTube skipper: only inside `#movie_player` while ad shows; 8s fallback; keep `Peak Shield · Skipping ad…`.
- Address-bar focus effect depends only on `addressFocusSignal`.
- `WebViewport.tsx`: ignore `did-navigate-in-page` when `isMainFrame === false`; block `contacts.google.com/widget/hovercard`.

## Out of scope
Code signing, MV3 extensions, Android `.apk`.

## v4.3.1 Status (In Progress)
- [x] Ctrl/Cmd+Click background tabs + bounded preload (cap 4 + warm pool).
- [x] Bumped package.json to 4.3.1; AboutPage & GuidePage read dynamic version.
- [ ] Verify desktop:build latest.yml is 4.3.1 and re-upload release assets to timothydaveflores-cloud/peak-releases.
- [ ] Backup repo to C:\projects\peak-browser-backup (robocopy).
- [ ] Manual: update C:\projects\peak-browser\floresops-index.html for floresops.com and redeploy to Cloudflare.
- [ ] Backlog: native Slack inside Web Panel (stay in-panel on sign-in) + icon-rail collapse, mini, and expanded sizes.
## v4.4.0 (2026-12-23) - Rail Media Handoff & Drawer Fixes
- **Handoff & playback sync (`SocialsDrawer.tsx`):** Preserved live `<webview>` playback across Rail, Mini, and Expand; added Rail Play/Pause toggle (`video`/`audio`) synced with `media-started-playing` / `media-paused` and `isCurrentlyAudible()` polling; anchored the playing dot (`relative`).
- **Bugs fixed:** Resolved `TS17015` / `TS17008` / `TS1005` JSX/fragment errors after hoisting `<webview>`; removed `bg-white` and `flex-1` scroll-wrapper height leak above YouTube in Mini/Expand; fixed middle-dot mojibake and replaced literal `\u25b6` with a CSS play triangle.
