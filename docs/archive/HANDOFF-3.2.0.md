# Peak Browser — LLM / Developer Handoff (v3.2.0 + Android v1.0.0)

Last updated: 2026-12-20

## 1. Project Overview
- **Product:** **Peak — Browser by FloresOps** (rebranded from initial draft "Vesper"; internal CSS tokens `--vesper-*` and legacy `localStorage` fallback keys are kept intentionally for zero-regression compatibility).
- **Owner:** Timothy Dave Flores (`support@floresops.com`, GCash `09683968990`).
- **Targets:**
  1. **Installable Web / PWA** (Vite + React + TypeScript + Tailwind CSS v4 + `vite-plugin-pwa`).
  2. **$0 Native Windows Desktop Browser (`.exe`)** via **Electron** + **electron-builder** (`npm run desktop:build` → `release/Peak Setup 3.2.0.exe`). Host on **GitHub Releases** (Cloudflare Pages has a **25 MB** max per-file limit).
  3. **$0 Native Android Browser (`.apk`)** in `/android/` (native Kotlin + Android WebView, built free via `.github/workflows/build-android.yml` or Android Studio — see `/ANDROID-BUILD.md`).
- **Important AI Studio / Deployment Constraints:**
  - User builds locally on Windows (`C:\projects\peak-browser`) with **Node.js `v26.15.1`**.
  - On Windows, install dependencies with **`npm install --legacy-peer-deps`** and **`npm install -D electron electron-builder --legacy-peer-deps`**.
  - Do **NOT** install `electron` or `electron-builder` inside the AI Studio cloud container.
  - Do **NOT** remove the `copy-unbundled-src-assets` Vite plugin in `vite.config.ts`.
  - Do **NOT** rename `metadata.json` (`"name": "Vesper Browser"` — platform constraint).
  - User prefers short, plain-language, honest, zero-gimmick responses and copy-paste PowerShell commands (one per line).

## 2. Current Real Feature Set (v3.1.0 — Zero Gimmicks)
1. **Native Desktop Browsing, Default Browser & Multi-Window (`electron/main.cjs`, `electron/installer.nsh`, `WebViewport.tsx`, `SplitViewPane.tsx`)**
   - Hardened Electron `<webview>` with isolated partitions (`persist:standard`, `persist:work`, `incognito`).
   - **Windows Default Browser Registration (v3.1.0):** `electron/installer.nsh` (included by `electron-builder.json`) registers `PeakBrowser` under `HKCU\Software\Clients\StartMenuInternet`, `Capabilities` (`http`, `https`, `.htm`, `.html`), `RegisteredApplications`, `PeakHTML` ProgID, and `OpenWithProgids`, refreshing the shell via `SHChangeNotify`. Launch/second-instance argv parser opens external HTTP/HTTPS links in a new Peak tab; **Support & Legal** includes a live default-browser status check and **Open Default Apps** button (`ms-settings:defaultapps`).
   - **True Multi-Window & Multi-Monitor Profiles (v3.0.0):** Open simultaneous **Standard**, **Work**, and **Private** windows (`Ctrl+N`, `Ctrl+Shift+N`, or Menu `•••` → `Open Work / Standard in new window`), or right-click any tab → **Move tab to new window**. Each window tracks its own permissions, downloads, and `target=_blank` links (`getOwnerWindow`). Closing one window only clears pending permissions owned by that window.
   - **Conflict-Free Per-Profile Storage (v3.0.0):** Split into `peak_profile_standard_v1` and `peak_profile_work_v1` (with one-time migration from `peak_profiles_v1` / `vesper_profiles_v2`) plus live `storage`-event sync so Work on monitor 2 and Standard on monitor 1 never overwrite each other's tabs. Detached single-tab windows (`?detached=1`) never overwrite primary window tabs.
   - **Bulk & Per-Tab Keep Awake / Sleep Policy (v3.1.0):** Default tabs unmount when inactive (**0 background RAM**). Setting a tab to **Keep awake** mounts its `<WebViewport>` live in the background (`hidden`). Action-oriented right-click labels/icons (`Sun` + `Keep tab awake (never sleep)` ↔ `Moon` + `Allow tab to sleep (default)`), **Unsplit view** in tab menu, **Wake All** in leaf popover, and checkbox multi-select bulk actions (**Sleep selected**, **Wake selected**, **Keep awake**, **Allow sleep**, **Keep all live**, **Auto-sleep all**) in **Tabs & Sleep**.
   - Persistent `<webview>` keyed by `${tabId}-${partition}-${reloadKey}` (never `url`!) syncing live URL, title, and favicons via IPC/events without reloading.
   - `SplitViewPane` renders native `<webview>` on Electron so any two real sites (e.g. YouTube + Facebook) split side-by-side without `X-Frame-Options` errors.
   - `target=_blank` opens inside new Peak tabs in the **owning window** (`peak:open-new-tab`).
   - Stale PWA Service Worker neutralized on Electron (`127.0.0.1:47832`) so `.exe` updates always load fresh bundled UI without wiping `localStorage` or webview logins.
   - **Real Site Permission Security (v2.8.0):** Explicit `setPermissionRequestHandler` + `setPermissionCheckHandler` on all 3 partitions. Blocks **Camera, Microphone, Screen Share, Location, and Notifications** by default and pops an in-app `PermissionPrompt`. Auto-denies `usb`, `hid`, `serial`, `midi`, `midiSysex`, and `openExternal`. Manage/revoke anytime under **Shield → Site Permissions**.
   - **Live Downloads Bar (v2.9.0):** Real `session.on('will-download')` progress, Cancel, Open, and Show in Folder (validated server-side via `downloadRegistry`).
   - **Find in Page & Zoom (v2.9.0):** `Ctrl+F` (`findInPage`/`stopFindInPage` with match count) and `Ctrl+`/`-`/`0` (`setZoomFactor`, 50%–250% with toolbar reset badge).
