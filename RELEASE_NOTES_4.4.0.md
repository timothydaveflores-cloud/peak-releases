# Peak v4.4.0

## Handoff & Media Controls
- Preserved live `<webview>` playback across **Rail**, **Mini**, and **Expand** transitions in `SocialsDrawer.tsx`.
- Added a Rail Play/Pause toggle targeting active `video`/`audio` elements, synced via Electron `media-started-playing` / `media-paused` events plus `isCurrentlyAudible()` polling.
- Anchored the active-panel playing indicator (`relative`) to Rail platform tiles.

## Bug Fixes
- Fixed JSX fragment, `<aside>`, and `React.createElement` TypeScript errors (`TS17015`, `TS17008`, `TS1005`) after hoisting the media webview.
- Removed the gray/white band above YouTube in Mini and Expand views caused by `bg-white` and uncollapsed `flex-1` scroll-wrapper height.
- Cleaned up middle-dot mojibake and Play/Pause glyph escaping (replaced literal `\u25b6` with a CSS play triangle).
