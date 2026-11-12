## STATE (updated 2026-11-12T00:10 by claude-opus)
Last commit: bb02c2c3 UIREVIEW-DAW-E3a2 (fix commit follows this STATE update)
Done: cp1 (M1/M2 + L2/L3/L4), cp2 (M3 fallback target), cp3 (M4/L6 chips + test), cp4 (re-shoot fix-daw-e3a2-*, report, help, full npm test)
Next action: none - task done; manager moves L1 / "+n" visible cue to visual polish
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-DAW-E3a2
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E3a2
Owns: src/renderer/src/components/music/PluginSlotsDialog.tsx, src/renderer/src/components/music/Mixer.tsx (insert chips only), src/renderer/src/store/musicTrackCommands.ts, src/renderer/src/store/plugins.ts, src/shared/commands.ts (music.insertPlugin entry only), src/renderer/src/styles.css (.mu-plugslot*, mixer chip rules only), test/pluginSlotStore.test.ts, test/fixtures/ui-feature-inventory.json, docs/help/music/plugins.md, planning/app/checks/uireview-daw-e3a2-themes.mjs, planning/app/shots/fix-daw-e3a2-*.png, planning/reports/FIX-UIREVIEW-DAW-E3a2.md
Must-not-touch: native/, src/main/ (no protocol or relay change), project format
Tests: typecheck + test/pluginSlotStore.test.ts + the registry set (commands, shortcutSnapshot, uiReachability, commandOrganisation) + full npm test before the last commit (CSS change, manager rule 2026-11-10 00:50)

## Goal
Fix the medium findings of planning/reports/UIREVIEW-DAW-E3a2.md (read its difference table first; shots in planning/app/shots/uireview-daw-e3a2-*.png). UI state only; the engine/relay behaviour is correct.

## Platform fit
- Reuses: shared Button/Notice/Dialog, design tokens, command registry entry `music.insertPlugin`.
- Registers: nothing new.
- Specialised: plugin slot row state only.
- New shared pattern: no.

## Checkpoints
1. M1 + M2 (slot shows its real state): when a slot is force-bypassed after a crash, or not running (beyond the 4 hosted slots), its bypass toggle must not show green "Active"/"click to bypass". Show it as not processing (e.g. not selected + tooltip "Bypassed after a crash: use Re-enable" / "Not running: up to 4 plugins per track"), and do not let a click silently turn a crash into a user bypass. Hide the latency text while not processing (L3). Use the shared `Notice tone="warn"` for the crash line (L4). Keep the toggle the same width in both states (L2). Done when: harness shots crashed + overflow in mirage/light/hc at 1366x768 show the toggle not active, and the builder's harness:inserts still passes 16/16.
2. M3 (Ctrl K Insert plugin): with no selected track the command opens the Plugins dialog of the first audio/instrument track (or shows the shared "select a track first" style reason through the registry's disabled state, whichever the registry supports without a new pattern; record the choice). Done when: the review script's `Ctrl K Insert plugin opens the dialog` check passes at both sizes in a fresh song.
3. M4 (+L6): a crashed plugin's strip chip is distinguishable from a user bypass (warning token colour / marker, tooltip "<name>: bypassed after a crash"), and a not-running slot is not counted as running in the chip tooltip. Done when: strip-crashed shots in all 7 themes show the cue and the measurements show the new title; pluginSlotStore test covers the chip state for crashed vs user bypass.
4. Re-shoot with planning/app/checks/uireview-daw-e3a2-themes.mjs (via hw.ps1 check; rename outputs fix-daw-e3a2-*), Read the board MixerV1.png and your shots, write the difference table (element | before | after | fixed/MISSING-with-reason) in planning/reports/FIX-UIREVIEW-DAW-E3a2.md, update docs/help/music/plugins.md wording if the crash/not-running look changed, full npm test, commit, Status done.

Low items L1 (chip width/truncation), L5 (tooltip over the crash line) are optional; if not done, list them under "Not done" in the report (they go to visual polish, not a new review).

## Manager decisions
- Review-loop cap (manager 2026-11-10 04:20): this is the ONE fix round for UIREVIEW-DAW-E3a2. Do NOT queue another UIREVIEW; remaining differences go to the report's "Not done" (manager moves them to queue-hold visual polish).
- Reviewer decisions: adapted-layout and refusal notices were not reachable with the stereo stub; they share the `.mu-plugslot-note` line, so no separate work unless the fix changes that line.
