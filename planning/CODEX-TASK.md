## STATE (updated 2026-11-22 by Claude)
Last commit: (this commit) 1.8.3 captions: 4925b cp2 harness check
Done: cp1 (stale flag + badge); cp2 (planning/app/checks/captions-4925b.mjs ALL PASS 9/9: Library More > Add captions, caption script in project, Text > Export .srt read back = cues; new test hooks MM_TEST_TRANSCRIPT / MM_TEST_SUBTITLE_PATH in src/shared/testHooks.ts). Finding: self-built vendor ffmpeg fails the Tier-1 analysis on videos/clip01.mp4 (exit -22), so the check runs with an empty cwd (ffmpeg-static); needs its own follow-up.
Next action: cp3 preview-vs-export frame diff with a burned-in caption (app.compare from lib/fresh.mjs); language-selection UI only if cheap; then report + set Status done.
Failing: none
Files in progress (uncommitted): none

Status: ready
Id: 4925b-CA-K9-timed-track-harness
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Depends: 4925-CA-K9-timed-track
Owns: src/renderer/ (caption stale badge, language choice UI), src/main/ (analysis-stale flag IPC), matching test/, docs/help/, planning/app/checks/, planning/app/shots/4925-*.png
Must-not-touch: stable checkout/data, runner/release scripts, other queue files
Tests: npm run typecheck; test/captions.test.ts; one in-app harness check via planning/hw.ps1

# Goal
Finish the remainder of 4925 (parent report planning/reports/4925-CA-K9-timed-track.md, "Not done").

## Numbered checkpoints
1. Main-side flag so the renderer can show a "transcript changed" badge on a captions script (captionsStale). Done when a unit test shows the flag flips after re-analysis and old projects are unchanged.
2. In-app harness check (copy fixtures to %TEMP%): Library More > Add captions on a transcribed item, then Text panel Export .srt. Screenshots planning/app/shots/4925-*.png (git add -f). Done when the .srt file content is read back and matches the cues.
3. Preview frame vs same frame of a real export with a burned-in caption: report pixel difference. Language selection UI if cheap. Commit `1.8.3 captions: 4925b ... (Claude)`.

## Manager decisions
- Protected-media captions stay deferred (fail closed).
- Burn-in uses the unchanged text path; no new render code.


## Runner automatic check FAILED (2026-11-22T08:14:59)
After commit(s) ed6ca50..de36895: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261122-081453.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

