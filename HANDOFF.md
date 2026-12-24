# HANDOFF: Peak Browser (FloresOps) - v4.10.0 (Published)

## How to help me
- I'm a vibe coder with a weak memory. Give ONE small step per message and wait for confirmation. Never dump numbered lists.
- Exact PowerShell commands and exact file paths only. Short, no fluff (limited free plan).
- Patchers: use `@' ... '@ | node -` stdin. Never two clipboard items or `node -e`.
- Never guess file contents; verify first. CRLF endings, UTF-8 no BOM.
- Never overwrite HANDOFF.md with short notes without asking.
- Kill Peak/Electron before builds: `Get-Process Peak,electron -ErrorAction SilentlyContinue | Stop-Process -Force`
- Verify in the NEW build, not the installed app.

## Release flow
```
npm version X.Y.Z --no-git-tag-version
robocopy "C:\projects\peak-browser" "C:\projects\peak-browser-backup" /MIR /XD node_modules dist release
npm run desktop:build
# verify release\latest.yml
.\publish-release.ps1 -Version X.Y.Z
gh release edit X.Y.Z --repo timothydaveflores-cloud/peak-releases --notes-file release\notes-X.Y.Z.md
```

## Current State - 4.10.0 (published 2026-12-25)
- 4.10.0 assets live: latest.yml, PeakBrowserSetup.exe, PeakBrowserSetup.exe.blockmap (not draft, not prerelease).
- **Vault: Browser password import (local-only):**
  - Created `electron/sqlite-lite.cjs` (dependency-free SQLite reader; page 1 header is at byte 100 and cell pointers are relative to page base).
  - `electron/main.cjs`: `getKnownBrowserPasswordFiles()`, DPAPI unwrap via PowerShell `-EncodedCommand` (`System.Security.Cryptography.ProtectedData`), AES-256-GCM decrypt for Chromium v10/v11, IPC `peak:detect-browser-passwords` and `peak:read-browser-passwords` (copies locked Login Data DB to temp, never logs passwords).
  - `electron/preload.cjs`: exposes `detectBrowserPasswords` / `readBrowserPasswords`.
  - `src/components/pages/VaultPage.tsx`: shows `Import N from <Browser>` buttons or `N protected (CSV)` when only v20 rows exist; reuses CSV dedupe logic.
  - **Key limitation:** Chrome/Edge/Brave v127+ use App-Bound Encryption (`v20`), which cannot be decrypted by a third-party app. Most real saved logins are v20 (blacklisted/never-save rows are often v10). Fallback is browser Password Manager > Export passwords (CSV) -> Peak Vault **Import CSV** -> delete CSV.
  - `better-sqlite3` is NOT used (no native rebuild needed; `npmRebuild: false` in electron-builder.json).
- **Still from 4.9.0:** Castlabs Electron `45.2.1+wvcus` + Widevine + `electron/afterSign.cjs` VMP signing (Netflix plays); 4.7.1 Google UA fix; 4.8.0 widget sizes/polish + CSV import.
- Files touched 4.10.0: electron/sqlite-lite.cjs, electron/main.cjs, electron/preload.cjs, src/components/pages/VaultPage.tsx, package.json, HANDOFF.md.

## Open / Verify
- Auto-update 4.9.0 -> 4.10.0 + What's New reads 4.10.0.
- Live 2nd-listener test for Share system audio still pending.
- Backlog: real Recap stats (Top Visited Sites + Quarter/Year toggle), PDF in-browser viewer.


# HANDOFF: Peak Browser (FloresOps) ? v4.9.0 (Published)

## How to help me
- I'm a vibe coder with a weak memory. Give ONE small step per message and wait for confirmation. Never dump numbered lists.
- Exact PowerShell commands and exact file paths only. Short, no fluff (limited free plan).
- Patchers: use `@' ... '@ | node -` stdin. Never two clipboard items or `node -e`.
- Never guess file contents; verify first. CRLF endings, UTF-8 no BOM.
- Never overwrite HANDOFF.md with short notes without asking.
- Kill Peak/Electron before builds: `Get-Process Peak,electron -ErrorAction SilentlyContinue | Stop-Process -Force`
- Verify in the NEW build, not the installed app.

