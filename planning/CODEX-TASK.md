## STATE (updated 2026-11-18 by claude)
Last commit: (this commit) 1.6.16 cut-beat: R14-cut-beat-K7-ui cp1 Cut to beat dialog
Done: cp1 (Cut to beat dialog, command combined.cutToBeat, help, harness 7/7)
Next action: cp2-5 continue in queue/0200a5c-R14-cut-beat-K7-ui2.md after UIREVIEW 0200a5b1
Failing: none (musicAnalysisSealed flaked once under full load, passes alone; docs/FLAKY.md)
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude
Id: R14-cut-beat-K7-ui
Release: 1.6.16
Lane: A
Size: medium
Depends: R14-cut-beat-K7 (op trim.cutToBeat + src/shared/montage/cutToBeat.ts, committed)
Overlap-ok: yes (manager 22:29: 1.6.16)
Owns: src/renderer (Cut to beat control, guided creation entry), src/shared/montage/cutToBeat.ts, test/, docs/help, journeys
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; unrelated modules
Tests: npm run typecheck; test/cutToBeat.test.ts; harness check for the control; full npm test + build before the last commit

# Goal
Finish K7 (planning/queue-hold/0510-9a07-K7-beat-sync.md, keep every line). Done in R14-cut-beat-K7: pure `cutToBeat` (step 1/2/4/bar, strength, tolerance, rollTrim-based so lanes keep length) and the one-undo op `trim.cutToBeat`.

## Checkpoints
1. UI: "Cut to beat" in the Video/Music Video timeline (Edit menu + context menu + Ctrl K via the shared registries): step 1/2/4/bar, strength, tolerance, scope (selection scenes or all); beats come from the music item's effective beats/downbeats (library.beatsUndo overlay, protected media memory-only). Done when a harness check shows the control and one Ctrl+Z restores the cuts.
2. Scene boundaries of generated scenes and inserted-scene lengths (cutToBeat currently moves clip-to-clip cuts inside each panel lane only), and transition start alignment. Done when a test shows scene starts on beats.
3. Guided creation "cut to the beat" option. Done when the guided flow produces beat-aligned cuts for a 120 bpm click-track fixture within +-1 frame.
4. Preview/export parity: same arrangement, preview frame vs export frame at a cut, pixel difference quoted (cuts only change clip windows, so equal by construction; prove it).
5. Click tracks of 60/120/128 bpm through the real detector then cutToBeat, cuts within +-1 frame; help page + COVERAGE + shots; lawyer packet line (method: snap of user cuts to detected beats, no scoring).

## Manager decisions already made
- Cuts move by roll (neighbour absorbs), never ripple, so the song/lane length is unchanged.
- Beats list passes through the op as comma-separated seconds (no number-array param kind).
