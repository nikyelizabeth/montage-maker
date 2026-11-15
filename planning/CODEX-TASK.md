# Task
## STATE (updated 2026-11-14 by claude)
Last commit: see git log (1.6.12 mastering: R12b-targets-ui-b cp1 shots + COVERAGE)
Done: cp1 complete: part A (loudnessPresets + test 4/4), part B (MixerPanel picker + readout, help page), harness check planning/app/checks/r12b-targets-ui-b.mjs 5/5, screenshots, help image, COVERAGE entry.
Next action: none; task done.
Failing: full npm test 2 fail, neither from this change and both outside Owns (see report planning/reports/R12b-targets-ui-b.md): (1) test/ffmpegProtocolWhitelist.test.ts "every direct FFmpeg spawn site has a recorded whitelist decision": src/main/mmencInput.ts and src/main/sealedOutput.ts not in the whitelist (security test, not weakened here); (2) test/homeProjectsPerf.test.ts timing flake 52.64ms vs 50ms.
Files in progress (uncommitted): none from this task
Status: done
Overlap-ok: yes (manager 2026-11-14: new files / narrow Owns; lane A is on 1.6.11 gif-convert, QA, key vault)
Model: haiku
Id: R12b-targets-ui-b
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A (manager 2026-11-14)
Size: small
Depends: R12b-targets-sources; R12b-meter-place-MT1
Owns: src/renderer/src/components/MixerPanel.tsx (target preset select + readout mount only), src/shared/montage/audio.ts (preset field only), src/renderer/**/loudness* (mastering target presets UI only), src/shared/**/loudnessPresets*, test/**/loudness*, docs/help/**/loudness*
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched
Start-NOW: no
Cursor-suitable: no

# Goal
MX-9 UI: one-click platform loudness targets using LUFS/TP meters; show measured result + what platform will do.

## Checkpoints
1. Presets apply + readout. Done when tests+shots; values match sources doc.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

## Manager notes (2026-11-14)
- Shared UI components only (no raw controls); menus fully visible; approved mockup intent kept.
- Help pages: no third-party product or trademark names.
- One undo step per user action; RT-safe; protected projects stay encrypted, no plaintext temp files.
- npm run typecheck && npm test && npm run lint:boundaries before each commit; one commit per checkpoint.




## Manager 2026-11-14 07:05
MT1 IS DONE: R12b-meter-place-MT1 = DAW-GAP-MT1-meter-engine (cp1-cp4 done 2026-11-11, report planning/reports/DAW-GAP-MT1-meter-engine.md). R12a-contract-audit is not a Depends of this task. If R12b-targets-sources (docs table) is missing, write it as cp0 in this task. Do not report waiting for these.




## Manager 2026-11-14 17:53
Owns extended as requested (MixerPanel.tsx mount, montage/audio.ts preset field). MT1 done. Proceed.


## Moved from lane B (2026-11-14T18:37:17)
Reason: blocked in lane B. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

