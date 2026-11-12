# REVIEW-1.6.10 (read-only review of haiku / partial-on-sonnet tasks)

Agent: claude-opus
Result: done (review written; fixes queued as planning/queue/3511z0a-FIX-REVIEW-1.6.10-followups.md)
Date: 2026-11-11
Product code changed: none.

## Journey status
No journey change (review only).

## Task list re-checked
Rule in the task: haiku tasks of 1.6.10 + any 1.6.10 task that came back partial on sonnet.

| Task | Model | Result | Source |
|---|---|---|---|
| MX5-strip-inserts-sends-gr (3551) | haiku (commit dbf1c227, Co-Authored-By Claude Haiku) | partial (cp0 only; follow-ups MX5a, MX5b gated, MX5c, MX5c1) | planning/reports/MX5-strip-inserts-sends-gr.md |
| PQ5-linux-package-publish (3553) | sonnet (commit 274d9a66) | partial (follow-up 3553a) | planning/reports/PQ5-linux-package-publish.md |

Checked and NOT in the list: DAW-E2..E5 (opus), PQ5-linux-safestorage-guard (sonnet, done), UIREVIEW-UX-shortcut-presets (opus). No queued 1.6.10 task has `Model: haiku` except the gate files 3511z2 prep / 3511z3 R-release (runner-run, out of scope).

## Blockers (fix before QA-1.6.10 / prep-1.6.10)

B1. **1.6.10 scope is out of date in the queue and in the traceability map.** Manager 2026-11-10 04:40 (CURRENT-RULES) moved plugins, packaging and "the rest of the old 1.6.10 list" to 1.6.11; 1.6.10 is now Music Video timing (3500b/c), UI audit batch, small UX items, accent/avatar, Normal/Advanced export + lane B items. But these queue files still say `Release: 1.6.10`:
- planning/queue/MX5a-strip-gain-reduction-meters.md:7, MX5c-strip-insert-send-slots-ui.md:7, MX5c1-UIREVIEW-MX5c-strip-insert-send-slots-ui.md, planning/queue-gated/MX5b-strip-stereo-width-model-native.md:7
- planning/queue/35201a-FIX-DAW-E2-plugins-dialog-review.md, planning/queue/3553a-PQ5-linux-first-ci-run.md:6
Release gates key off `Release:` (lane A skips a gate while tasks with that release are parked/queued); stale headers can hold or mis-scope QA-1.6.10. Fix: set `Release: 1.6.11` on those files (they already sort after 3511z2-prep-1.6.10). This task's own text (CODEX-TASK.md "Release split ... 1.6.10 = plugin scanning ...") is the old scope too.

B2. **Linux packages ship no FFmpeg/ffprobe, and the report says the opposite.** PQ5 report line 11: "Linux ships mm-audio-service only (ffmpeg-static from npm provides ffmpeg)". package.json:100-102 excludes `node_modules/ffmpeg-static/ffmpeg` and `ffprobe-static/bin/**` for every platform, and `build.linux.extraResources` (package.json:180-185) adds only `mm-audio-service`. A Linux build therefore has no ffmpeg/ffprobe (import/export broken). Shipping ffmpeg-static instead would break the owner FFmpeg decision (2026-11-09 13:15, option A: self-built pinned ffmpeg + corresponding source archive with every release; release gate requires `montage-mirage` in `ffmpeg -version`). 3553a does not mention FFmpeg at all, and `ci:packaged-service` does not check for it. Fix in 3553a: add a checkpoint "Linux FFmpeg = self-built from scripts/ffmpeg (same pinned source + corresponding-source archive), added to build.linux.extraResources; packaged-service check fails without it". Severity: high for any Linux distribution; not a 1.6.10 blocker once B1 moves PQ5 to 1.6.11, but must block the first Linux upload.

## Per-task verdicts

### MX5-strip-inserts-sends-gr (haiku): **needs change** (follow-up texts, not the committed code)

Acceptance vs addendum (planning/roadmap/ADDENDUM-AUDIO-MIXER-2026-11-06.txt:11): "insert and send slots visible on each strip (add, bypass, reorder, open editor), gain-reduction meters for compressors (built-in and plugins that report it), phase invert and stereo width per channel."

| Addendum item | Covered by | Verdict |
|---|---|---|
| insert slots: add, bypass, reorder | MX5c cp1 (mount InsertStrip) | pass |
| insert slots: **open editor** (plugin editor, DAW-E5) | MX5c cp1 opens the built-in InsertStrip parameter editor only; plugin editor windows are 3550a (DAW-E5 remainder) and no task links strip slot -> plugin editor | **needs change**: MX5c should add "a plugin insert slot opens its editor through the DAW-E5 broker once 3550a lands (Depends: 3550a for that checkpoint)" or a separate follow-up |
| send slots | MX5c cp2 | pass |
| GR meters, built-in compressors | MX5a cp1-3 | pass |
| GR meters, **plugins that report it** | MX5a "Manager decisions" (MX5a.md:29) excludes it "until the DAW-E3 host surface"; DAW-E3 is done/partial (b4128f7a) and no queue file owns plugin GR | **needs change**: queue a follow-up (plugin-reported GR, after 3530a) so the addendum item is not silently dropped |
| phase invert | exists already (MusicTrack.invert, mixer button) | pass |
| stereo width per channel | stereoWidth.ts + MX5b (gated G4) | pass |
| "automatable" (task goal, not in the addendum) | MX5b cp4 allows "record as follow-up" | pass (addendum does not require it) |

