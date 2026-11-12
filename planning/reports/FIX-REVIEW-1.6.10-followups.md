# FIX-REVIEW-1.6.10-followups

Agent: Claude
Result: done

Planning/docs only; no product code, no tests needed (no docs contract changed).

## What changed
1. Release headers: MX5a, MX5b (queue-gated), MX5c, MX5c1, 35201a, 3553a now `Release: 1.6.11`. Verified: Grep `^Release: 1\.6\.10` over those six files returns no matches.
2. 3553a: added checkpoint 3a (self-built Linux ffmpeg/ffprobe + corresponding source, `ci:packaged-service linux` fails without them or without "montage-mirage") and 3b (release-platforms.yml targets nikyelizabeth/montage-maker-releases explicitly, workflow_dispatch, never publishes a draft, token = owner credential item), each with a done-when test. Checkpoint 3 marked "waiting on GitHub Actions enablement (owner)". Note added that PQ5 report line 11 ("ffmpeg-static provides ffmpeg") is wrong (package.json:100-102 excludes it); old report unchanged.
3. MX-5: MX5b cp2 now "after polarity, before the insert chain (pre-fader)"; MX5c gained a checkpoint for plugin slot editor via DAW-E5 broker (Depends 3550a for it only, skip-with-note allowed); new `planning/queue/3551d-MX5d-plugin-reported-gain-reduction.md` (sonnet, 1.6.11, Depends MX5a + 3530a, 4 checkpoints with done-when); MX5a "Manager decisions" now points to 3551d.
4. docs/roadmap/DAW-TRACEABILITY-2026-11-04.md: authoritative table rows 1.6.10 / 1.6.11 updated per the task; the old 1.6.10 row kept as a "(history, superseded)" row (no history deleted). Verified by Grep for "1.6.10" and "3551".

## Commits
See CODEX-LOG line / git log subject "1.6.10 review: FIX-REVIEW-1.6.10-followups ... (Claude)".

## Manager
- planning/roadmap/RELEASE-MAP.md:10 still has the stale 1.6.10 row (manager-owned; not edited).
- Queue renames (manager-owned): MX5a/MX5c/MX5c1 -> 3551a/3551c/3551c1 and MX5b (queue-gated) -> 3551b so they sort in the 1.6.11 range; 3551d already uses that prefix. Note: Depends/ids inside the files still say MX5*.

## Deviations
None. Unrelated dirty/deleted queue files in the working tree were present on entry and were not committed.