## Commands I actually run
```
cd C:\projects\peak-browser
Get-Process Peak,electron -ErrorAction SilentlyContinue | Stop-Process -Force
npm run lint
npm run build
npx electron . --log-level=3
```

## Release flow
```
npm version X.Y.Z --no-git-tag-version
robocopy "C:\projects\peak-browser" "C:\projects\peak-browser-backup" /MIR /XD node_modules dist release
npm run desktop:build
# verify release\latest.yml
.\publish-release.ps1 -Version X.Y.Z
gh release edit X.Y.Z --repo timothydaveflores-cloud/peak-releases --notes-file release\notes-X.Y.Z.md
```
- Site download button auto-serves latest: https://github.com/timothydaveflores-cloud/peak-releases/releases/latest/download/PeakBrowserSetup.exe (floresops.com needs no edit).

## Current State ? 4.9.0 (published 2026-12-25)
- 4.9.0 assets live: latest.yml, PeakBrowserSetup.exe, PeakBrowserSetup.exe.blockmap (not draft, not prerelease).
- **Netflix / Widevine DRM:**
  - Electron swapped to Castlabs fork: `github:castlabs/electron-releases#v45.2.1+wvcus` (package.json + electron-builder.json `electronVersion` / `electronDownload.mirror`).
  - `main.cjs`: imports `components` from electron, awaits `components.whenReady()` inside `app.whenReady()`, allows `protected-media-identifier` + `mediaKeySystem` in `ALLOWED_BENIGN_PERMISSIONS`, sets `webPreferences.plugins = true` on attached webviews.
  - VMP signing: `electron/afterSign.cjs` runs `python -m castlabs_evs.vmp sign-pkg <appOutDir>`. MUST stay in `afterSign` (not `afterPack` ? afterPack gets invalidated by later electron-builder exe edits ? Netflix E100).
  - Castlabs EVS Python tool installed (`castlabs-evs`); account `floresops-peak` (email timothydaveflores@gmail.com). If token expires, run `python -m castlabs_evs.account reauth`. Signature valid ~1301 days.
  - Native rebuild disabled: `electron-builder.json` has `npmRebuild: false` and `asarUnpack: ["node_modules/better-sqlite3/**"]` (no Visual Studio needed; better-sqlite3 is N-API prebuilt).
- **Also included:**
  - 4.7.1 Google sign-in fix (Firefox UA on accounts.google.com).
  - 4.8.0 New Tab widget size switch + polish; manual Vault CSV import in VaultPage.tsx (not password auto-import ? still in progress).
- Files touched 4.9.0: electron/main.cjs, electron/preload.cjs, electron-builder.json, electron/afterSign.cjs, .npmrc, package.json, src/components/pages/NewTabPage.tsx, src/components/pages/VaultPage.tsx, HANDOFF.md.
- Backup: C:\projects\peak-browser-backup.

## Open / Verify
- Auto-update 4.8.0 ? 4.9.0 + What's New reads 4.9.0.
- Vault password auto-import (DPAPI + Login Data SQLite) still in progress/not released.
- Live 2nd-listener test for Share system audio still pending.
- Backlog: real Recap stats, PDF viewer.


# HANDOFF: Peak Browser - password import READY + Netflix DRM (new, not started)

## State (2026-12-24, continuing from 4.8.0 published)
- Password auto-import (like bookmark importer): FULLY CODED AND TESTED, but NOT YET APPLIED to the user's real project files. A combined patch script exists (one paste) that:
  1. Creates electron/sqlite-lite.cjs - a hand-written, dependency-free SQLite reader (no better-sqlite3; that failed to compile, no Visual Studio Build Tools on this PC). This reader was validated against Node's own built-in SQLite on a 400+ row synthetic "Login Data"-shaped fixture, including long values that force SQLite overflow pages, and a real AES-256-GCM encrypt/decrypt round trip with random binary data (a parity bug was found and fixed during this testing - BLOB vs TEXT serial type detection).
  2. Patches electron/main.cjs: adds getKnownBrowserPasswordFiles (Chrome/Edge/Brave paths), DPAPI key unwrap via a spawned PowerShell command (System.Security.Cryptography.ProtectedData), AES-256-GCM password decryption (Chromium v10/v11 format), and two new ipcMain handlers: peak:detect-browser-passwords, peak:read-browser-passwords. Also adds missing requires (spawnSync, crypto).
  3. Patches electron/preload.cjs: exposes detectBrowserPasswords / readBrowserPasswords on the existing bridge object, mirroring the bookmark bridge calls.
  4. Patches src/components/pages/VaultPage.tsx: adds "Import N from <Browser>" buttons next to the existing Import CSV button, calling the new IPC and reusing the same dedupe-by (url, username, secret) logic as the CSV importer.