2. **Real Peak Shield & Encrypted DNS (`electron/main.cjs`, `ShieldPage.tsx`, `Popovers.tsx`)**
   - 28-domain network-level ad & tracker blocklist (`webRequest.onBeforeRequest`, camelCase `types: ['script', 'image', 'subFrame', 'xhr', 'ping']`, never blocks `mainFrame`).
   - **Real live blocked count** pushed from Electron to UI via throttled `peak:blocked-count-updated` IPC (zero polling, zero fake hash math).
   - **Custom Domain Block / Allow Rules** enforced directly inside `onBeforeRequest` (allowlist takes precedence over blocklist and also pauses YouTube skipper on `youtube.com`).
   - **Site Permissions manager** for saved Camera, Mic, Screen Share, Location, and Notification rules (toggle Allow/Block or remove to ask again).
   - **Smart Cache & Cookies Cleaner (v2.9.0):** Real disk cache size (`session.getCacheSize()`), **Clear Cache Only (keeps ALL logins)**, **Clear Cookies for One Site Only**, and 2-click **Wipe Logins** (current profile only).
   - **YouTube Ad Hiding & Auto-Skipper** (toggleable; seeks once per ad video + 2.5s safety fallback restoring opacity/audio/speed so videos never stall).
   - **Real Encrypted DNS (Cloudflare DoH)** toggle via `app.configureHostResolver({ secureDnsMode: 'secure', secureDnsServers: ['https://cloudflare-dns.com/dns-query'] })`.
   - Honest note: **Peak does NOT have a built-in VPN** (the old simulated VPN was completely removed in v2.6.0).
3. **LastPass-Style Encrypted Vault (`src/utils/crypto.ts`, `VaultPage.tsx`)**
   - **Real v2 Dual-Wrapped Envelope** (`AES-GCM 256-bit` + `PBKDF2-SHA-256`, 120k rounds): a random 256-bit DEK encrypts entries and is wrapped independently by both:
     1. **Master Passphrase**, and
     2. **Downloadable Recovery Key** (`PEAK-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`, 160-bit CSPRNG, exported as `peak-recovery-key.txt`).
   - Backward-compatible with legacy `v1` envelopes (auto-upgrades cleanly on edit or Recovery Key generation).
   - **Forgot passphrase?** flow on Locked screen unlocks with pasted/uploaded `peak-recovery-key.txt` and prompts immediately to set a new Master Passphrase.
   - **Unbiased CSPRNG Password Generator** (length 8–48, uppercase/lowercase/numbers/symbols, one-click fill & copy).
   - **Login records** (default `Credential`), Private Notes, Recovery Keys, **Edit inline**, **Search & Category filter**, **Quick-copy user & password**, **Open site in new tab**, **Auto-lock timer** (5 / 15 / 30 min / Off, persisted in `peak_vault_autolock_min_v1`), **Change Passphrase**, **Rotate Recovery Key**, **Export/Import Encrypted JSON**.
   - Note: Plaintext entries & DEK exist strictly in React memory while unlocked. No server/email recovery (requires paid server and breaks zero-knowledge privacy).
