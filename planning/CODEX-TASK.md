## STATE (updated 2026-11-22 by Claude)
Last commit: (this commit) 1.8.3 captions: 4925b fix lint:boundaries (stale check moved to store/texts.ts isCaptionStale; typecheck + lint:boundaries pass)
Done: cp1 (staleCaptionIds + libraryAnalysisSources + IPC text:captionSources + window.api.text.captionSources; test/captions.test.ts 7/7, typecheck clean); "Transcript changed" badge in TextPanel (data-testid captions-stale), typecheck clean
Next action: cp2 in-app harness check (Add captions + Export .srt read-back, copy fixtures to %TEMP%, via planning/hw.ps1), then cp3 frame diff.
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

