Task: U1-update-checks-and-notice · Result: done (see open items for what was not checked in the real app)

Changes (spec sections quoted from docs/spec/2026-11-03-updates-safe-saving-requirements.md):
- `docs/spec/2026-11-03-updates-safe-saving-requirements.md`: committed (owner file).
- `src/shared/updates.ts`: settings model + defaults (§9), `nextDelayMs` backoff (doubles, 6 h cap) and `retryAfterMs` (Retry-After / x-ratelimit-reset) (§1), `isStableRelease` (version prerelease part, prerelease/draft flags, unstable release names) and `compareVersions` (never older or equal) (§2), snooze and `notesSummary` (§3), old-prefs migration (`cleanPrefs`/`resolveSettings`).
- `src/main/updateCheck.ts`: one in-flight check shared by timer, menu and windows (§1); next-check time saved in the `updates` app file so every profile shares one schedule; failures back off, success resets; `setSettings`, `snooze`, optional auto-download (off); `installOnClose` is now a saved setting.
- `src/main/updates.ts`: first check 15 s after start, then a 60 s tick that only acts when the saved next-check time has passed (30 min default).
- `src/main/index.ts`, `src/preload/index.ts`: `updates:setSettings`, `updates:snooze` (replace `setAuto`).
- `src/renderer/.../UpdateNotice.tsx` (new): notice with version, date, summary, View What's New (full notes modal), Download Update, Remind Me Later; progress + Cancel; checksum/download failure message (§3).
- `src/renderer/.../UpdateSettingsSection.tsx` (new) in `PreferencesDialog.tsx`: the eight §9 settings, locked "Stable releases only" line for Stable builds, installed version, last successful check, availability, progress, install readiness (§9).
- `App.tsx`: notice mounted; menu item "Check for updates". `UpdatesDialog.tsx`, `styles.css`: adjusted.
- `test/updates.test.ts`: extended. `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `planning/queue/95-prep-1.6.0.md`: updated.

Commits: 2ae9f32 Updates: 30-minute checks, stable-only filter, update notice and settings

Checks: typecheck clean. test/updates.test.ts 24/24 (fake clock: interval, backoff 60/120 min then reset, dedupe of timer+menu+window, shared schedule across profiles, snooze, prerelease/draft/name/older/equal cases, settings defaults, old-prefs migration, auto-download off/on). Full `npm test` twice: 1267 tests, 1266 pass, 0 fail, 1 skipped, both runs (no flakes). `npm run build` ok.

Agent findings: none consulted.

Deviations / open questions:
- No "Help" menu exists in the app; "Check for updates" is in the settings (⋯) menu next to "About and updates…".
- The start-up check is skipped if a check (this or another profile's) happened less than one interval ago, because the schedule is shared and saved. Intended for §1 "prevent duplicates across profiles"; say if you want an unconditional start-up check.
- `autoSave` ("Automatically save before installation") and `whatsNew` are stored and shown but do nothing yet (§4/5 and §10 belong to later U tasks). "Install on safe application close" is now a saved setting (was per run).
- The version-based "latest channel" filter already existed; I added the flag/name checks and an explicit older-or-equal comparison. The GitHub provider doesn't expose prerelease/draft flags in `updateInfo`, so those checks apply only if the feed carries them. The main protection remains the version's prerelease part.
- No local update feed was built, so no real update was offered in the app.

In-app checks (start.ps1 -Fresh, dev identity, isolated data):
- Preferences → Updates shows all settings, defaults and version/last check/status: pass, planning/app/shots/U1-01-prefs.png
- Changing interval to 1 hour and ticking Automatically download saved to main (read back via `window.api.updates.get`): pass, planning/app/shots/U1-02-toggle.png

Manual checks needed:
- The update notice with a real offered release (needs a local feed or a real published release): layout, Remind Me Later, View What's New, download progress and Cancel.
- The locked "Stable releases only" line, which only appears in a Stable build.
- A real failing/offline network for backoff (covered only by unit tests).
