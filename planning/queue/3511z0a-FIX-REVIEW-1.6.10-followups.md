# Task

Status: queued
Model: sonnet
Agents: claude-sonnet
Id: FIX-REVIEW-1.6.10-followups
Release: 1.6.10
Lane: A
Size: small
Depends: REVIEW-1.6.10
Owns: planning/queue/MX5a-strip-gain-reduction-meters.md, planning/queue/MX5c-strip-insert-send-slots-ui.md, planning/queue/MX5c1-UIREVIEW-MX5c-strip-insert-send-slots-ui.md, planning/queue-gated/MX5b-strip-stereo-width-model-native.md, planning/queue/35201a-FIX-DAW-E2-plugins-dialog-review.md, planning/queue/3553a-PQ5-linux-first-ci-run.md, new planning/queue/3551d-*.md, docs/roadmap/DAW-TRACEABILITY-2026-11-04.md
Must-not-touch: src/, native/, package.json, .github/, planning/roadmap/RELEASE-MAP.md (manager), run-agents/runner files, queue file renames/deletes (manager)

## Goal
Apply the REVIEW-1.6.10 findings (planning/reports/REVIEW-1.6.10.md) to the queued task texts and the traceability map. Planning/docs only; no product code.

## Checkpoints
1. Release headers: set `Release: 1.6.11` in MX5a, MX5b (queue-gated), MX5c, MX5c1, 35201a, 3553a (manager 2026-11-10 04:40 moved plugins/packaging to 1.6.11). Done when: `Grep "Release: 1.6.10"` over planning/queue and planning/queue-gated lists none of these six files.
2. 3553a: add checkpoints (a) "Linux FFmpeg/ffprobe = self-built from scripts/ffmpeg with the same pinned source + corresponding-source archive (owner option A), added to build.linux.extraResources; `ci:packaged-service linux` fails when ffmpeg/ffprobe are missing or `ffmpeg -version` lacks montage-mirage"; (b) "release-platforms.yml targets nikyelizabeth/montage-maker-releases explicitly (workflow_dispatch; the source-repo `release: published` trigger never fires for release-auto releases); token for that repo = owner credential item; never publishes a draft". Mark the CI-green checkpoint "waiting on GitHub Actions enablement (owner)". Leave the old PQ5 report unchanged; add a note line in 3553a that report line 11 ("ffmpeg-static provides ffmpeg") is wrong (package.json:100-102 excludes it). Done when: 3553a contains both checkpoints with "done when" tests.
3. MX-5 coverage: (a) MX5b cp2 text -> "after polarity, before the insert chain (pre-fader)", matching its Manager decisions; (b) MX5c: add a checkpoint "a plugin insert slot opens its editor through the DAW-E5 broker (Depends 3550a for this checkpoint only; skip with a note if 3550a is not done)"; (c) write planning/queue/3551d-MX5d-plugin-reported-gain-reduction.md (sonnet, Release 1.6.11, Depends MX5a + 3530a, full headers, checkpoints with done-when tests: host reads the VST3 plugin's reported GR off the audio thread, protocol field reuses MX5a's range check, strip meter shows it). Done when: the three texts exist; MX5a "Manager decisions" points to 3551d instead of "wait".
4. Traceability: in docs/roadmap/DAW-TRACEABILITY-2026-11-04.md authoritative table, row 1.6.10 -> "Music Video timing + song mix/beat cuts (3500b/c), UI audit batch (3490a-h), small UX items (3505/3506/3508/3510/3511), accent/avatar (3511a), shortcut presets/help/notifications (3554b-d), Normal/Advanced export; lane B items | manager scope 2026-11-10 04:40"; row 1.6.11 adds "VST3 scan/hosting/state/editors (3520-3550 remainders), strip inserts/sends/GR/phase/width (3551*), Linux + macOS beta downloads (3553a, 3554)". Keep the docs file a superset (no deletion of history rows). Done when: Grep "1.6.10" in that file shows the new row and Grep "3551" shows the MX-5 mapping under 1.6.11.
5. Report planning/reports/FIX-REVIEW-1.6.10-followups.md; list RELEASE-MAP.md:10 (stale 1.6.10 row) and the MX5* -> 3551* renames under "Manager".

## Rules
Planning/docs only. Commit "1.6.10 review: FIX-REVIEW-1.6.10-followups ... (Claude)"; `git add -f` for new planning/queue and planning/reports files. No tests needed (no code); run `npm run docs:map -- --check` only if a docs contract changes (it does not).

## Manager decisions (from REVIEW-1.6.10, already made)
- Follow manager scope 2026-11-10 04:40: plugins/MX-5/PQ-5 belong to 1.6.11; release headers follow it.
- Plugin-reported GR and plugin-editor-from-slot are owned by explicit tasks, not silently dropped (addendum MX-5 text).
- No product code, workflow or package.json change here; those live in 3553a.
- Codex decision: RELEASE-MAP.md is not edited by agents (manager-owned); listed for the manager.
