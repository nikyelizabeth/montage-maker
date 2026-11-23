# FIX-mixer-remove-shots

Agent: claude
Result: done

## What
Harness check for Delete group / return track in the Mixer strip menu (added in FIX-mixer-remove-group-return).
Check: `planning/app/checks/mixer-remove-shots-ui.mjs` (new, oneoff).

Flow checked at 1366x768 (music studio flag on, two audio tracks, one group, one return):
1. Audio 1 output set to Group 1 (one track plays into the group).
2. Strip menu of Group 1 opened; shot in Mirage and in Light.
3. Delete group track… → confirm dialog message:
   "1 track plays into this group; they go back to the master output. Undo brings it back with its routing and sends."
4. Confirm → group strip gone, no output still points at the group.
5. Header Undo → output routing identical to before (group restored, Audio 1 back on Group 1).
6. Strip menu of Return 1 → Delete return track… → message "No track sends to this return. Undo brings it back with its routing and sends." → Cancel → return kept.

## Commits
- see git log (FIX-mixer-remove-shots)

## Tests
- `npm run build`: built in 2.02s, no errors (one pre-existing INEFFECTIVE_DYNAMIC_IMPORT warning for LiveWorkspace.tsx).
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- Harness: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mixer-remove-shots-ui.mjs`
  final run: `pass` = confirmCounts true, groupGone true, undoRestored true, returnCounts true, returnKept true; no `error` key.
- Unit tests not re-run in this task: no src/ change (src/ is in Must-not-touch).

## Screenshots
- planning/app/shots/mixer-remove-group-mirage-1366x768.png (viewed: strip menu open, "Delete group track…" visible)
- planning/app/shots/mixer-remove-group-light-1366x768.png (written by the check; not viewed)
- Not copied to docs/help/music/images/: no doc page references them yet.

## Deviations
- Checkpoint 2 asks for Undo to restore routing. Sends are not exercised: the mixer's send picker (`mixer-add-send`) no longer exists in src/. Sends are now added in the strip's slots dialog (`openStripSlots`, InsertStrip.tsx). The return therefore has no sends, and the check asserts the "No track sends to this return" wording. Routing restore is proven on the output routing only.
- `planning/app/checks/daw-carry-2b-routing-ui.mjs` still selects `mixer-add-send`, which no longer exists. It is stale; not touched here.
- Manager decision followed: the right-click strip menu is not added.

## Follow-ups
- Send-restore coverage: when the slots dialog has a stable send picker testid, extend the check to add a send, delete the return, and undo.
- Fix or retire daw-carry-2b-routing-ui.mjs (stale `mixer-add-send` selector).
