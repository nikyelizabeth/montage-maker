# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-DAW-E9b-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E9b
Owns: src/renderer/src/components/music/ClipStretchControls.tsx, planning/app/checks/daw-e9-stretch.mjs, docs/help/music/time-stretch.md, docs/help/music/images/, planning/reports/FIX-DAW-E9b-review.md, planning/queue (one review file only)
Must-not-touch: src/shared/music/clipStretch.ts behaviour, native/, any baseline, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/clipStretch.test.ts; in-app check daw-e9-stretch

# Goal
Fix the medium and low differences from planning/reports/UIREVIEW-DAW-E9b.md in the Music Studio Clip tab "Stretch & pitch" warp-marker rows. UI only; marker behaviour unchanged.

## Platform fit
- Reuses: shared TextField, Button, `ui-inspector-row`, tokens. No new control.
- Registers: nothing new (`music.clipStretch` already registered).
- Specialised: none. New shared pattern? No.

## Differences to fix (from the review)
1. (medium) Marker row alignment: "Marker N · source X s", the "Plays at (s)" field and Remove sit on three baselines. Make the row read like the main Stretch row: put the marker text as the field's label line (or align label, input and button to the input's baseline) using existing inspector-row layout/tokens.
2. (medium) "Remove" vs "Remove stretch" look-alike: rename the marker button to "Remove marker".
3. (medium) Accessible names: each marker field and button must be unique, e.g. field aria-label/label "Marker N plays at (s)" (visible label may stay short if aria-label carries the number) and button aria-label "Remove marker N".
4. (low) At 1366x768 the newly added marker row is half cut at the panel bottom: after Add marker, scroll the new row into view (`scrollIntoView({ block: 'nearest' })` on the new row / focus its field).
5. (low) Precision: show the source time and the field value with the same precision (3 decimals or trimmed consistently).
6. (low) Wording: "source X s" -> "Original X s" (keep the help page in sync).
7. (low) Re-take docs/help/music/images/clip-stretch.png (and clip-stretch-warp.png) after the fix; add one check shot of the edited-but-not-applied state (Apply stretch enabled after changing "Plays at").

Must not regress (UIREVIEW-DAW-E9 / -fix): heading "Stretch & pitch"; "Remove stretch" label; Stretch input, Apply and summary visible together at 1366x768 (check `inView: true`); focus ring on the Ctrl K target.

## Checkpoints
1. Fix 1-6 in ClipStretchControls.tsx; update daw-e9-stretch.mjs selectors/text (Remove marker, Original) and add an assertion that the new marker row is in view after Add marker and that accessible names are unique. Done when: typecheck ok, clipStretch tests pass, check `pass: true`.
2. Re-shoot (7 themes 1366x768, focus, 1440x900, edited-not-applied), READ the images and compare against the review table (element | review | now | fixed?). Done when every row above is fixed or explained in planning/reports/FIX-DAW-E9b-review.md.
3. Update docs/help/music/time-stretch.md wording + images via `npm run help:shot`. Commit (git add -f for planning files), report, CODEX-LOG line.
4. Write `planning/queue/3580b1b-UIREVIEW-DAW-E9b-fix.md` (Opus, independent review, template planning/templates/UIREVIEW-TEMPLATE.md). Review-loop cap: this is the only fix round; any further polish goes to queue-hold.

## Manager decisions (do not reopen)
- Warp markers only on a whole stretched clip; markers keep their base sample; total length follows Stretch (DAW-E9b).
- Status lines (summary/problem) stay directly under the main row; marker rows below them.
- Add marker stays on the main row (reviewer: acceptable Secondary tier).
- Theme rendering of this group passed in all 7 themes; no theme work needed.
