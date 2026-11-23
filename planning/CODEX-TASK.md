## STATE (updated 2026-11-23 by claude)
Last commit: e9b7d3c50 LP-guests-b guest service + live:guests-* IPC + GuestsPanel
Done: checkpoints 1-4
Next action: none (task done; media plane stays deferred, see planning/reports/LP-guests-b.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: LP-guests-b
Release: 1.8.6
Lane: A
Model: opus
Agents: claude
Size: medium
Overlap-ok: yes
Depends: LP-guests
Owns: src/main/live/guestService.ts (new); src/main/liveIpc.ts guests handlers only; src/preload/index.ts guests bridge only; src/renderer/src/components/live/GuestsPanel.tsx (new) + its mount in LiveWorkspace only; test/live-guests*.test.ts; docs/MAP.md if regenerated; planning/reports/LP-guests-b.md
Must-not-touch: captions/switch/graphics/soundboard/replay UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; OBS/libobs; auto-connect; paid relay; adding live:* to DECOY_PASS/DECOY_REPLIES; liveCredentials; pickerRole.startGuestSession; plaintext media fallback
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-guests*.test.ts; node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts

# Goal
Wire the pure `GuestSessionModel` (src/shared/live/guests.ts, done in LP-guests, commit 22596dcae) into main and a small Guests panel. Media plane stays `unavailable` (no WebRTC stack licence-reviewed): the panel can create/copy invites and shows an honest "Guest video is not available in this build" state; accept returns `media-unavailable`.

# Checkpoints
1. `guestService.ts`: constructs the model with crypto random ports, guards (locked, hidden `readPrivacy`, protected source, `liveStudio`), `start(userInitiated)`, `stop()` composed with Live Stop. Done when a service test shows refusal for each guard and Stop clearing everything.
2. IPC through the guarded `handle` (decoy/locked rules unchanged); snapshot only, never tokens except the single createInvite reply. Done when a decoy/locked test shows no new channel.
3. `GuestsPanel.tsx` with shared components: LIVE/guest indicator, one-click Stop, invite create/copy, per-guest accept/decline, recording notice. Done when component tests and the UI gate (qaUi etc.) pass.
4. Typecheck, targeted tests, commit, report.

# Manager decisions
- Media plane deferred to 1.8.6b (licence not reviewed); no mandatory paid relay; tokens memory-only; real network OWNER-PRESENT.
