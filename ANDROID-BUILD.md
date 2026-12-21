# Build Peak Browser for Android (`.apk` — Free)

The **`android/`** folder is a real, native **Kotlin + Android WebView** browser built for Android phones & tablets (Android 7.0+ / API 24+).

## What's included in v1.0.0
- Opens **every website natively** (YouTube, Google, Facebook, etc. — zero iframe blocking)
- **Real Peak Shield ad & tracker blocking** (`WebViewClient.shouldInterceptRequest`) + YouTube mobile ad skipper & live blocked counter
- **Sleeping background tabs** (inactive tabs unload to save phone RAM, or toggle **Keep tab awake** per tab)
- **Camera, Microphone & Location permission prompts** (blocked until you allow in Peak + Android OS)
- **SSL certificate safety** (never ignores invalid certificates)
- **Bookmarks** saved locally, **Desktop site toggle**, **Pull-to-refresh**, **Downloads** via Android Download Manager, **Fullscreen video**, **Share link**, **Dark/Light mode**, and **Clear Cache Only (keeps logins)**
- Registers as an **Android Default Browser** candidate for `http` / `https` links

## Option 1 — Easiest (No Android Studio Needed, Free via GitHub Actions)
1. Push this project to **GitHub**.
2. Open your repo on GitHub → click the **Actions** tab → click **Build Peak Browser Android APK** → **Run workflow**.
3. Wait ~2–3 minutes. Open the finished run and download **`PeakBrowser-Android-APK`** (unzip it to get `app-debug.apk`).
4. Rename it to `PeakBrowser.apk`, upload it to **GitHub Releases**, and install it on your Android phone (allow "Install unknown apps" once).

## Option 2 — Build locally with Android Studio (Free)
1. Install **Android Studio** (free).
2. Click **Open** and select the **`android`** folder inside this project.
3. Let Gradle sync, then go to **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Your installable APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Hosting note (`floresops.com`)
Cloudflare Pages limits single files to **25 MB**, so host **both** `PeakBrowserSetup.exe` (Windows, ~75–120 MB) and `PeakBrowser.apk` (Android) on **GitHub Releases** (free, up to 2 GB per file) and link them from `floresops.com`.
