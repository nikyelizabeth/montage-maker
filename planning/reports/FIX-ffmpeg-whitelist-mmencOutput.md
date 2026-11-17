# FIX-ffmpeg-whitelist-mmencOutput
Agent: claude
Result: partial (whitelist fix done; full npm test still has 7 failures outside this task, listed below)

## Fix
`test/ffmpegProtocolWhitelist.test.ts`: added a recorded decision for `src/main/mmencOutput.ts` (test not loosened).
`src/main/mmencOutput.ts` already passes an explicit `-protocol_whitelist mmenc,file` (line ~102), writes only `mmenc:<dst>.part`, key on fd 3, no network protocol. No source change needed.
Note: `-protocol_whitelist` sits before `...run.args`, so it governs the first input only; the helper has no caller yet. When a caller is added, its input args must go through `localArgs` (as sealedOutput.ts does). Recorded in the SITES entry.

`node --import ./test/ts-hooks.mjs --test test/ffmpegProtocolWhitelist.test.ts`: 5 pass, 0 fail.

## test:rt (idle-ish PC), twice
Run 1: ALL PASSED (worst join 0.7-1.5 ms, perf overhead medians +3.0 % / -4.8 %).
Run 2: ALL PASSED (worst join up to 46 ms at 7 workers, 0-worker overhead +9.3 % with 1/5 trials over 15 %, still within bound).
Not failing here; the earlier failure was load-induced. Timing is clearly noisy (worst join varied 1.5 ms -> 46 ms between runs) so multicore worst-join and perf-timing overhead remain timing-sensitive candidates. Budgets unchanged. FLAKY-CANDIDATES.md already has uncommitted edits by someone else, so I did not touch it.

## Full npm test: 5207 tests, 5192 pass, 7 fail, 8 skipped
Failing (not related to the whitelist change; vendored ffmpeg looks mid-rebuild / lacks the mmenc output options):
- test/mmencOutput.test.ts: sealed output mp4/webm/mkv: `Option mmenc_keyfd not found.` The test is meant to skip when ffmpeg lacks write support (commit 570c49a6c: "3 skip without rebuilt ffmpeg"); its probe wrongly sees this ffmpeg as capable. Needs a probe that checks for `mmenc_keyfd` (test/mmencOutput.test.ts, not in this task's Owns).
- real FFV1 round trip on this PC; PQ metadata x265 (mastering display/MaxCLL); single pass vs picture stream + copy mux; real public-safe segment chain FFV1: not investigated (ffmpeg build/encoder availability suspected after the owner's FFmpeg rebuild).
Individually test/sealedOutput.test.ts passes 12/12.

## Follow-ups
Fix the mmencOutput test skip probe; re-run the 4 ffmpeg-real tests once the owner's ffmpeg build is final.
