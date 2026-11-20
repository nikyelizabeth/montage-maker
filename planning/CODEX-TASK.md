## STATE (updated 2026-11-20 by claude-opus)
Last commit: 4b328a3f3 1.6.11 ui: FIX-DAW-E10-review (already shipped; reviewed by c17ecc4cd)
Done: cp1-6 (shipped 4b328a3f3; UIREVIEW-DAW-E10-fix c17ecc4cd verified M1-M3 + L1-L4/L6/L7; polish 35851c in queue-hold)
Next action: none (stale re-promotion closed)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-DAW-E10-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E10
Owns: src/renderer/src/components/music/ArrangementLanes.tsx (TakeLanesPanel only), src/renderer/src/components/music/ClipTuneControls.tsx, src/renderer/src/components/music/MusicInspector.tsx (focus hook for the tune group only), src/shared/commands.ts (one new command), src/shared/music/starter.ts (vocal template only), src/renderer/src/styles.css (take-lanes / take-regions rules only), test/vocalProduction.test.ts, test/musicStarter.test.ts, test/commands*.test.ts snapshot if any, docs/help/music/take-lanes.md, docs/help/music/images/, planning/app/checks/daw-e10-comp.mjs, planning/app/checks/uireview-daw-e10.mjs, planning/reports/FIX-DAW-E10-review.md, test/fixtures/ui-feature-inventory.json (regenerated)
Must-not-touch: native/, src/main/stretchAudio.ts, src/shared/music/pitchCorrect.ts (DSP), src/shared/music/clipStretch.ts, project format/validation, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Fix the findings of planning/reports/UIREVIEW-DAW-E10.md (read it first: difference table M1â€“M3, L1â€“L7). UI-only plus the template data; no DSP, model or IPC change.

## Platform fit
Reuses: Button, Select, TextField, InspectorGroup (its "?"/hint), the command registry (`def(...)` in src/shared/commands.ts, same pattern as `music.clipStretch`). Registers: one command "Pitch correctionâ€¦". Specialised: none. Tests: below. New shared pattern: none.

## Checkpoints
1. **M1 keyboard focus on comp regions.** After Up/Down on a region row, focus stays on the row at the same index (now showing the new take); after Delete/Backspace focus moves to the next region row, else the previous one, else the Clear comp button. Do not key region rows by take id (use a key stable across a take change, e.g. region start), or restore focus by index after the command. Done when: the check presses ArrowDown twice on region 1 (take changes twice, `document.activeElement` is still `comp-region-<trk>-0` after each) and Delete on region 2 leaves focus on a region row or Clear comp, never BODY.
2. **M2 Vocal recording template.** Three distinct, short-prefix track names that match the comp model: `Lead vocal` (take lane; its comp plays on this track), `Harmony vocal` (take lane), `Backing track` (no take lane). Keep the label "Vocal recording (3 tracks)". Update the help sentence in docs/help/music/take-lanes.md ("Vocal recording template") to say comping happens on the Lead vocal track itself. Done when: musicStarter/vocalProduction tests assert the three names, two take lanes on trk-1/trk-2, valid project; the mixer shot shows three different strip labels; Takes heading no longer reads "â€¦ takes takes".
3. **M3 Ctrl K.** Add `music.clipTune` "Pitch correctionâ€¦" (Edit category, needs unlocked + studio:music+combined, like `music.clipStretch`) that opens the Clip section and focuses the Scale select (`insp-clip-tune-scale`). Done when: the check searches "pitch correction", the option is enabled and focus lands on `insp-clip-tune-scale`; commands snapshot/inventory updated (`npm run ui:inventory`).
4. **Lows (same pass, small):** L1 mark used takes (shared selected/active token style + "(in comp)" in the row's accessible name); L2 move the limit note into the group's "?" popover / tooltip and the help (no permanent line); L3 label `Retune speed` with title "0 = slow and natural Â· 100 = instant" (defaults unchanged); L4 region rows in a grid so the three buttons align across rows; L5 nothing to do beyond L4 unless trivially fixable; L6 add a help image of the Pitch correction group (copy with `npm run help:shot -- <shot> docs/help/music/images/pitch-correction.png`); L7 hide the "Earlier recording passesâ€¦" notice while the project has no takes.
5. **Evidence.** Extend planning/app/checks/uireview-daw-e10.mjs (or daw-e10-comp.mjs) for 1â€“4, run via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e10.mjs` after `npm run build`; shots in all 7 themes at 1366x768 and 1440x900. `npm run typecheck`, the touched test files, then full `npm test` (CSS touched) and `npm run build` before the last commit; `npm run docs:map` if contracts change. Report planning/reports/FIX-DAW-E10-review.md with verbatim output.
6. Queue nothing else: the review `35851b-UIREVIEW-DAW-E10-fix.md` is already queued. Set Status: done.

## Manager decisions (made by the reviewer)
- Template keeps 3 tracks; the separate "comp" track is dropped because the comp plays on the track that holds the takes (no model change).
- Pitch correction defaults (Amount 100, Speed 100) stay; only the label/tooltip change.
- No Ctrl K command for comp region step/remove in this task (contextual list + keyboard is enough for now).
- Commit subject ends with `(Claude)` / your agent name; Co-Authored-By line when the harness gives one.
