# HANDOFF: Peak Browser (FloresOps) - version 3.5.8

## Rules for the next LLM
- User is a "vibe coder": numbered step-by-step instructions, exact PowerShell commands, exact file paths. No fluff, save tokens.
- NEVER ask the user to hold two things on the clipboard at once. Use the Notepad workflow for patcher scripts: `notepad "C:\projects\peak-browser\apply-v35x.mjs"` -> Copy -> `Ctrl+V` -> `Ctrl+S` -> close Notepad -> `node .\apply-v35x.mjs`.
- NEVER guess file contents - inspect the actual source before editing.
- Always test embedded `executeJavaScript` template strings by evaluating the final runtime string (`eval('`' + rawTemplate + '`')` + `new Function(...)`) so escaped newlines/regexes never slip through.
- Preserve existing line endings (CRLF on Windows) and use BOM-free UTF-8 when writing config files in PowerShell 5.1.
- Backup command (no `node_modules`/`dist`/`release`): `robocopy "C:\projects\peak-browser" "C:\projects\peak-browser-backup" /E /XD node_modules dist release`.

## Project
- Windows desktop browser. Electron 45 + React 19 + Vite 8 + Tailwind 4 + TypeScript.
- Folder: `C:\projects\peak-browser` (PowerShell 5.1, Node v26 via nvm).
- Test: `npm run lint`, `npm run build`, then `npx electron .`.
- Build installer: `npm run desktop:build` (NOT `npm run dist`) -> `release\PeakBrowserSetup.exe`, `release\PeakBrowserSetup.exe.blockmap`, `release\latest.yml`.
- GitHub Releases repo: `timothydaveflores-cloud/peak-releases`.
- Note: `origin` remote is currently unset locally; source commits live on `main`.
- Note: `net_error -101` (`ERR_CONNECTION_RESET`) lines in Electron console are harmless Chromium/tracker-block background noise.
- Note: Windows `wc.print({})` print dialog shows "This app doesn't support print preview" by design in Electron; Print / Microsoft Print to PDF still works.

## Completed Releases (branch: `main`)
- **v3.5.6** - Site Passport, per-site permissions, Vault autofill/save prompt, Forget This Site, `vite.config.ts` `import.meta.dirname`.
- **v3.5.7** (`8815b89`, release assets updated) - Home Tools, Home Page setting + Home button, Screenshot actions, right-click Fill from Peak Vault, Tour/Guide updates, plus `PEAK_BLOCK_HOVERCARD_NAV` guard in `electron/main.cjs`.
- **v3.5.8** - `navigationHistory` for context menu back/forward, save-only PNG screenshot flow (removed flaky Copy screenshot / `clipboard.writeImage`), persisted 12h/24h World Time toggle.

## Out of Scope (for now)
- Windows code signing, MV3 extension support, Android `.apk` build.