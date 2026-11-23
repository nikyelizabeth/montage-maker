# FIX-mixer-remove-group-return

Agent: Claude
Result: partial

## What / why
Group (bus) and return (aux) strips had no visible Delete. Added:
- Strip menu item "Delete group track…" / "Delete return track…" (`mixer-delete-track`, Mixer.tsx StripTools; disabled when locked or in a view window).
- `music.removeTrack` (Ctrl K / Edit menu) now also confirms for group/return tracks: `requestRemoveTrack` always opens the confirm for bus/aux, with counts from new `routingImpact()` (tracks that go back to master, sends dropped). Messages in new shared `RemoveTrackDialog.tsx` (used by Arrangement and by the stand-alone, non-docked Mixer; one mounted at a time).
- Routing safety already lived in the `removeTrack` op (`unlinkTrack`: output reverts to master, sends to the return dropped); undo is the normal one-step command snapshot. No RT/audio code touched.
- Help: section "Deleting a group or return track" in docs/help/music/mixer-views.md.

## Tests (real output)
- typecheck clean.
- test/musicRemoveTrack.test.ts: 5/5 (2 new: group reroute + original section untouched, return sends dropped + message text).
- qaUi + shortcutSnapshot + automation + uiSecurity: 47/47 pass.
- Full npm test: tests 7258, pass 7246, fail 0, skipped 12.

## Not done (follow-up: planning/queue/3600a-FIX-mixer-remove-shots.md)
- Right-click context menu on the strip (strips have no context-menu infrastructure; menu item + Ctrl K + Edit menu cover it).
- Harness shots (Mirage + Light, 1366x768) of the strip menu: not taken (harness not run this session).
- Picked-strip Ctrl K path is covered by existing `targetTrack` logic, no new test.