MX5b inconsistency: cp2 (MX5b.md:24) "after polarity and before the inserts' sends" vs Manager decisions (MX5b.md:34) "polarity, then width, then inserts (pre-fader)". Fix the cp2 text to "after polarity, before the insert chain" so the native builder has one order.

Tests deterministic: **pass**. test/stereoWidth.test.ts uses fixed fixture frames, pure maths, no clock/random/IO; tolerances 1e-9 (double) and 1e-6 with `Math.fround` for Float32 buffers. Nit: test/stereoWidth.test.ts:7 calls `[0.8, 0.2]` "a hard-left-only frame"; it is a left-weighted frame (cosmetic).

Reference maths: correct M/S (mid kept, side × width; width 1 unity, 0 mono, L=R unchanged). Note for MX5b: width 2 raises peak level for wide sources (|L|=0.8,R=0.2 -> 1.1); no clamp is correct for a float engine but the meter/limiter path must not assume <= 1.

Security: **pass**. No plugin/Library-key rule is touched; MX5a keeps "RT thread never waits on IPC/disk/locks"; MX5c Must-not-touch covers audioInserts.ts and model.ts; MX5b correctly gated (G4, senior-engineer before native).

Queue ordering: MX5a/MX5c/MX5c1 file names start with "MX5", which sorts after every numeric prefix (after 3599-R-release-1.6.11 and the 4xxx/5xxx PLANs). CURRENT-RULES "Queue naming": follow-ups use the parent prefix (3551 -> 3551a...). **Manager: rename** MX5a -> 3551a-..., MX5c -> 3551c-..., MX5c1 -> 3551c1-..., queue-gated MX5b -> 3551b-... (agents cannot move files).

### PQ5-linux-package-publish (sonnet, partial): **needs change** (3553a)

- B2 above (FFmpeg on Linux): high.
- Workflow target repo mismatch (high for the updater): `.github/workflows/release-platforms.yml:6-8` triggers on `release: published` **in the source repo** (origin = nikyelizabeth/montage-maker) and uploads with `--repo "$GITHUB_REPOSITORY"` (:73), but releases and the electron-updater feed live in `nikyelizabeth/montage-maker-releases` (package.json:204-210). The trigger never fires for release-auto's releases, and a manual upload would land in the wrong repo, so AppImage auto-update would not find latest-linux.yml. 3553a cp5 would only catch this with a real feed test. Fix: workflow_dispatch-only with the releases repo as explicit target (needs a token scoped to that repo: owner/credential item -> "needs owner" for the secret only), and never publish a draft (owner rule: drafts until PUBLIC-RELEASE-OK).
- 3553a cp1/cp3 depend on GitHub Actions, which needs an owner decision (CURRENT-RULES 06:10: PROC-ci-first-green-runs in queue-hold). Fix: cp1 WSL path first; mark cp3 (CI green) "waiting on Actions enablement", not a stop reason for the rest.
- Acceptance vs addendum: PQ-5 Linux packaging + deb/AppImage + updater + honest beta docs: covered (cp1-5). Tests deterministic: the 62 unit tests are pure (path detection, updater checker); pass.
- Security: notice-only updater on .deb refuses downloads (good); no safeStorage change (the guard is the separate, done task e0173e58). Linux plugin scanning/hosting stays out (3553a.md:22): **pass**.

## Traceability (docs/roadmap/DAW-TRACEABILITY-2026-11-04.md): **needs change**
- Row 13 (authoritative table) still maps 1.6.10 = "Plugins: VST3 scan/hosting/state/editors, strip inserts/sends, Linux + macOS beta downloads | 3520-3559", contradicting the manager 1.6.10 scope of 2026-11-10 04:40. 1.6.10 tasks 3500b/c, 3490a-h, 3505/3506/3508/3510/3511, 3511a, 3554b/c/d (shortcut presets, help, notifications) are not mapped; row 14 (1.6.11) lacks the plugin/packaging items moved there.
- Row 13 also omits items row 74 had (state/missing recovery, GR/phase/width, Linux guard).
- planning/roadmap/RELEASE-MAP.md:10 has the same stale 1.6.10 row (manager-owned).
Not edited here (docs file shared with lanes B/C; release mapping is a manager decision). Proposed text is in the follow-up task.

## Recommendations (ranked)
1. B1: set `Release: 1.6.11` on MX5a/b/c/c1, 35201a, 3553a; update the traceability/RELEASE-MAP 1.6.10 rows. (follow-up cp1, cp4)
2. B2 + workflow repo mismatch: amend 3553a with FFmpeg and release-repo checkpoints. (follow-up cp2)
3. Queue plugin-reported GR and the strip-slot -> plugin-editor link so the MX-5 addendum items are owned. (follow-up cp3)
4. Fix MX5b cp2 order wording. (follow-up cp3)
5. Manager: rename MX5* queue files to 3551* prefixes.

## Checks run
Read-only review; no tests needed for review conclusions. Evidence: `git log` (commits dbf1c227, 274d9a66, e0173e58 and their Co-Authored-By lines), `git remote -v` (origin nikyelizabeth/montage-maker), file/line reads cited above.

## Manager: delete / move
- Rename (move) planning/queue/MX5a-strip-gain-reduction-meters.md -> 3551a-MX5a-strip-gain-reduction-meters.md, MX5c-... -> 3551c-..., MX5c1-... -> 3551c1-..., planning/queue-gated/MX5b-... -> 3551b-....

## Follow-ups
- planning/queue/3511z0a-FIX-REVIEW-1.6.10-followups.md (sonnet, planning/docs only)
