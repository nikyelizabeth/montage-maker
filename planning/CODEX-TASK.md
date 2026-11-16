## STATE (updated 2026-11-16 by claude-opus)
Last commit: (this commit) cp6 help shots + text, offline help, report, final (prev acb593b67 cp4, b74eb3a77 cp3, 67772ddc2 cp2, 7ba1a238d cp1+cp5)
Done: TASK DONE. cp6 (4 help pages + shots updated, offline help regenerated, modulationFollowerDialog test follows F2, report planning/reports/FIX-R12b-combined-review.md; typecheck clean; full npm test 5527 tests, 5519 pass, 0 fail, 8 skipped); cp4 (R1 header row Measure / Reference vs mix, rows left + 400; R2 one line per move + InfoTip, no bullets; R3 top-of-box shots before and during capture in 7 themes; reference-match 21/21 passAll 1366 with a null real-time device: "Stop capture (3 readings)"; shots read mirage bottom, light top, hc capture); cp3 (S1 opener = ui-btn secondary "Snapshots ▾", no marker; S2 panel shadow-2 + radius-md, opener on the header row's bottom edge so the panel opens below the whole header, panel layer 200 < toasts 300; keyboard: focus moves into the portaled panel when it opens from the focused opener; mixer-snapshots 25/25 passAll 1366: 8 snapshots scroll inside 70vh, Tab walk 10 stops in panel with rings, 7 'many' theme shots read. Note: a tall panel flips above the opener when there is more room above (shared DetailsMenu rule) - clears the mixer header, covers the app top bar while open); cp2 (M1 axis ticks 100 Hz/1 kHz/10 kHz + crossover values on the lines; M2 general / Crossovers / Band n rows via mbParamRows, 5 columns per row; M3 fixed 88 px side column for GR + look-ahead; strip-multiband 18/18 passAll 1366x768: width 387 = 387 with GR, Tab walk 13 stops in row order with rings, 3/5-band + GR shots in 7 themes read: mirage gr, light 5b, hc 5b, light gr, tab); cp1 (F1 effect display names via EffectNameLookup/INSERT_NAMES; F2 followerCanTarget(s, a, source) order filter; F3 boxed Notice; unit test + check 10/10 passAll 1366 + 1440, shots read); cp5 H1 (cause: 3840x2160 @300% = 1281x720 DIP screen clamps the window; fresh.mjs defaults MM_TEST_DPR=1 with MM_TEST_WINDOW_SIZE -> 1440x900 run reports win [1440,900])
Next action: none (task done; manager items in the report's "Manager" section)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (combined review fix)
Model: opus
Agents: claude-opus
Id: FIX-R12b-combined-review
Release: 1.6.12
Lane: A
Size: medium
Depends: UIREVIEW-R12b-combined-modulation-multiband-snapshots-refmatch
Owns: src/renderer/src/components/music/modulationPanel.tsx, src/shared/music/modulation.ts, src/renderer/src/components/music/fx/multibandVisual.tsx, src/renderer/src/components/music/fx/multibandModel.ts, src/renderer/src/components/music/fx/InsertEditor.tsx (multiband layout only), src/renderer/src/components/music/snapshotPanel.tsx, src/renderer/src/components/music/referenceMatchPanel.tsx, src/renderer/src/styles (only the modulation / multiband / snapshot / reference-match selectors), planning/app/checks/uireview-mixer-modulation*.mjs, planning/app/checks/strip-multiband.mjs, planning/app/checks/mixer-snapshots.mjs, planning/app/checks/reference-match.mjs, planning/app/checks/lib/fresh.mjs (H1 only), planning/app/shots/*modulation*, planning/app/shots/*multiband*, planning/app/shots/*snapshots*, planning/app/shots/reference-match*, docs/help/music/modulation.md, docs/help/music/strip-multiband.md, docs/help/music/mixer-snapshots.md, docs/help/music/reference-match.md, docs/help/music/images/*, src/shared/offlineHelpPages.generated.ts, test/ (tests for the changed pure logic), planning/reports/FIX-R12b-combined-review.md
Must-not-touch: native/, engine behaviour of modulation / multiband / snapshots / reference match, project format, command ids
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/<modulation*|multiband*|mixerSnapshot*|referenceMatch*|offlineHelp>.test.ts; full npm test once before the last commit (CSS changes)

## Goal
Fix every medium finding of planning/reports/UIREVIEW-R12b-combined-1.md in one task. Read that report first (tables per feature).
No board exists; follow docs/spec/ux-guidelines.md and the shared components/tokens. No re-review round (no high finding):
self-check with shots and a difference table in the report.

## Platform fit
Reuses: shared Notice, MenuButton/Popover, Segmented, Knob, table styles. Registers: nothing new (no command ids). Specialised:
multiband per-band rows. New shared pattern: none.

## Checkpoints
1. Follower (F1-F3). F1: the Modulate picker and target names use the effect display name (as the editor/strip uses, e.g.
   "High-pass"), never the internal type id (`modTargetOptions` label in src/shared/music/modulation.ts). F2: a follower's
   picker does not offer its own source track nor targets the follower cannot play (the "plays before" rule), except the
   master; keep the existing notice for stored assignments. F3: the "plays before" notice uses the same boxed notice as the
   removed-source notice. Done when: a unit test covers F1/F2 labels/filtering, uireview-mixer-modulation-follower.mjs
   asserts no `highpass` in the picker and no `Kick Â· ` option on a Kick follower, and the re-shot cards are Read.
2. Multiband (M1-M3). M1: frequency labels on the drawing (e.g. 100 Hz, 1 kHz, 10 kHz ticks) and each crossover value at its
   line. M2: one row per band with a "Band n" header (threshold, ratio, attack, release, gain) and the crossovers in their own
   row; no crossover knob in a band row. M3: the drawing keeps its width whether or not GR shows a value (reserve the meter
   column). Done when strip-multiband.mjs shoots 3 and 5 bands + GR at 1366x768 in all 7 themes, measures drawing width with
   and without GR (equal Â±1 px), adds a real-key Tab walk across Bands (focus ring visible), and the shots are Read.
3. Snapshots (S1-S2). S1: "Snapshots" opens from the shared menu button (same chrome as the mixer's "â€¦"/view menus, space
   after the caret). S2: the panel gets the popover elevation (shadow) and is placed so it does not cover the mixer header
   row; toasts stay above popovers or the panel avoids the toast area. Done when mixer-snapshots.mjs adds a shot with 8 saved
   snapshots (panel scrolls inside 70vh), a Tab walk through the panel (rings visible), all 7 themes Read.
4. Reference match (R1-R3). R1: comparison table rows left-aligned regular weight with a header row (like the snapshot Compare
   table). R2: each move shows one short line inline; the explanation goes behind the row's "?" / tooltip (help text out of
   the way); drop the bullets next to the tick boxes. R3: reference-match.mjs also shoots the top of the box (reference / mix
   lines, Choose referenceâ€¦, Capture mix while playing, Mix from fileâ€¦) before and during capture, in all 7 themes.
   Done when the shots are Read and the capture next step is judged in the report.
5. Harness H1: the follower check reports `win [1285,700]` for both 1366x768 and 1440x900. Find why MM_TEST_WINDOW_SIZE does
   not resize in desktop mode (planning/app/checks/lib/fresh.mjs or the main-process test hook); if the fix is outside Owns,
   write it in the report under "Manager" instead. Done when a 1440x900 run reports a larger inner size, or the cause is
   documented.
6. Help: update the four help pages' shots where the UI changed (`npm run help:shot`), regenerate offline help, offlineHelp
   tests pass. Report planning/reports/FIX-R12b-combined-review.md with a difference table (element | review | app now |
   fixed/reason) and a UI self-review section.

## Manager decisions (from the combined review, claude-opus)
- No new command id for Reference match (stays under music.masteringPanel).
- Per-strip snapshot A/B stays in the menu (strip entry = polish in queue-hold).
- Low polish items are in planning/queue-hold/3713a2p-POLISH-R12b-combined-review.md; do not do them here.
- One review round only: no UIREVIEW after this fix.
