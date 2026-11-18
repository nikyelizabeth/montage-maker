## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) cp1 UI + cp3 help; earlier 26854b89b cp2
Done: all 3 checkpoints. cp2 sealed protected records; cp1 MusicAnalysisPanel + `library.analyseMusic` (jsdom 3/3, harness 9/9); cp3 help page + COVERAGE + offline help. Full npm test 5956/5946/0 fail/10 skip; build ok. Report planning/reports/R14-analysis-NF6-ui.md.
Next action: none (task done).
Failing: none
Files in progress (uncommitted): none of mine (other agents' leftovers listed in the report are untouched)

# Task
Status: done
Model: opus
Agents: claude-opus
Id: R14-analysis-NF6-ui
Release: 1.6.16
Lane: A
Size: medium
Depends: R14-analysis-NF6 (detectors, cache, corrections, IPC: done, see planning/reports/R14-analysis-NF6.md)
Owns: new renderer panel/section for "Detect tempo" / "Key & chords" (Library item Inspector / Sample browser), src/main/library/musicAnalysis*.ts, src/shared/music/musicAnalysisStore.ts, new test files, docs/help (new page + COVERAGE row), docs/spec/2026-11-17-music-analysis-detectors.md
Must-not-touch: stable checkout/data; runner/release scripts; src/shared/music/musicDetect.ts DSP (except a bug fix with a fixture); planning/queue*
Tests: npm run typecheck; test/musicAnalysis*.test.ts + new UI test; full npm test + build before the last commit; 1-2 harness shots
Patent: planning/legal/PATENT-CHECKLIST.md section E ("Key & chords", "Detect tempo") â€” UI names exactly these neutral names

# Goal
Make NF-6 usable: show detected tempo/beats, key and chords with confidence for a Library audio item, let the user correct them (and reset to detected), and keep protected items' corrections safe across lock/restart.

## Checkpoints
1. UI: on a Library audio item (Inspector or Sample browser, whichever already hosts "Find loop"), an "Analyse" action (command registry id, Ctrl K findable) calling `window.api.library.musicDetect`; shows bpm + confidence, key + confidence, chord list (first N, with "no chord" as N). Corrections: bpm field with Halve / Double, key picker incl. "No key", chord label edit over a selected segment, "Reset to detected" (`musicCorrect(id, null)`). Shared components + tokens only; every theme; low confidence shown as a muted "uncertain" chip, not a paragraph. Done when a UI test drives detect -> correct -> reset against a fake api, and 1-2 harness shots exist (self-review table vs the design standard).
2. Protected corrections persistence: store protected items' detection + correction encrypted with the area/domain key (pattern: `encryptedPeakStore` in src/main/audioPeaks.ts), never the shared cache or the profile app file; readable only while the area is unlocked. Done when a test shows no plaintext on disk and lock -> unlock -> correction still there.
3. Help: docs/help page "Detect tempo and Key & chords" (what it does, confidence, how to correct, protected-item behaviour, known limits from the spec doc), COVERAGE row, offline help regenerated; harness shots in the page. Done when help tests pass.

## Manager decisions
- Analysis stays on request (no background auto-analysis) in this task.
- Analysis never runs on the main or audio thread (worker exists: src/main/workers/music-worker.ts).
- Automation exposure of the new command id: only if stated in the report (exposed-commands.json is security-reviewed).
