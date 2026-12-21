\# HANDOFF: Peak Browser (FloresOps) - version 3.5.4



\## Rules for the next LLM

\- User is a "vibe coder": numbered step-by-step instructions, exact PowerShell commands, exact file paths. No fluff, save tokens.

\- Never ask user to copy two things at once. Use Notepad (`notepad path` -> copy -> paste -> Ctrl+S -> run).

\- Never guess file contents — inspect current versions from the repo or a fresh `peak-bundle.txt` before editing (`C:\\projects\\peak-browser` is edited by both Claude and Gemini).

\- Git is initialized in `C:\\projects\\peak-browser` on branch `main` (BOM-free `.gitignore` excludes `node\_modules/`, `dist/`, `release/`, `.env`, `apply-\*.mjs`, `peak-bundle\*.txt`, `peak-browser-backup\*`). Undo bad changes with `git checkout -- .`.



\## Project

\- Windows desktop browser. Electron 45 + React 19 + Vite 8 + Tailwind 4 + TypeScript. Folder: `C:\\projects\\peak-browser`. PowerShell 5.1, Node v26 via nvm.

\- Test without installer: `npm run lint`, `npm run build`, then `npx electron .`.

\- Build installer: `npm run desktop:build` -> `release\\PeakBrowserSetup.exe`, `release\\PeakBrowserSetup.exe.blockmap`, `release\\latest.yml`.

\- GitHub Releases repo: `timothydaveflores-cloud/peak-releases` (floresops.com links to `/releases/latest/download/PeakBrowserSetup.exe`).

\- Git history: `59ce436` (3.5.0) -> `413f72f` (HANDOFF 3.5.3) -> `27acc1b` / tag `v3.5.3` -> tag `v3.5.4`.

\- Key files: `electron/main.cjs`, `electron/preload.cjs`, `src/App.tsx`, `src/components/{BrowserChrome,BookmarkImportModal,PageContextMenu,TabSearchModal,ReaderModeOverlay,SettingsModal,DownloadsBar,CommandPalette,PeakPageBackdrop,SocialsDrawer}.tsx`, `src/components/pages/{NewTab,WebViewport,Bookmarks,Shield,Eco,Vault,Themes,Downloads,History,Updates,About,Guide}Page.tsx`, `src/utils/{bookmarks,history,crypto}.ts`, `src/data/defaults.ts`, `src/types/browser.ts`, `src/index.css`, `electron-builder.json`, `vite.config.ts`, `package.json`.



\## Shipped

\- \*\*v3.5.2\*\*: Dynamic `\_\_APP\_VERSION\_\_` + Check for updates on `AboutPage`; Bookmark Import Trimmer fix (stripped root prefixes, searchable dropdown, `<`/`>` arrows, wrap toggle); Bookmarks Bar pinned folders with dropdown + Open all in tabs; fuller right-click menu (Save page, Print, View source, Bookmark, Private link, Copy link text, Copy/Search image, Video PiP/Loop/Save, spelling); tab audio icon + mute toggle + sleep protection; `EcoPage` toggles for \*\*Pause video in hidden tabs\*\* and \*\*Laptop high-performance GPU\*\* (`force\_high\_performance\_gpu`).

\- \*\*v3.5.3\*\*: Per-Site Zoom Memory (`peak\_site\_zoom\_v1`), Quick Tab Search (`Ctrl+Shift+A` + `TabSearchModal.tsx`), Distraction-Free Reader Mode (`Alt+R` + `ReaderModeOverlay.tsx`, plain-text block extractor, Light/Sepia/Dark).

\- \*\*v3.5.4\*\*: Default download folder + \*\*Ask where to save each file\*\* (`peak-download-settings.json`), Per-Site Zoom Manager inside `SettingsModal.tsx` (Menu `•••` → \*\*Downloads \& Site Zoom\*\*), Tab Hover Preview cards in `BrowserChrome.tsx`.



\## Pending Backlog (v3.5.5+)

1\. Optional private GitHub source backup repo (`peak-browser-src`).

2\. Vault password autofill.

3\. Per-site permissions panel inside `SettingsModal.tsx`.

4\. Windows code signing (removes SmartScreen warning).

5\. Extension support (partial MV3 unpacked extensions).

6\. Android `.apk` build sync (`/android/` + `.github/workflows/build-android.yml`).