- All four pieces were syntax-checked (node --check / tsc --noEmit) against the user's actual uploaded files and ran cleanly from a clean copy. The ONE thing that could not be tested here: the real Windows DPAPI call and real Chrome/Edge/Brave "Login Data" files, since this sandbox has no Windows. Logic review is high-confidence but ask the user to test the actual import immediately after applying and report back.
- better-sqlite3 was installed via npm (--legacy-peer-deps) but its native rebuild FAILED (no Visual Studio Build Tools) - this is fine, it is no longer used; user may "npm uninstall better-sqlite3" whenever, not urgent.
- Separately noticed: the project already has an unrelated npm peer-dependency conflict (esbuild versions, vite@8.4.4 vs esbuild ^0.25.0) that forces --legacy-peer-deps on any future npm install. Not touched, just flagging.

## NEW, not started: Netflix DRM ("Pardon the interruption", error M7701-1003)
- Confirmed: no Widevine-related code exists anywhere in main.cjs. This is the known Electron limitation: the stock "electron" npm package ships WITHOUT Widevine CDM support (compile-time, not just missing files) because of Google's licensing.
- User agreed to switch to @castlabs/electron-releases (a drop-in Electron fork built WITH Widevine support), which is the standard fix other Electron-based browsers use.
- NOT YET STARTED. Before changing anything: need electron-builder.json from the user to check nothing in the existing release/signing/auto-update pipeline (electron-updater, code signing, NSIS config) breaks when swapping the electron devDependency. User explicitly asked to confirm existing features are unaffected first - do not skip this check.
- Plan once electron-builder.json is seen:
  1. Replace "electron" devDependency with "@castlabs/electron-releases" at a matching major/minor version to 45.8.2 if available (check castLabs' release list - may need web search, this sandbox has no internet in bash but Claude chat can web_search).
  2. Add their widevine-fetch/install postinstall step per castLabs docs (web_search "castlabs electron-releases widevine install" for exact current command, their setup changes between versions).
  3. Confirm electron-builder.json's "electronVersion" / dependency resolution still matches (it usually auto-detects from node_modules/electron's package.json either way).
  4. Rebuild (npm run desktop:build) and have the user actually play something on Netflix, not just launch the app, before considering this done.
  5. Only release as a new version after the user confirms Netflix works AND confirms nothing else broke (existing bookmarks, vault/password import above, Slack panel, reminders, etc. still work) - do a quick smoke pass down this file's older "Known limitations" / "Open / Verify" sections.

# HANDOFF: Peak Browser - password auto-import (in progress, not released)

## State (2026-12-24)
- 4.8.0 published (widget sizes, gradients/shadows). VaultPage.tsx has a manual "Import CSV" button (tested, working, not yet released/built).
- User wants one-click password import like the existing bookmark importer (electron/main.cjs: getKnownBrowserBookmarksFiles, readAndFlattenChromiumBookmarks, peak:detect-browser-bookmarks, peak:read-browser-bookmarks around line 1815-1910). No DPAPI/decryption code exists yet.

## Why this is harder than bookmarks
Chrome/Edge/Brave store passwords in an encrypted SQLite file "Login Data", keyed by an AES key stored in "Local State" that is itself encrypted with Windows DPAPI (CryptUnprotectData). This needs:
1. A way to call Windows DPAPI CryptUnprotectData from Node. No native module is installed; options: (a) add a small native addon, (b) shell out to a short C#/PowerShell helper via System.Security.Cryptography.ProtectedData, (c) an npm package if the user allows installing one. Pick (b) first, it needs no new dependency.
2. A way to read the SQLite "Login Data" file. No sqlite dependency is installed. Options: (a) add better-sqlite3 (native module, needs rebuild for Electron), (b) parse the (simple, fixed schema) file by hand, (c) copy the locked file first (Chrome holds a lock on it while running) then open it.
3. Decrypt each password blob: v10/v11 prefixed values use AES-256-GCM with the key from Local State; older values use DPAPI directly per-row.