4. **Bookmarks, Profiles, Tabs, Split View & Socials Hub**
   - Clean start (`EMPTY_BOOKMARKS = []`), auto-pin new bookmarks (`pinnedToBar: true`), auto-sort & deduplicate, live site favicons.
   - Standard / Work / memory-only Private profiles (`clearPrivateSession` IPC wipes `incognito` partition on exit).
   - Horizontal / Vertical tab layouts, **Chrome-style right-click Tab Context Menu (v2.9.0)** (`Duplicate tab`, `Split view with…` any open tab, `Pin`, `Sleep/Wake`, color dots, `Reopen closed tab` `Ctrl+Shift+T`, `Close`), Simple Mode, **Tabs & Sleep** with **live OS RAM usage (`app.getAppMetrics()`)**.
   - **Socials Hub Mini View** (`SocialsDrawer.tsx`): defaults to Mobile (`m.youtube.com`, `m.facebook.com`, Android UA) with **Mobile / Desktop** toggle widening drawer cleanly + Local Drafts scratchpad.
5. **Themes & High-Contrast Wallpapers Across All Peak Pages (`PeakPageBackdrop.tsx`, `ThemesPage.tsx`, `NewTabPage.tsx`)**
   - Wallpapers apply across **New Tab AND every Peak internal page** (`peak://bookmarks`, `peak://shield`, `peak://eco`, `peak://vault`, `peak://themes`, `peak://guide`, `peak://about`) — never behind external websites.
   - Custom background upload (auto-resizes JPG/PNG/WebP to max 1920×1080 JPEG Data URL @ 0.82 quality) + **Background Softness** slider (`0%–70%`).
   - **Auto-contrast & readable frosted sheets (v2.8.0):** New Tab switches scrim and hero text polarity automatically on dark wallpapers (**Obsidian Night** or dark custom uploads via 24×24 canvas luminance). All other Peak pages render inside a frosted glass reading sheet (`[data-peak-sheet="true"]` in `src/index.css`) so every font stays crisp in both Light and Dark mode.
6. **PWA & Brand Assets (`/public/`)**
   - Custom Peak icon: `peak-icon.ico` (6 sizes 16–256px), `pwa-512x512.png`, `pwa-192x192.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`, `installer-sidebar.bmp` (164×314 BMP3 `#1D0E5F`), `installer-header.bmp` (150×57 BMP3). Source JPG: `/src/assets/images/peak_logo_clean_1797756347459.jpg`.

