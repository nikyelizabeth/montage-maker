## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (LIVE-scenes-sources-ui-finish)
Done: cp1 nav/page/command registration, cp2 mic-row harness + help shot, cp3 board table
Next action: none; task done (UIREVIEW 1200b20 is queued separately)
Failing: none
Files in progress (uncommitted): none

Status: done
Id: LIVE-scenes-sources-ui-finish
Release: 1.7.0
Lane: A
Model: sonnet
Agents: claude
Size: small
Owner-present: no
Depends: LIVE-scenes-sources-ui
Owns: src/renderer/src/** Live nav page + command registration behind `liveStudio`; docs/help/live/*; harness check for the mic row; tests test/live-*.test.ts; planning/reports/LIVE-scenes-sources-ui.md
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; ASIO/AAX; purchases; second capture pipeline; DAW RT thread waits; RTMP/network send; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-*.test.ts; full npm test + build before final
Patent: A-E user-initiated only

# Goal
Finish what LIVE-scenes-sources-ui left open (cp1-cp3 part 1 are committed and verified: full npm test 6652 pass/0 fail, build ok, boundaries ratchet ok).

# Checkpoints
1. Register the Live page in the shared nav/page list and command registry, visible only when `liveStudio` is on (no second page selector). Done when a unit test shows hidden when dark, present when flagged, and `npm run ui:inventory` is refreshed.
2. Harness check of the mic row using Chromium fake-media-device flags; copy the shot with `npm run help:shot` into docs/help/live/images and reference it in the how-to. Done when the check passes and the shot is committed with `git add -f`.
3. Board self-check difference table in the report (Read board PNG + app shot), all themes already shot by live-studio-ui.mjs.

# Manager decisions
- Reuse CaptureController; no network send; one UIREVIEW max (already queued as 1200b20).
- Real camera/mic evidence stays Owner-present only.
