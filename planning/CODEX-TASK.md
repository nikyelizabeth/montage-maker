## STATE (updated 2026-11-22T16:45:00Z by cursor)
Last commit: 51b00c7dc (allowlist fix; final report commit pending)
Done: cp1–cp3 — pins, WhisperHost, fixtures, Captions UI/help, typecheck, full npm test #1 6947/0, build ok
Next action: none (task done)
Failing: none (full npm test #2 had unrelated flaky dsp denormal check)
Files in progress (uncommitted): planning report/STATE/log only

# Task

Status: done
Model: sonnet
Id: 4924-CA-K9-runtime-followup
Release: 1.8.3
Lane: A
Size: medium
Depends: none
Owns: src/shared/models.ts, src/shared/ai.ts, src/shared/mediaIndex.ts, src/shared/settingsSections.ts, src/shared/notices.ts (if needed), src/main/models/, src/main/ai/zipExtract.ts, src/main/ai/whisperTranscriber.ts, src/main/ai/llamaServer.ts (reuse only), src/main/index.ts (wire only), src/main/library/indexer.ts (protected refuse only if needed), src/preload/index.ts (if API), src/renderer/src/components/ModelDialog.tsx, src/renderer/src/components/PreferencesDialog.tsx, src/renderer/src/components/CaptionsSettingsSection.tsx, matching test/, docs/help/, docs/DEPENDENCIES.md, docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md, docs/FLAGS.md, docs/DEBT.md, planning/roadmap/DEFERRED-FEATURES.md, planning/reports/, planning/CODEX-TASK.md, planning/CODEX-REPORT.md, planning/CODEX-LOG.md
Output: 388f9e597, 51b00c7dc (+ final report sha)

## Goal
Finish everything the report planning/reports/4924-CA-K9-runtime.md lists as deferred, not started, follow-up, needs owner or untested (report Result: blocked). Created automatically by the runner after the original task stopped making progress.

## Standing decision rule (owner 2026-11-07, final)
Do NOT stop with needs owner for design choices: pick the safest in-scope option (CURRENT-RULES Decisions), record it as a Codex decision and continue. Replace manual/hardware checks with automated checks where possible; label the rest hardware unverified (not a blocker). Only a purchase, licence, legal or credential item may be skipped: add a planning/roadmap/DEFERRED-FEATURES.md row for it. If more remains when you finish, write the next follow-up queue file yourself (see CURRENT-RULES) and set Status: done.

## Source report
# 4924-CA-K9-runtime report
Agent: cursor
Result: blocked

## What was done
Checkpoint 1 audit (earlier session): the Transcriber hook is `registerTranscriber`/`currentTranscriber` in `src/shared/mediaIndex.ts:34-40`. The download infrastructure is `src/main/models/{manager,download}.ts` plus the `MODELS` pins in `src/shared/models.ts`. The engine candidate is whisper.cpp (MIT) with the ggml-base multilingual model (MIT weights). No whisper entry exists yet in the repo or in docs/DEPENDENCIES.md.

## Blocker
Pinning the engine needs the whisper.cpp Windows release tag, asset sizes and GitHub `digest` values, plus the model's HF commit and LFS sha256. Both sessions ran in Bash don't-ask mode. `gh api repos/ggml-org/whisper.cpp/releases/latest` was denied in this session, and there is no other network tool. I did not invent digests, and no code was changed. No tests were run, so there is no test output to quote.

## Needs a human
Run with network access (gh or curl allowed), or paste the tag, asset names, sizes, digests and model sha256 into the task. After that, checkpoint 1 can finish and checkpoints 2 and 3 can follow.

## Not done
- DEPENDENCIES.md licence row
- Pinned MODELS entries
- Checkpoint 2 fixtures (tamper, offline, cancel, lock, retry)
- Full test run and build

Follow-up queue file: none created. Checkpoints 1-3 stay in this task, which stays `Status: ready`.