## Plan, in order
1. Confirm with user: OK to add "better-sqlite3" as a dependency (simplest, most reliable), vs hand-parsing. Default to better-sqlite3 unless told otherwise.
2. electron/main.cjs: add getKnownBrowserPasswordFiles() (same three browsers, "Login Data" + "Local State" paths, mirroring getKnownBrowserBookmarksFiles).
3. electron/main.cjs: add decryptChromiumPassword(value, aesKey) and a helper to get aesKey from Local State via a spawned PowerShell one-liner using ProtectedData.Unprotect.
4. electron/main.cjs: add ipcMain.handle('peak:detect-browser-passwords') and ('peak:read-browser-passwords', browserId) mirroring the bookmarks handlers; copy the locked db to a temp file before reading.
5. electron/preload.cjs: expose detectBrowserPasswords / readBrowserPasswords (mirror whatever bookmark bridge calls already exist there).
6. VaultPage.tsx (or wherever "Import Bookmarks"-style modal lives): add the same "Detected on this PC" UI for passwords, calling the new IPC, mapping results into VaultItem and reusing the existing dedupe-by (url, username, secret) logic from handleImportCsv.
7. Test with a throwaway Chrome profile/password before using on real data. Never log decrypted passwords.
8. Release as a new version using the Release flow below once working.

# HANDOFF: Peak Browser - 4.8.0 (Published)

## State (2026-12-24)
- 4.7.1 published (Google sign-in fix).
- Released in 4.8.0: src/components/pages/NewTabPage.tsx: widget size switch (Compact/Normal/Large, confirmed looks great) and CSS-only polish (class peak-polish).

## Plan, in order
1. DONE: polish verified.
2. Import passwords from other browsers: CSV export from Chrome/Edge/Brave/Firefox into the existing E2EE Vault, local only. First ask for the Vault component files; do not guess. Never ask the user to paste passwords or the CSV into chat. Remind them to delete the CSV after import.
3. DONE: 4.8.0 released. Item 2 Import CSV added in VaultPage.tsx (not yet tested or released).
4. Still open: confirm installed app shows 4.7.1 in About and What's New; tour guide not checked.

# HANDOFF: Peak Browser (FloresOps) - v4.7.1 (Published)

## Current State - 4.7.1 (published 2026-12-24)
- Fixed Google sign-in "browser may not be secure": electron/main.cjs sends a Firefox user agent on accounts.google.com only (GOOGLE_LOGIN_UA). If Google blocks again, check this first.
- GitHub release 4.7.1 published with notes. Backup taken before build.

## Open / Verify
- Installed app auto-updates to 4.7.1; About and What's New show 4.7.1.
- Tour guide not checked.
- Earlier open items below still apply.


# HANDOFF: Peak Browser (FloresOps) ? v4.7.0 (Published)

## How to help me
- I'm a vibe coder with a weak memory. Give ONE small step per message and wait for confirmation. Never dump numbered lists.
- Exact PowerShell commands and exact file paths only. Short, no fluff (limited free plan).
- Patchers: use `@' ... '@ | node -` stdin. Never two clipboard items or `node -e`.
- Never guess file contents; verify first. CRLF endings, UTF-8 no BOM.
- Never overwrite HANDOFF.md with short notes without asking.
- Kill Peak/Electron before builds: `Get-Process Peak,electron -ErrorAction SilentlyContinue | Stop-Process -Force`
- Verify in the NEW build, not the installed app.

## Commands I actually run
```
cd C:\projects\peak-browser
Get-Process Peak,electron -ErrorAction SilentlyContinue | Stop-Process -Force
npm run lint
npm run build
npx electron . --log-level=3
```

