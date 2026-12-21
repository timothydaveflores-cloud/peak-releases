# HANDOFF: Peak Browser (FloresOps) - version 3.5.0

## Rules for the next LLM
- User is a "vibe coder": numbered step-by-step instructions, exact PowerShell commands, exact file paths. No fluff, save tokens.
- Give complete replacement files (or exact find/replace blocks). Never guess file contents: ask the user to upload any file you have not seen. Files change between LLMs (Claude and Gemini both edit this project), so ALWAYS ask for the current version of any file before editing it.
- User lets the assistant decide design (aim: parity or better vs Arc/Edge/Vivaldi/Brave).
- Tell the user to back up `C:\projects\peak-browser` (without node_modules) before replacing files. Project is NOT a git repo yet.

## Project
- Windows desktop browser. Electron 45 + React 19 + Vite 8 + Tailwind 4 + TypeScript. Folder `C:\projects\peak-browser`. PowerShell 5.1, Node v26 via nvm.
- Test without installer: `npm run build` then `npx electron .`. Build installer: `npm run desktop:build` (output `release\`).
- Files: `electron/main.cjs` (main process, Shield ad-blocker, downloads, permissions, auto-updater), `electron/preload.cjs` (bridge `window.peakDesktop`), `src/App.tsx` (all state), `src/components/BrowserChrome.tsx` (tabs, toolbar, side tabs, menus, bookmarks bar), `src/components/{PageContextMenu,DownloadsBar,CommandPalette,PeakPageBackdrop,SocialsDrawer}.tsx`, `src/components/pages/{NewTab,WebViewport,Bookmarks,Shield,Eco,Vault,Themes,Downloads,History}Page.tsx`, `src/utils/{bookmarks,history,crypto}.ts`, `src/data/defaults.ts`, `src/types/browser.ts`, `src/index.css` (CSS variables `--vesper-*`), `electron-builder.json`, `package.json`.
- Websites render in `<webview>` tags (partitions persist:standard, persist:work, incognito). Idle tabs sleep; active + keep-awake + up to 5 recent awake tabs stay mounted.

## Features done
- Shield v2: downloaded blocklists (Peter Lowe + Hagezi light, cached in userData), popup/popunder guard, cosmetic hiding, YouTube ad skipper (best effort, ads cannot be 100% blocked).
- Performance: debounced profile saves, GPU raster, non-blocking startup, window size/position remembered.
- Tab drag-and-drop reorder; recent tabs stay loaded; accent-line tab style.
- Right-click menu inside web pages (PageContextMenu); right-click menu on bookmarks bar (add current page, open, rename, remove from bar, delete); bar shows up to 40 bookmarks.
- Downloads page (`peak://downloads`, Ctrl+J) + toolbar button with badge + bottom bar.
- Sidebar wallpaper behind side tabs (toggle in Themes & Layout, `theme.sidebarWallpaper`).
- History page (`peak://history`, Ctrl+H): per profile, max 2000 entries, localStorage keys `peak_history_v1_<profile>`, never recorded in Private windows (`src/utils/history.ts`).
- Address bar suggestions now include history matches and support Up/Down arrow selection.
- Command palette: Ctrl+K (when browser chrome has focus) or Ctrl+Shift+K (works even inside a web page; plain Ctrl+K is not stolen from sites). Also in the menu. Searches actions, tabs, pages, bookmarks, history; falls back to Google search.
- Auto-update via electron-updater from GitHub repo `timothydaveflores-cloud/peak-releases`.
- Website floresops.com Download button links to `https://github.com/timothydaveflores-cloud/peak-releases/releases/latest/download/PeakBrowserSetup.exe`.

## Release procedure (every new version)
1. Bump `"version"` in `package.json` (must be higher than the installed one for auto-update to trigger).
2. `npm run desktop:build`. `electron-builder.json` sets `nsis.artifactName` = `PeakBrowserSetup.exe`, so the installer, blockmap and `latest.yml` are named `PeakBrowserSetup.exe`, `PeakBrowserSetup.exe.blockmap`, `latest.yml` in `release\`.
3. GitHub -> peak-releases -> Releases -> new release, tag = version (e.g. `3.5.0`), upload those 3 files, Publish. Website link never changes.
4. Auto-update test: install the previous version, launch it, expect the "Update Ready / Restart Now" dialog (logs in `%LOCALAPPDATA%\peak-browser-updater\`).

## Pending ideas (priority order)
1. `git init` + first commit (undo safety); consider a private GitHub repo for source.
2. Password autofill from the Vault; default download folder / "ask where to save".
3. Tab search and tab hover previews; reader mode; per-site settings (zoom, permissions) page.
4. Code signing (removes Windows SmartScreen "unrecognized app" warning).
5. Extension support (large).

## Known limits
- YouTube ads served inside the video stream cannot always be skipped.
- Windows SmartScreen warns on the unsigned installer (More info -> Run anyway).
