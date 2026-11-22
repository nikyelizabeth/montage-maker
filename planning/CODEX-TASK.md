## STATE (updated 2026-11-21 by claude-opus)
Last commit: 828c977d5 UIREVIEW-R12b-snapshots (fix commit follows this STATE update)
Done: 1, 2, 3, 4, 5
Next action: none — task done; review 3712f1b-UIREVIEW-R12b-snapshots-fix is queued.
Failing: none
Files in progress (uncommitted): none of this task (pre-existing dirty planning/docs files left alone)

Status: done
Model: opus
Agents: claude-opus
Id: FIX-R12b-snapshots-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-snapshots
Owns: src/renderer/src/components/music/snapshotPanel.tsx, src/renderer/src/styles.css (.mixsnap* rules only), planning/app/checks/*snapshots*.mjs, planning/app/shots/*snapshots*, docs/help/music/mixer-snapshots.md, docs/help/music/images/mixer-snapshots*, src/shared/offlineHelpPages.generated.ts, planning/reports/FIX-R12b-snapshots-review.md
Must-not-touch: src/renderer/src/ui/DetailsMenu.tsx placement for other menus (any change there needs every DetailsMenu user re-shot; prefer snapshot-only CSS); src/main/mixerSnapshotTemplateStore.ts; src/shared/music/mixerSnapshotModel.ts format; stable checkout/data; runner/release scripts
Patent: none known
Tests: npm run typecheck; test/mixerSnapshot.test.ts; test/mixerSnapshotTemplates.test.ts; planning/app/checks/mixer-snapshots.mjs (1366x768 + 1440x900, passAll); full npm test before the commit (CSS change, manager rule 2026-11-10)

# Goal
Fix the differences from planning/reports/UIREVIEW-R12b-snapshots.md in the mixer Snapshots menu. No board: reference is
docs/spec/ux-guidelines.md and the Views / mixer â‹¯ menus. Evidence shots: planning/app/shots/mixer-snapshots-many-*-1366x768.png,
mixer-snapshots-many-*-1440x900.png.

## Platform fit
Reuses: DetailsMenu (shared popover placement), Button, TextField, tokens. Registers: nothing new. Specialised: .mixsnap scroll area.
New shared pattern: no.

## Checkpoints
1. **Height follows the room DetailsMenu gives** (medium): `.mixsnap` has its own `max-height: 70vh` that ignores the
   panel's computed `maxHeight`. Make the inner scroll area fill at most the panel's room (e.g. panel flex column, `.mixsnap`
   `max-height: 100%`/inherit, or min(70vh, room)). Done when: with 8 snapshots at 1440x900 the panel bottom is above the
   status bar (`pr.bottom <= statusBar.top`), and at 1366x768 (Activity open, opener â‰ˆ y 442) the panel does NOT cover the
   global menu row/top bar â€” either it opens below and scrolls in the room there, or, if it flips above, its top is at/below
   the studio bar bottom. Add both as harness checks.
2. **Rows do not wrap when the panel scrolls** (medium): with the scrollbar shown, "Remove" wraps to its own line for every
   snapshot and "Save as template" wraps under Name. Reserve the scrollbar (`scrollbar-gutter: stable`) and/or widen by the
   gutter, or put row actions in a consistent layout. Done when: in the 8-snapshot state each snapshot row is one line
   (all buttons share one `top`) at both sizes in all 7 themes (harness check).
3. **S2 regression** (low, check red): panel top 458 vs mixer header bottom 460 (was 456/456). Done when the existing S2 check
   passes at both sizes.
4. **"Mix" label** (low): same label style as "Name" (tokens). Done when visible in the re-shot.
5. Re-shoot (7 themes x 2 sizes, many + tab), Read the many-light 1366, many-hc 1366, many-mirage 1440 shots and compare with
   the review's table; difference table in the report; update the help image only if the default shot changed.

## Manager decisions (carried over)
- Hosted plugin slots are not part of a snapshot; templates match strips by name; protected templates sealed only.
- Recall/A-B/Apply = one batch of ordinary mixer commands; locked strips skipped and reported.
- Reviewer decision: per-strip A/B stays in the strip â‹¯ menu + Snapshots menu (no extra on-strip button).
- Prefer snapshot-only CSS over changing shared DetailsMenu placement (other menus would need re-review).

A new review `planning/queue/3712f1b-UIREVIEW-R12b-snapshots-fix.md` follows this task (review-loop cap: last fix round;
remaining differences go to queue-hold).