## Release flow
```
npm version X.Y.Z --no-git-tag-version
robocopy "C:\projects\peak-browser" "C:\projects\peak-browser-backup" /MIR /XD node_modules dist release
npm run desktop:build
# verify release\latest.yml
.\publish-release.ps1 -Version X.Y.Z
gh release edit X.Y.Z --repo timothydaveflores-cloud/peak-releases --notes-file release\notes-X.Y.Z.md
```
- Site download button auto-serves latest: https://github.com/timothydaveflores-cloud/peak-releases/releases/latest/download/PeakBrowserSetup.exe (floresops.com needs no edit).

## Current State ? 4.7.0 (published 2026-12-24)
- 4.7.0 assets live: latest.yml, PeakBrowserSetup.exe, PeakBrowserSetup.exe.blockmap (not draft, not prerelease).
- New Tab 3-page carousel: **Home ? Widgets ? Recap** (labeled pills, ?/? keys, GPU-composited translate3d transitions).
- Widgets page: local Calendar (month nav, day select, todo dot), Tasks (per-day checklist), Reminders (date+time, syncs to main).
- Reminders (zero telemetry): stored in `userData/peak-reminders.json`; 10s check timer; native Windows toast using toastXml `duration="long" scenario="reminder"` (stays ~25s, works over fullscreen video, click focuses Peak); `notified` flag prevents repeats; broadcast across windows via `peak:reminders-updated`.
- Windows AppUserModelId set to `com.floresops.peak` (matches electron-builder.json) so toasts display.
- Files touched 4.7.0: electron/main.cjs, electron/preload.cjs, src/components/pages/NewTabPage.tsx.
- Backup: C:\projects\peak-browser-backup.

## Known limitations (by design)
- Reminders only fire while Peak is running (no background daemon; missed ones fire on next launch).
- 10s polling granularity; Focus Assist / DND can still route toast to Action Center only.
- Reminder store is app-wide (not per-profile).

## Open / Verify
- Auto-update 4.6.5 ? 4.7.0 + What's New reads 4.7.0.
- Live 2nd-listener test for Share system audio still pending.
- Backlog: real Recap stats (Top Visited Sites + Quarter/Year toggle + real total Shield blocks), PDF in-browser viewer, automate floresops.com deploys.


# HANDOFF: Peak Browser (FloresOps) ? v4.6.5 (Published)

## How to help me
- I'm a vibe coder with a weak memory. Give ONE small step per message and wait for confirmation. Never dump numbered lists.
- Exact PowerShell commands and exact file paths only. Short, no fluff (limited free plan).
- Patchers: use `@' ... '@ | node -` stdin. Never two clipboard items or `node -e`.
- Never guess file contents; verify first. CRLF endings, UTF-8 no BOM.
- Never overwrite HANDOFF.md with short notes without asking.
- Kill Peak/Electron before builds: `Get-Process Peak,electron -ErrorAction SilentlyContinue | Stop-Process -Force`
- Verify in the NEW build, not the installed app.

## Commands I actually run
```
cd C:\projects\peak-browser
Get-Process Peak,electron -ErrorAction SilentlyContinue | Stop-Process -Force
npm run lint
npm run build
npx electron . --log-level=3
```

## Release flow
```
npm version X.Y.Z --no-git-tag-version
robocopy "C:\projects\peak-browser" "C:\projects\peak-browser-backup" /MIR /XD node_modules dist release
npm run desktop:build
# verify release\latest.yml
.\publish-release.ps1 -Version X.Y.Z
gh release edit X.Y.Z --repo timothydaveflores-cloud/peak-releases --notes-file release\notes-X.Y.Z.md
```
- Site download button auto-serves latest: https://github.com/timothydaveflores-cloud/peak-releases/releases/latest/download/PeakBrowserSetup.exe (no floresops.com edit needed).

## Current State ? 4.6.5 (published 2026-12-24)
- 4.6.5 assets live: latest.yml, PeakBrowserSetup.exe, PeakBrowserSetup.exe.blockmap (not draft, not prerelease).
- 4.6.4: Rail ? Slack icon keeps active channel (preserve panelOverride when clicked host matches override host).
- 4.6.5 fixes:
  - Notion sign-in popups work (added notion.so / notion.com / notion.site to AUTH_POPUP_HOSTS; about:blank popups allowed for any disposition except save-to-disk / other).
  - Windows Security passkey dialog disabled: `disable-features` = WebAuthentication,WebAuthenticationUseNativeWinApi,WebAuthenticationUI,WebAuthenticationConditionalUI (fixed Facebook / Instagram / X sign-in prompts).
  - Socials Web Panel: Clear / Back to Socials works for any live account, not just tab overrides.
  - Slim Web Panel header: account name left; Tab, ? menu, X right. Rail / Mini / Expand, Detach window, Back to Socials moved into ?.
