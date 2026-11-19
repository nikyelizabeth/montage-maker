# Task
Status: queued
Model: opus
Agents: claude-opus
Id: R14-cut-beat-K7-ui2
Release: 1.6.16
Lane: A
Size: medium
Depends: UIREVIEW-R14-cut-beat-K7-ui (cp1 of R14-cut-beat-K7-ui: dialog + command combined.cutToBeat, committed)
Overlap-ok: yes (manager 22:29: 1.6.16)
Owns: src/renderer (guided creation entry, Cut to beat dialog), src/shared/montage/cutToBeat.ts, src/shared/oplayer/defs.ts (trim.cutToBeat only), test/, docs/help, journeys
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; unrelated modules
Tests: npm run typecheck; test/cutToBeat.test.ts; planning/app/checks/r14-cut-beat-k7-ui.mjs; full npm test + build before the last commit

# Goal
Finish K7 (planning/queue-hold/0510-9a07-K7-beat-sync.md, keep every line). Done: pure `cutToBeat` + op `trim.cutToBeat` (R14-cut-beat-K7) and checkpoint 1 UI (R14-cut-beat-K7-ui): command `combined.cutToBeat` (Ctrl K, Edit > Trim, "Cut to beat" button in the Music Video assists bar) opening a dialog (Snap to / Move / At most / Scenes); runCutToBeat in src/renderer/src/store/musicVideo/cutToBeatRun.ts; beats = the song's tempo-map beats (songBeats in MusicVideoAssists.tsx); help page + shot; harness check 7/7.

## Checkpoints
2. Scene boundaries of generated scenes and inserted-scene lengths (cutToBeat moves clip-to-clip cuts inside each panel lane only), and transition start alignment. Done when a test shows scene starts on beats.
3. Guided creation "cut to the beat" option. Done when the guided flow produces beat-aligned cuts for a 120 bpm click-track fixture within +-1 frame.
4. Preview/export parity: same arrangement, preview frame vs export frame at a cut, pixel difference quoted (cuts only change clip windows, so equal by construction; prove it).
5. Click tracks of 60/120/128 bpm through the real detector then cutToBeat, cuts within +-1 frame; Video studio entry (music item beats incl. the library.beatsUndo overlay, protected media memory-only) if the Video timeline has a song; COVERAGE + shots; lawyer packet line (method: snap of user cuts to detected beats, no scoring). Also the timeline clip context-menu entry (cp1 shipped bar + Ctrl K + Edit menu only).

## Manager decisions already made
- Cuts move by roll (neighbour absorbs), never ripple, so the song/lane length is unchanged.
- Beats list passes through the op as comma-separated seconds (no number-array param kind).
- Codex decision (cp1): the Music Video beat source is the song tempo map (the beats the assists bar already uses); detector beats for the Video studio come in cp5.
- The command opens the dialog (category Tools, so local automation never lists it); it does not run with hidden settings.
