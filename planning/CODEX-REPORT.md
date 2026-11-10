# CODEX-REPORT: REVIEW-1.6.9

Agent: claude-opus
Result: done
Full report: planning/reports/REVIEW-1.6.9.md
Follow-up: planning/queue/3496b-FIX-REVIEW-1.6.9-followups.md (medium/low; QA-1.6.9 does not wait for it)

Journey status: music journey 1 is unchanged; no passing stage regressed. The 3462i reference production is a public-release gate only and is not run here.

- Gates: FFmpeg own build plus source archive are met, the RT 128-frame bar is met (1 h: 0 misses, 0 overruns), and no lane B 1.6.9 work is left.
- Fixed:
  - high: `shell:openPath` and `shell:showItem` now validate the path in main (new src/main/shellOpen.ts);
  - medium: restoring a plain snapshot seals it while encryption is on;
  - low: MIDI tempo and signature lists are capped;
  - low: MIDI export re-checks protection after the save dialog.
- Queued (3496b):
  - combine source and undo Library check;
  - seal old plain snapshots when encryption is turned on;
  - installPrevious guard;
  - PQ-3 starter names;
  - CARRY-5 video intent allowlist;
  - FLAC duration;
  - PQ-5 tracking rows.
- Tests:
  - typecheck clean;
  - MIDI 14/14;
  - snapshots and shell 19/19;
  - full npm test 3264 tests, 3263 pass, 0 fail, 1 skipped;
  - build OK;
  - lint:i18n OK;
  - MAP regenerated.
