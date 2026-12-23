# Peak Browser 4.6.3

## Changes
- Tab-to-Web Panel handoff with deferred source-tab cleanup.
- Refined `SocialsDrawer` controls (`Tab`, `Socials`, `Switch`, `Clear`) and flex-spacer layout.
- Added sticky Slack channel URL tracking (`did-navigate` / `did-navigate-in-page`) and guarded Rail matching.

## Known Issues
- Clicking the Slack icon while in Rail mode can still redirect back to Slack's workspace picker.
