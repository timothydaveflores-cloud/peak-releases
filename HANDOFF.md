# Handoff: peak-browser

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
