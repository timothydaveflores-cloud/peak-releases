# Peak Browser Handoff

- Branch: `main` (local tags only reach `v3.5.6`; latest release noted on `peak-releases`: `4.0.0`)
- Themes added: `peach-sage` and `lavender-mist` (`src/types/browser.ts`, `src/data/defaults.ts`, `src/index.css`)
- Socials Hub updates:
  - Added `github` and `discord` to `SocialPlatformId`, `createDefaultSocials`, and `PlatformGlyph` (`src/components/SocialsDrawer.tsx`).
  - Merged missing default socials in `hydrateProfile` and `mergeSharedProfilePrefs` (`src/App.tsx`) so existing profiles expand from 6 to 8 platforms.
- Verification: `tsc --noEmit` and `vite build` passed; Socials Hub verified with GitHub & Discord.
