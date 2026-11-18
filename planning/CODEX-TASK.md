## STATE (updated 2026-11-18 by Claude)
Last commit: see CODEX-LOG (final cp4 commit after 83644e7a9)
Done: cp1-cp4, full npm test 6016/6006 pass/0 fail, build ok, harness 12/12, report planning/reports/R14-beats-overlay-import.md, UIREVIEW queued as queue/0200a1b1
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Agents: claude
Id: R14-beats-overlay-import
Release: 1.6.16
Lane: A
Size: medium
Depends: R14-beats (pure detectors + snap + correction edits: done, src/shared/music/beatSnap.ts, detectBeatStructure in musicDetect.ts)
Owns: beat/onset/downbeat overlay UI (timeline + waveform), src/main/library/musicAnalysis*.ts import hook, src/shared/music/musicAnalysisStore.ts (downbeat/onset fields + correction), test/, docs/help
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue*; musicDetect.ts DSP except a fixture-backed bug fix
Tests: npm run typecheck; test/beatSnap.test.ts, test/musicAnalysis*.test.ts + new UI test; full npm test + build before last commit; 1-2 harness shots
Patent: planning/legal/PATENT-CHECKLIST.md section E ("Detect tempo", "Snap to beats")

# Goal
Finish R14-beats: show beats/onsets/downbeats as overlays, snap to them, correct them by hand, and detect on import.

## Checkpoints
1. Store: persist onsets + downbeats beside the detection (detectBeatStructure) and the user's correction (moved/added/removed beats, setDownbeatAt, beatsPerBar) in musicAnalysisStore; protected items keep it encrypted like the NF6 corrections. Done when store tests show correct -> reset -> lock/unlock and no plaintext.
2. Overlay UI: beat / downbeat (bar) / onset lines on the timeline and waveform, snap-unit selector (off/onset/beat/half-bar/bar via snapSample), click-add / drag-move / delete / "set downbeat here"; one undo per edit; command-registry ids, Ctrl K findable; shared components + tokens, every theme. Done when a UI test drives add/move/remove/snap and 1-2 harness shots pass a self-review.
3. Auto detect on import (GAPS): when an audio item is imported, queue the analysis job (never on the audio or main thread, video-only projects unaffected, protected items memory-only). Done when a fixture import is quoted with detected bpm/beats in the output.
4. Help page + COVERAGE row; append the method, sources and files to planning/legal/LAWYER-PACKET-music-analysis.md.

## Manager decisions
- Downbeat method (decided in R14-beats): beats grouped in beatsPerBar (default 4), phase chosen by the largest mean onset strength at beats; no timbre/harmony model; confidence shown as an "uncertain" chip when low (< 0.15 measured on flat clicks).