- Files touched 4.6.5: electron/main.cjs, src/components/SocialsDrawer.tsx.
- Backup: C:\projects\peak-browser-backup.

## Open / Verify
- Confirm auto-update 4.6.4 ? 4.6.5 lands and "What's New" reads 4.6.5.
- Live 2nd-listener test for Share system audio still pending.


﻿# Handoff: peak-browser

- **Local path:** C:\projects\peak-browser
- **Releases repo:** timothydaveflores-cloud/peak-releases
- **Current release target:** 4.5.0

## Current State
- 4.5.0 release assets were built and published via publish-release.ps1.
- Local backup copies floresops-index.html and floresops-index.html.bak exist here; source of truth for the website is C:\projects\floresops-main.
- Open issue: "What's New" still displays 4.4.2 in the app.

## Next Steps
- Remove or archive floresops-index.html.bak and commit/verify 4.5.0 changes in electron/main.cjs, src/App.tsx, src/components/BrowserChrome.tsx, and src/components/pages/NewTabPage.tsx.
- Grep src/ and electron/ for 4.4.2 / changelog fallbacks and verify gh release view --repo timothydaveflores-cloud/peak-releases returns 4.5.0.
- Reinstall/relaunch the 4.5.0 build and confirm "What's New" updates.

## 4.6.1 Release Prep
- Native Windows copy/paste fixes in electron/main.cjs and src/components/PageContextMenu.tsx.
- AboutPage.tsx reads version dynamically from __APP_VERSION__ and updater IPC status.
- Pending: build installer, publish 4.6.1 to timothydaveflores-cloud/peak-releases, and verify auto-update + What's New.

commands we run cd C:\projects\peak-browser; Get-Process Peak,electron -ErrorAction SilentlyContinue | Stop-Process -Force; npm run lint; npm run build; npx electron . --log-level=3

Current Handoff & State
Main tab -> Web Panel: Working. Sending Slack to the Web Panel sets panelOverride, opens SocialsDrawer, and defers closing the source tab so the main view hands off to a neighbor tab.

Drawer header & actions: Working. Tab (return to tab), Socials (return to launcher), and Clear (dismiss override) are present, and the earlier gray/black flex-spacer gap above the <webview> is resolved.

Return to tab -> Web Panel -> Mini/Expand/Rail: Working as long as you stay in the override flow.

The Bug
Clicking the Slack icon while in Rail mode triggers the launcher path that clears panelOverride and sets liveAccount to the platform's baseUrl (Slack's workspace picker / "Welcome back" screen) instead of keeping the active channel session.

The Fix
In src\components\SocialsDrawer.tsx (around the Rail platform-icon onClick handler), check if panelOverride?.url already matches the clicked account (for example, same host or Slack URL).

If it matches, keep panelOverride intact and only switch panelSize back to 'mini'; only call onClearPanelOverride?.() when switching to a different platform or URL.

What We're Doing Next
Inspect lines 365–385 of src\components\SocialsDrawer.tsx with your command to confirm the exact onClick guard.

Patch that Rail click handler so Slack stays on the active channel when expanding back out of Rail.

Re-run npx tsc --noEmit and your build/launch loop, then verify Rail -> Slack icon -> Mini.
## 4.6.3 Release & Status
- Version bumped to 4.6.3 (4.6.2 skipped for public release); backup zip created in C:\projects.
- Includes Web Panel tab-to-panel handoff, SocialsDrawer header controls, sticky Slack URL ref, and explicit Switch action.
- Known issue: Clicking the Slack icon while in Rail mode can still redirect to Slack's workspace picker.
- Release artifacts: Windows installer built via npm run desktop:build and published to GitHub Release v4.6.3.
