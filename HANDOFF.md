\# HANDOFF: Peak Browser (FloresOps) - version 3.5.3



\## Rules for the next LLM

\- User is a "vibe coder": numbered step-by-step instructions, exact PowerShell commands, exact file paths. No fluff, save tokens.

\- Never ask user to copy two things at once (e.g., script + PowerShell command). Use Notepad (`notepad path` -> copy -> paste -> Ctrl+S -> run).

\- Never guess file contents — inspect current versions from the repo or a fresh `peak-bundle.txt` before editing (`C:\\projects\\peak-browser` is edited by both Claude and Gemini).

\- Git is initialized in `C:\\projects\\peak-browser` on branch `main` (BOM-free `.gitignore` excludes `node\_modules/`, `dist/`, `release/`, `.env`, `apply-\*.mjs`, `peak-bundle\*.txt`, `peak-browser-backup\*`). Use `robocopy "C:\\projects\\peak-browser" "C:\\projects\\peak-browser-backup-X.Y.Z" /E /XD node\_modules dist release` for folder backups.



\## Project

\- Windows desktop browser. Electron 45 + React 19 + Vite 8 + Tailwind 4 + TypeScript. Folder: `C:\\projects\\peak-browser`. PowerShell 5.1, Node v26 via nvm.

\- Test without installer: `npm run lint`, `npm run build`, then `npx electron .`.

\- Build installer: `npm run desktop:build` -> `release\\PeakBrowserSetup.exe`, `release\\PeakBrowserSetup.exe.blockmap`, `release\\latest.yml`.

\- GitHub Releases repo: `timothydaveflores-cloud/peak-releases` (floresops.com links to `/releases/latest/download/PeakBrowserSetup.exe`).

\- Current git tags: `v3.5.3` (previous commit `59ce436` = `Peak 3.5.0`).

\- Note: `C:\\Users\\timot\\AppData\\Local\\Programs\\Peak\\.git` stray folder has been deleted.

\- Key files: `electron/main.cjs`, `electron/preload.cjs`, `src/App.tsx`, `src/components/{BrowserChrome,BookmarkImportModal,PageContextMenu,TabSearchModal,ReaderModeOverlay,DownloadsBar,CommandPalette,PeakPageBackdrop,SocialsDrawer}.tsx`, `src/components/pages/{NewTab,WebViewport,Bookmarks,Shield,Eco,Vault,Themes,Downloads,History,Updates,About,Guide}Page.tsx`, `src/utils/{bookmarks,history,crypto}.ts`, `src/data/defaults.ts`, `src/types/browser.ts`, `src/index.css`, `electron-builder.json`, `vite.config.ts`, `package.json`.



\## Shipped in v3.5.2 (published)

\- Dynamic `\_\_APP\_VERSION\_\_` in `vite.config.ts` from `package.json`; `AboutPage.tsx` \& `GuidePage.tsx` read `getUpdateStatus().currentVersion` (fallback `\_\_APP\_VERSION\_\_`). Added \*\*Check for updates\*\* button on `AboutPage.tsx`.

\- Fixed `BookmarkImportModal.tsx`: strips redundant root prefixes (`Favorites bar /`, `Bookmarks bar /`, etc.), adds searchable folder input + `<select>` dropdown + `<`/`>` scroll arrows + \*\*Show all\*\* wrap toggle.

\- Bookmarks Bar (`BrowserChrome.tsx`, `BookmarksPage.tsx`, `types/browser.ts`, `App.tsx`): visible scrollbar, empty hint, and \*\*pinned folders\*\* (`pinnedFolders?: BookmarkCategory\[]`) with fixed dropdown + \*\*Open all in tabs\*\*.

\- Fuller page right-click menu (`PageContextMenu.tsx`, `electron/main.cjs`, `electron/preload.cjs`): Save page as, Print, View page source (isolated child window), Bookmark this page, Open link in private window, Copy link text, Copy image, Search image with Google, Video PiP / Loop / Save video, spelling suggestions + add to dictionary.

\- Tab audio indicator icon + one-click mute toggle (`BrowserChrome.tsx`, `App.tsx`, `WebViewport.tsx`); audible tabs protected from auto-sleep, bulk sleep, and `mountedWebTabs` eviction.

\- Optional toggles in `EcoPage.tsx`: \*\*Pause video in hidden tabs\*\* (`eco.pauseHiddenVideos`) and \*\*Laptop high-performance GPU\*\* (`peak-gpu-settings.json` -> `force\_high\_performance\_gpu`, restart required).



\## Shipped in v3.5.3 (publishing / published)

\- \*\*Per-Site Zoom Memory\*\* (`src/App.tsx`): saves zoom per hostname in `localStorage` (`peak\_site\_zoom\_v1`).

\- \*\*Quick Tab Search\*\* (`src/components/TabSearchModal.tsx`, `Ctrl+Shift+A` forwarded in `electron/main.cjs` + search button in tab bar): search tabs, inline mute/close.

\- \*\*Distraction-Free Reader Mode\*\* (`src/components/ReaderModeOverlay.tsx`, `Alt+R` + book icon in address bar): safe plain-text block extractor (no HTML injection), Light / Sepia / Dark paper themes, font size controls (`peak\_reader\_prefs\_v1`), reading time \& word count.



\## Pending Backlog (v3.5.4+)

1\. Optional private GitHub source backup repo (`peak-browser-src`).

2\. Default download folder + "Ask where to save each file" toggle.

3\. Per-site settings panel (manage saved zoom levels + permissions per domain).

4\. Vault password autofill.

5\. Tab hover previews.

6\. Windows code signing (removes SmartScreen warning).

7\. Extension support (partial MV3 unpacked extensions).

8\. Android `.apk` build sync (`/android/` + `.github/workflows/build-android.yml`).

