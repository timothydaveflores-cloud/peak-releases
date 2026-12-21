# Peak Browser 3.4.1 Handoff

- **Version:** 3.4.1 (bumped from 3.4.0; prior baseline 3.3.0)
- **Release Target:** `https://github.com/timothydaveflores-cloud/peak-releases/releases` (keep `3.4.0` unchanged; publish `3.4.1` with `latest.yml`, `Peak Setup 3.4.1.exe`, and `Peak Setup 3.4.1.exe.blockmap`)
- **Workspace:** `C:\projects\peak-browser` (Windows PowerShell 5.1, Node `v26.15.1` via `nvm`, Electron + React/Vite)

## Changes in 3.4.0 / 3.4.1
- Wired `electron-updater` in `electron/main.cjs` via `initAutoUpdater` (guarded by `app.isPackaged`, `autoDownload = true`, `error` logging, `update-downloaded` dialog with `quitAndInstall()`, and `checkForUpdates()` after `createMainWindow`).
- Updated `electron-builder.json` `publish` to GitHub repo `timothydaveflores-cloud/peak-releases`.
- Replaced the `Clear draft` button glyph in `src/components/SocialsDrawer.tsx` with `&times;` to avoid encoding/mojibake issues.
- Bumped `package.json` version to `3.4.1` and rebuilt Windows NSIS artifacts in `release/`.

## Verification
- `npm run build` (`vite build`): passed on Node `v26.15.1`
- `node --check electron\main.cjs`: passed
- `npm run desktop:build`: passed (`release\Peak Setup 3.4.1.exe`, `release\Peak Setup 3.4.1.exe.blockmap`, `release\latest.yml`)
- Installed `%LOCALAPPDATA%\Programs\Peak\Peak.exe`: verified version `3.4.1.0`
- Installed `%LOCALAPPDATA%\Programs\Peak\resources\app-update.yml`: verified `owner: timothydaveflores-cloud`, `repo: peak-releases`, `provider: github`, `updaterCacheDirName: peak-browser-updater`

## Remaining / Next Steps
- Publish `3.4.1` assets on GitHub (`timothydaveflores-cloud/peak-releases`) and verify `SocialsDrawer` renders `×` for `Clear draft`.
- Run end-to-end auto-update test by bumping to `3.4.2`, building/publishing `3.4.2`, and launching `3.4.1` to confirm the **Update Ready / Restart Now** dialog (check `%LOCALAPPDATA%\peak-browser-updater\` if no prompt appears).
- Note: `C:\projects\peak-browser` is not yet initialized as a Git repository.