## 3. Key Architecture Files
- `/electron/installer.nsh` — NSIS custom install/uninstall macros registering Peak Browser in Windows 10/11 Default Apps (`HKCU`).
- `/electron/main.cjs` — Static server, SW neutralization, argv HTTP/HTTPS URL handling, Default Browser IPCs (`peak:is-default-browser`, `peak:open-default-apps-settings`), multi-window registry (`windows` Set, `getOwnerWindow`, `peak:open-new-window`, `peak:get-window-count`), Shield request blocker (blocklist + custom allow/block rules + live push IPC broadcast), DoH `app.configureHostResolver`, YouTube CSS/skipper (2.5s timeout), explicit per-window `setPermissionRequestHandler` / `setPermissionCheckHandler`, per-window `will-download`, window & webview hardening.
- `/electron/preload.cjs` — `window.peakDesktop`: `isElectron`, `syncShieldConfig`, `getBlockedCount`, `onBlockedCountUpdated`, `clearPrivateSession`, `openExternal`, `onOpenNewTab`, `syncSitePermissions`, `onPermissionRequest`, `onPermissionExpired`, `respondToPermission`, `getMemoryMetrics`, `getCacheSize`, `clearCacheOnly`, `clearSiteData`, `clearAllSiteData`, `onDownloadUpdated`, `cancelDownload`, `showDownloadInFolder`, `openDownload`, `openNewWindow`, `getWindowCount`, `isDefaultBrowser`, `openDefaultAppsSettings`.
- `/electron-builder.json` — NSIS Windows x64 installer config (`productName: "Peak"`, `appId: "com.floresops.peak"`, `"include": "electron/installer.nsh"`).
- `/floresops-index.html` — Updated `floresops.com` homepage featuring Peak Browser as the 5th live product (`3+2` grid) with `/downloads/PeakBrowserSetup.exe` link and updated Support/Privacy/Terms modals.
- `/src/types/browser.ts` — Shared TS types (`BrowserTab.keepAwake`, `ShieldSettings`, `SitePermissionRule`, `PendingPermissionRequest`, `EncryptedEnvelope` v1|v2, `WrappedDekSlot`, `PeakDesktopBridge`, etc.).
- `/src/data/defaults.ts` — Defaults, `INTERNAL_PAGES`, `WALLPAPERS`, `THEME_PALETTES`, `EMPTY_BOOKMARKS`.
- `/src/utils/crypto.ts` — Web Crypto `AES-GCM 256-bit`, `PBKDF2-SHA-256` (120k rounds), dual-wrapped DEK, Recovery Key generator/normalizer, CSPRNG password generator, legacy v1 compatibility.
- `/src/App.tsx` — Central state, URL launch params (`?profile=...&url=...&private=1&detached=1`), per-profile `localStorage` (`peak_profile_standard_v1`, `peak_profile_work_v1`) + live cross-window `storage` sync, `vesper_vault_envelope_v1`, `peak_vault_autolock_min_v1`, `handleToggleTabKeepAwake` + background live mounting for `keepAwake` tabs, `handleNewWindow`/`handleOpenProfileWindow`/`handleNewPrivateWindow`/`handleMoveTabToNewWindow`, keyboard shortcuts (`Ctrl+N`, `Ctrl+Shift+N`, `Ctrl+L/T/W/F`, `Ctrl+Shift+T/P/S/B`, `Ctrl+`+`/`-`/`0`).
- `/src/components/DownloadsBar.tsx` — Compact bottom downloads bar (progress, Cancel, Open, Show in Folder).
- `/src/components/FindInPageBar.tsx` — Floating `Ctrl+F` find bar with match counts and prev/next.
- `/src/components/PermissionPrompt.tsx` — Non-blocking in-app permission prompt (`Always block` / `Always allow` / `Block this time` / `Allow this time`).
- `/src/components/PeakPageBackdrop.tsx` — Shared wallpaper backdrop, dark-photo luminance detector, and `newtab` vs `sheet` framing.
- `/src/components/BrowserChrome.tsx` — Tabs (`Sun` badge for Never Sleep, `Moon` for Sleeping) + Chrome-style right-click tab context menu (Duplicate, Move to new window, Split with…, Pin, Auto-sleep / Never sleep, Sleep now, Group, Reopen, Close), omnibox + zoom reset pill, Shield/Eco popovers, Split, Side tabs, Bookmarks bar toggle, Socials, `...` menu (Profile windows, New window, Private window, Find, Reopen, Zoom).
- `/src/components/SplitViewPane.tsx` — Native Electron `<webview>` side-by-side split pane (iframe fallback on web).
- `/src/components/pages/VaultPage.tsx` — Full LastPass-style local encrypted vault UI.
- `/src/components/pages/ShieldPage.tsx` — Real ad blocker, YouTube skipper toggle, Cloudflare DoH toggle, custom domain rules, **Site Permissions**, **Cache & Cookies Cleaner**.
- `/src/components/pages/NewTabPage.tsx` — Polarity-aware wallpaper contrast, frosted clock & greeting, Google search, real stats row, up to 12 Pinned Sites.
- `/src/components/pages/ThemesPage.tsx` — Color mode, palette, Peak pages wallpaper + upload + softness slider, layout, density, corners, Simple Mode.
- `/src/components/pages/EcoPage.tsx` — **Tabs & Sleep** manager (per-tab **Auto-sleep / Never sleep** toggle + live Electron OS RAM breakdown via `app.getAppMetrics()`).
- `/src/components/pages/GuidePage.tsx` — Updated **v3.1.0 User Guide** covering Windows Default Browser setup, bulk/per-tab sleep controls, Unsplit view, multi-window profiles, live RAM, right-click tabs, Shield/permissions/cache cleaner, Vault recovery, wallpapers, and OS-aware shortcuts.
- `/src/components/pages/AboutPage.tsx` — `v3.1.0`, Windows Default Browser status & **Open Default Apps** button, PWA install, Support (`support@floresops.com`), GCash (`09683968990`), Terms, Privacy, Backup & Reset.

## 4. Version History
- **v1.0.0–v2.2.0:** PWA + Electron `.exe`; `WebRequestFilter` camelCase fix; Socials Mini View; custom Peak icon & NSIS BMPs; YouTube ad CSS/skipper.
- **v2.3.0–v2.5.1:** Disabled stale Workbox SW in Electron; clean zero-filler bookmarks; auto-focus URL box; custom wallpaper upload; live `<webview>` URL/title/favicon sync; responsive Mobile/Desktop Socials Mini View; right-click Tab Groups; frosted clock; YouTube skipper 2.5s timeout; internal links open in new tab.
- **v2.6.0:** **Zero Gimmicks pass** — removed simulated VPN & Power Lab (888 lines); replaced fake blocked-count math & dead Shield toggles with real Electron blocked-count push IPC, real custom domain rules, YouTube skipper toggle, and real Cloudflare DoH; renamed Eco to **Tabs & Sleep**.
- **v2.7.0:** Upgraded **Encrypted Vault** into a local LastPass-style manager (v2 dual-wrapped DEK, downloadable `peak-recovery-key.txt` + Forgot Passphrase recovery flow, CSPRNG password generator, edit/search/filter logins, quick-copy user/password, auto-lock timer); fixed **Obsidian Night** contrast on New Tab.
- **v2.8.0:** Fixed Electron permission auto-allow security hole (`setPermissionRequestHandler` / `setPermissionCheckHandler` + `PermissionPrompt` + **Shield → Site Permissions**); extended wallpapers across all Peak internal pages (`PeakPageBackdrop` + frosted readable sheet).
- **v2.9.0:** Added live OS RAM usage (`app.getAppMetrics()`) in **Tabs & Sleep**; smart **Cache & Cookies Cleaner** in **Shield** (cache-only keeping logins, single-site cookie clear, 2-click full wipe); Chrome-style right-click tab context menu (**Duplicate tab**, **Split view with…** chosen tab, Pin, Sleep, Group, Reopen closed tab `Ctrl+Shift+T`, Close); native `<webview>` in `SplitViewPane`; **Find in page (`Ctrl+F`)**, **Zoom (`Ctrl+`/`-`/`0`)**, and real **Downloads bar** (`will-download`).
- **v3.0.0:** **Multi-window & multi-monitor profiles** (simultaneous Standard, Work, and Private OS windows, `Ctrl+N` / `Ctrl+Shift+N`, right-click **Move tab to new window**, per-window permission/download/new-tab routing, conflict-free per-profile `localStorage` keys + live cross-window sync); **per-tab Sleep / Never-sleep (Live) override** keeping chosen tabs mounted in the background while default tabs sleep at 0 RAM; updated **User Guide (`peak://guide`)** and Tour for all v3.0.0 features.
- **v3.1.0:** **Windows Default Browser registration** (`electron/installer.nsh`, `ms-settings:defaultapps` button in **Support & Legal**, argv URL launch handling); fixed confusing right-click tab Sleep/Sun icons with action-oriented labels; added **Unsplit view** directly in tab context menu; added **bulk/multi-select Sleep, Wake & Keep-awake controller** in **Tabs & Sleep** + **Wake all** in leaf popover; generated updated **`/floresops-index.html`** adding Peak Browser as FloresOps' 5th live product.
- **v3.1.1 + Android v1.0.0:** Fixed Electron `User-Agent` (strips `Electron/...` token across all sessions) and allowed secure OAuth/login popups (`action: 'allow'` preserving `window.opener` for Google Sign-In / AI Studio while keeping normal links opening in new Peak tabs); clarified `floresops-index.html` button text to **Download for Windows (.exe)**; built native **`/android/`** Kotlin WebView Peak Browser (Shield ad blocker, sleeping tabs, runtime camera/mic/location prompts, SSL safety, bookmarks, downloads, desktop mode, dark/light theme) plus free **GitHub Actions** APK workflow (`.github/workflows/build-android.yml`) and `/ANDROID-BUILD.md`.
- **v3.2.0 (current):** Added **4 Signature Full Themes** (`cream-olive`, `honey-cerulean-mist`, `cyberpunk`, `maroon-beige`) transforming full canvas, chrome, surface, border, text, and accent tokens (with light/dark variants + tri-color swatch cards in `ThemesPage`); added **Bookmark Import & Trimmer** (`BookmarkImportModal.tsx`, `parseBookmarksHtml`, `mapFolderToCategory`, plus safe read-only Edge/Chrome/Brave auto-detect IPCs `peak:detect-browser-bookmarks` & `peak:read-browser-bookmarks`) with folder filtering, search, duplicate auto-unchecking, category mapping, and optional top-8 bar pinning.

## 5. Recommended Next Steps (Backlog)
- **Vault Auto-Fill (Desktop `.exe`):** Inject optional save/fill prompt into Electron `<webview>` when a URL matches a saved Login while Vault is unlocked.
- **Polish:** Command Palette (`Ctrl+K`), drag-to-reorder tabs, tab mute.
- **Distribution:** Real auto-updater (`electron-updater`) once hosted on GitHub Releases / Cloudflare (`peak.floresops.com`).
- **License:** Currently private / all-rights-reserved freeware (no `LICENSE` file). Open-source later only if desired.
