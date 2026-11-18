## STATE (updated 2026-11-18T04:45:00Z by cursor)
Last commit: (this commit) FIX-REVIEW-1.6.13-ml
Done: M1 live record-safe sync + tests; M2 mainProtected OR; L1 shuttle keydown/blur; L2 omit recordOnSignal while recording; L3 restore cache; L4 seal damaged plaintext; L5 preload comment; typecheck clean; targeted 41/41; full npm test 5877/5867/0 fail/10 skip; report written
Next action: none — task done
Failing: none
Files in progress (uncommitted): none

# 3801z2a FIX-REVIEW-1.6.13-ml: medium/low findings of REVIEW-1.6.13

Id: FIX-REVIEW-1.6.13-ml
Status: done
Model: opus
Agents: claude-opus,cursor
Release: 1.6.13
Lane: A
Size: small
Depends: REVIEW-1.6.13
Patent: none known
Overlap-ok: yes (additive-only for shared files)
1. **M1.** Record-safe / record-on-signal changes on an armed strip reach the service (including after undo/redo), with record-on-signal not sent while recording. Done when: recordOnSignalWiring tests cover "safe on while armed → service disarms".
2. **M2.** `trackPresets:save` / `mixTemplates:save` use main's protection signal OR the renderer flag. Done when: the tests "renderer says false, keyring has an unlocked project → refused / stored protected" pass.
3. **L1 + L2.** The shuttle K-held flag is set only from keydown and cleared on blur. Arming does not send `recordOnSignal` during a take. Done when: tests for shuttle and recordOnSignalWiring pass.
4. **L3 + L4 + L5.** Music-analysis restore cache, sealing a damaged plaintext store aside on encrypt (presets + templates), and the preload comment. Done when: the targeted tests pass.

Owns: `src/renderer/src/store/{recordSafe,musicRecord,shuttle}.ts`, `src/renderer/src/components/PreviewPlayer.tsx`, `src/main/{trackPresetStore,mixerSnapshotTemplateStore}.ts`, `src/main/index.ts` (deps only), `src/main/library/musicAnalysis.ts`, `src/preload/index.ts` (comment), and the matching tests.


## Manager note 2026-11-17 20:21
Fix before PREP-1.6.13 (M2 is defence-in-depth for protected projects: main must decide protection itself, never trust the renderer flag alone). Targeted tests, then full npm test once. Must-not-touch: MMENC2/aadOf/DomainWrap/KDF formats, key vault, runner/release scripts.
