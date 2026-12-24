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
