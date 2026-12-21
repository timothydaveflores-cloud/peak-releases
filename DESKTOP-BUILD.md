# Build Peak Browser Desktop Installer (Windows `.exe` — Free)

Building Peak as a real desktop browser gives you:
- **Every website works natively** (YouTube, Google, Facebook, Reddit, GitHub, etc. — zero `X-Frame-Options` blocking)
- **Real network-level ad & tracker blocking** (synced to Peak's Shield button)
- **Truly isolated sessions** for **Standard**, **Work**, and memory-only **Private** mode
- **$0 cost** — no Google Cloud billing, no app store fees

## What you need first (one-time)
- Install **Node.js (LTS)** from `https://nodejs.org` (skip if you already have it).

## Step-by-step in PowerShell (Windows)

1. Push this project to GitHub using the **GitHub** button in AI Studio (or download the folder as a ZIP and extract it).
2. Open the extracted folder in File Explorer, click the address bar, type **`powershell`**, and press Enter.
3. Paste and run these 3 commands one by one:

```powershell
npm install --legacy-peer-deps
```

```powershell
npm install -D electron electron-builder --legacy-peer-deps
```

```powershell
npm run desktop:build
```

4. Wait 1–2 minutes. When it finishes, open the new **`release`** folder inside your project — your Windows installer **`Peak Setup 3.2.0.exe`** is right there!
5. Double-click **`Peak Setup 3.2.0.exe`** to install Peak on your PC. Once installed, you can set **Peak Browser** as your default browser in **Windows Settings → Apps → Default apps** (or click **Open Default Apps** inside **Support & Legal**).
6. **Publishing on `floresops.com`:** Cloudflare Pages limits single files to **25 MB**, and Electron installers are ~75–120 MB. Upload `Peak Setup 3.2.0.exe` (renamed to `PeakBrowserSetup.exe`) to **GitHub Releases** (free, up to 2 GB per file) and point your `floresops.com` download link to that direct Release URL.

## Optional: macOS `.dmg` (run on a Mac)
```bash
npm install
npm install -D electron electron-builder
npm run desktop:mac
```
