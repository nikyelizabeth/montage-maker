# R14-beats-overlay-import (Release 1.6.16, lane A)
Agent: Claude
Result: done

## Journey status
Music Studio > Sample library: an imported audio item now gets tempo, beats, onsets and bar starts without pressing Analyse; the user sees them on a strip, snaps, adds, moves, deletes, sets a bar start, and undoes each edit. No journey stage regressed (existing NF-6 panel harness checks all still pass).

## What changed (modules: src/shared/music, src/main/library, src/renderer/components/music)
- cp1 (7e825e37f): `AnalysisData` gains `downbeats`, `beatsPerBar`, `downbeatConfidence` (validated); `MusicDetection.structure` from `detectBeatStructure` inside `detectMusic`; `MusicCorrection` gains `beats`, `downbeatSample`, `beatsPerBar` (validated, capped); `effectiveMusic` exposes onsets/downbeats/beatsPerBar and `corrected.beats/downbeats`; `correctionOf` round-trips them. Protected items keep the existing sealed-record path (test: correct -> clearPrivate -> sealed record reload; never in the shared snapshot).
- cp2 (aa7c44b84): `beatEdits.ts` (pure add/move/remove/set-bar-start/beats-per-bar -> whole correction), `BeatOverlay.tsx` (onset ticks, beat lines, taller accent bar-start lines, Snap select Off/Onset/Beat/Half bar/Bar via `snapSample`, click-add, drag-move, Delete / Enter on a focused beat, Set bar start here, Delete beat, Beats per bar, Undo beat edit, "corrected" / "bar starts uncertain" chip at confidence < 0.15), panel keeps a 100-step undo stack (one step per edit, cleared by Reset), command `library.beatsUndo` (Tools, Ctrl K findable, no shortcut). Registry, organisation map, command map doc, shortcut snapshot, UI inventory fixture and MAP updated.
- cp3 (83644e7a9): `analyseOnImport` in `musicAnalysis.ts`: serial queue (max 500), detection in the existing worker thread, failures ignored, protected result stays in memory (not sealed until the user corrects). Wired to `startImport`'s `onAdded` in `src/main/index.ts` for audio assets only; video-only projects are untouched.
- cp4 (this commit): help section "Beats, bars and onsets" + image, COVERAGE row, LAWYER-PACKET append (method, sources, files).
- Follow-up fixes in the same commit: BeatOverlay uses the shared `Button` (the raw `<button>` tripped the control allowlist); `library.beatsUndo` moved to category Tools so it is not automation-exposed without review (no change to docs/automation/exposed-commands.json).

## Tests (real output)
- `npm run typecheck`: clean.
- test/musicAnalysisStore.test.ts 7/7, musicAnalysisPanel.test.tsx 4/4 (overlay add/move/bar start/delete/snap/undo/reset), musicAnalysisImport.test.ts 4/4 (fixture: `bpm 119.95, 15 beats, 15 onsets, 4 bar starts, beatsPerBar 4`), musicDetect/beatSnap/musicAnalysisSealed pass.
- Full `npm test`: `ℹ tests 6016 / ℹ pass 6006 / ℹ fail 0`. (First full run had 2 failures I caused: automation allow-list snapshot and the raw-controls ratchet; both fixed above.)
- `npm run build`: ok. `npm run docs:map` regenerated; `lint:boundaries` only pre-existing warnings.
- In-app: `hw.ps1 check claude-music-analysis-panel.mjs` 12/12 passed on the rebuilt app (import analysed in background 120.03 bpm; overlay 16 beats / 4 bar starts; click adds one beat; two undos return to 16; Halve/Reset still work). Shot: planning/app/shots/music-beat-overlay-mirage.png (copied to docs/help/music/images/detect-tempo-key-chords-beats.png). The first harness run was on a stale build (no overlay); rebuilt before the numbers above.

## Self-review of the shot (board: none exists for this panel)
| element | expected | app | status |
| --- | --- | --- | --- |
| toolbar | fits the popover | two rows, nothing clipped (first shot clipped "Undo beat edit") | fixed |
| beat / bar lines | grey beats, taller accent bar starts | visible; selected beat in accent-2 | ok |
| lower edge of the strip | fully visible | cut by the popover's own scroll area in the harness shot | not fixed (viewport of the check, not the component) |
Only Mirage was shot; Light/other themes use tokens only (`--muted`, `--accent`, `--accent-2`, `--border`) and were not shot.

## Deviations / decisions
- Codex decision: the overlay lives in the Sample library analysis panel (the only analysed-audio view that exists), not on the Music Video timeline or arrangement waveform; the Music Video timeline does not use it yet (COVERAGE row says so).
- Codex decision: a hand-edit pins the current bar phase and beats-per-bar into the correction (marks bars "corrected").
- Beat buttons capped at 400 drawn (note shown beyond).
- Only the Mirage theme was shot; no all-themes screenshot review (task asked for 1-2 shots).
- Existing check claude-music-analysis-panel.mjs changed: it no longer expects "not analysed" after import.

## Not done / follow-ups
- Overlay on the Music Video timeline / arrangement waveform (needs a shared timeline view; a separate task).
- UIREVIEW for this UI change (rule: every UI task gets one) is not queued by me: manager owns the queue and CODEX-TASK has no Manager stop, but the template task is for the manager to place.

Commits: 7e825e37f, aa7c44b84, 83644e7a9, final cp4 commit (see CODEX-LOG).
