## STATE (updated 2026-11-20 by claude-opus)
Last commit: eadb9905f FIX-1.6.12-rt-graph-reclaim: reclaim checks applied before current/fading gens + rt stress test
Done: 1, 2, 3 (re-promoted: fix on HEAD, reclaimrace re-run ALL PASSED, 0 reclaimed-while-referenced)
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

Status: done
Model: opus
Agents: claude-opus
Id: FIX-1.6.12-rt-graph-reclaim
Release: 1.6.12
Lane: A
Size: small
Depends: REVIEW-1.6.12-full
Owns: native/audio-service/src/RtEngine.h, native/audio-service/test/rt_test.cpp, planning/reports/FIX-1.6.12-rt-graph-reclaim.md
Must-not-touch: runner/release scripts, stable install, any other native file
Tests: npm run build:native; mm-rt-test (or the rt_test ctest target); full npm run test:native once before the last commit
Patent: none known

# 3716a3 FIX: graph reclaim can free the graph the audio thread just swapped to (HIGH, REVIEW-1.6.12-full finding H1)

## Problem
`Controller::reclaim()` (native/audio-service/src/RtEngine.h ~3722) loads `c = engine.currentGen()` and `o = engine.fadingGen()`
ONCE, then erases every graph with `applied && gen != c && gen != o`. The audio thread's Swap (`Engine::apply`, ~1851-1866)
stores `oldGen = A`, then `curGen = B`, then `B->applied = true`.

Interleaving: control loads `c = A` (before `curGen = B`), audio stores `curGen = B` and `B->applied = true`, control loads
`o = A`, then the lambda sees `B->applied == true`, `B->gen != A` -> **B is deleted while the audio thread renders it**
(use-after-free on the RT thread; crash or heap corruption). `reclaim()` runs after every `setGraph`, so any edit during playback
can hit the window. Present since 1.6.5 (bb31adaf5); not a 1.6.12 regression, but must be fixed before the 1.6.12 release.

The automation reclaim right below already uses the safe order (load `applied` first, then current/fading serials).

## Checkpoints
1. Change the graph reclaim to the same order as the automation reclaim: per graph, `if (!g->applied.load()) return false;`
   THEN load `currentGen()` and `fadingGen()` (seq_cst, as now) and keep the graph if it matches either. Add a comment on the
   ordering argument (applied(B) observed => curGen=B already visible, because the audio thread stores curGen before applied).
   Done when: the code matches and builds (`npm run build:native`).
2. Test in rt_test.cpp: a deterministic test of the ordering (e.g. a test seam that lets the test perform the audio-side swap
   steps between reclaim's loads, or a stress test: render thread swapping + control thread setGraph/reclaim in a loop for a
   few seconds under ASan if available; must not crash). Done when: the test fails (or is shown to hit the window) on the old
   order and passes on the new one, and the rt target passes.
3. Full `npm run test:native` once; report planning/reports/FIX-1.6.12-rt-graph-reclaim.md; CODEX-LOG line; Status done.

## Manager decisions
- Minimal change only; no refactor of the swap protocol.
- If a deterministic test seam would need production-code hooks beyond a test-only friend/accessor, prefer the stress test and
  say so in the report.
