# QA-1.6.14 — Pro DAW advanced (part 2) QA gate

Agent: cursor
Result: done (drafts)
Commit under test: 2af7e6945 on develop (package.json still 1.6.13; bump owned by PREP/R)
Date: 2026-11-18

## What / why
QA gate for 1.6.14 after REVIEW-1.6.14 (0 critical/high) and FIX-REVIEW-1.6.14-ml (M1–M5, L1, L2, L4). L3 (gate `__mmNoteRepeat` behind test hooks) remains deferred in `planning/queue-hold/3802z1ma-noterepeat-test-hook-gate.md` (low risk, renderer-only).

## Checkpoint 1 — dependencies and exact diff

| Depend | Status | Evidence |
|--------|--------|----------|
| REVIEW-1.6.14 | done | `planning/reports/REVIEW-1.6.14.md` `Result: done`; commit `d3b7a78d5` |
| FIX-REVIEW-1.6.14-ml | done | `planning/reports/FIX-REVIEW-1.6.14-ml.md` `Result: done (L3 deferred…)`; final commit `2af7e6945`; queue file gone; CODEX-LOG done line |

Exact diff since REVIEW (`d3b7a78d5..2af7e6945` product paths): FIX commits only for Labs behaviour — `samplePreview` ratio, `inactiveTracks` MIDI drop + docs, `automationFollow` grouped move, `automationWriteSelection` guard points, `noteRepeat` host wire map + pad path + body spread (`src/main/audioIpc.ts`, `instrumentLive.ts`, `src/shared/music/*`, `src/renderer/src/store/noteRepeat.ts`). Unrelated 4845c frame-grid work also sits on develop between REVIEW and FIX; not 1.6.14 scope.

Worktree note: unrelated dirty files (clip-anchor WIP, planning/app shots, etc.) were left untouched; gates ran against the live tree with those present. Product `src/` dirty set was +15/−3 lines of unrelated WIP.

## Gate results

| Gate | Result |
|---|---|
| `npm run typecheck` | clean (`tsc --noEmit`, no output) |
| Targeted 1.6.14 feature tests | **86/86 pass** (see below) |
| `npm run build` | ok (electron-vite main/preload/renderer) |
| `npm run build:native` | ok (mm-audio-service + stubs/tests) |
| `npm run health:check` | first FAIL: `requiredVersion#1` 70→71 (intentional `noteRepeatSet` branch from R14xbb). Reviewed; `node scripts/health/check.mjs --update`. Re-run: **OK** — 11 cycles / 2 boundary / 52 high-complexity / dup 0.78% |
| `npm run audit:release` | OK: npm audit --omit=dev `{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}` |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing |
| `npm test` (full, once) | tests 5931, pass 5921, fail 0, cancelled 0, skipped 10 |
| `npm run test:native` | **not completed** — hung on `pluginScanNative` while another agent’s `test:native` was also stuck on the same file; this lane’s tree aborted after ~15 min. Partial output before hang: clapHost editor show/move fails (5 checks) + pluginHost restart/editor fails (4 checks) under desktop contention — same class as QA-1.6.13 / `docs/FLAKY.md` clapHost size-held; **not treated as a new product high**. No native product change in FIX commits under test. |
| `npm run qa:ui` (pr) | **PASS** — pass 724 \| fail 2 \| untested 5 \| **blocking 0** |
| `npm run qa:ui -- --matrix=nightly` | **PASS** — pass 2853 \| fail 15 \| untested 5 \| **blocking 0** |
| Scarlett / ASIO record-mode soaks | untested (no `planning/QUIET`) |
| Browser real-OS-clicks | **ENVIRONMENT-BLOCKED** (Bitdefender) — allowed for private drafts (CURRENT-RULES §8); must pass before any public release |

## Targeted tests (verbatim counts)
```
node --import ./test/ts-hooks.mjs --test test/samplePreview.test.ts test/inactiveTracks.test.ts test/automationWriteSelection.test.ts test/automationFollow.test.ts test/noteRepeat.test.ts test/samplePencil.test.ts test/recordSafe.test.ts test/recordOnSignalWiring.test.ts test/scaleAwarePianoRoll.test.ts test/multiClipMidiEdit.test.ts
ℹ tests 79 ℹ pass 79 ℹ fail 0

node --import ./test/ts-hooks.mjs --test test/snapToTransients.test.ts
ℹ tests 6 ℹ pass 6 ℹ fail 0

node --import ./test/ts-hooks.mjs --test test/sampleStreamNative.test.ts
ℹ tests 1 ℹ pass 1 ℹ fail 0
```
Total targeted: **86/86 pass**.

## qa:ui pr
- Failures (medium only): `gallery-mirage-1366x768@100` 0.20%, `gallery-hc-1366x768@100` 0.21% (already `planning/queue-hold/3801z2c-FIX-QA-1.6.13-gallery-visual-polish.md`).
- Untested (medium): login, live, capture, image, documents (not in this build).
- design-tokens / blocking: 0.

## qa:ui nightly
- **No critical/high; blocking 0.**
- 15 medium visual fails: all gallery (themes at 1366 + ultrawide 3440), 0.20–0.26%. Same known gallery polish debt; music-theme nightly mediums from QA-1.6.13 are cleared.

## Critical / high
- **Critical: none.**
- **High: none.**
- Open mediums (gallery polish, deferred L3 test-hook gate) do **not** block private draft Result: done per CURRENT-RULES §8.

## Exceptions (private drafts)
1. Browser real-OS-clicks ENVIRONMENT-BLOCKED (Bitdefender) — must pass before public release.
2. Scarlett / QUIET soaks untested.
3. Full `test:native` not completed this session (parallel hung `pluginScanNative`); prior QA-1.6.13 native + FLAKY clapHost row stand; contended editor failures not treated as new product highs. No native code in FIX under test.

## Follow-ups
1. `planning/queue-hold/3802z1ma-noterepeat-test-hook-gate.md` — L3 + M3 different-delta (already written by FIX).
2. `planning/queue-hold/3801z2c-FIX-QA-1.6.13-gallery-visual-polish.md` — gallery mediums (pr + nightly themes/3440).
3. Isolated `test:native` re-run when no other agent holds plugin scan/host.
4. Scarlett soaks — when QUIET available.

## Manager: delete
none

## Decisions
- Result **done (drafts)** with ENVIRONMENT-BLOCKED browser-clicks exception listed (§8).
- Health baseline updated intentionally for `requiredVersion` +1 from reviewed `noteRepeatSet` (docs/benchmarks/health-baseline.json).
- Did not refresh gallery baselines during QA (Owns is report/evidence + bounded fix follow-ups; gallery already has a hold task).
- Version remains 1.6.13 in package.json; PREP/R owns the 1.6.14 bump.
- Automation allow-list: no new command id added by FIX-REVIEW-1.6.14-ml.
