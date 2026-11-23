# REVIEW-1.8.4b
Agent: Claude
Result: done

Range reviewed: 83d22e8e0 (PREP-1.8.4) .. ee4b94900. Focus: expressions, node comp, 3D import/UI, commands. Not a full-diff line audit of the unrelated mixer/UI-owner-pass/Auto Montage/Mix-assistant commits (UI-only or pure modules, covered by their own tasks and UIREVIEWs).

## Findings
- Critical: none. High: none. Medium: none.
- Low L1: `src/shared/nodecomp` evaluator and `NodeCache` have no runtime caller (only tests + NodeCompPanel graph mapping). Preview/export still follow the layer stack, which is the single evaluator, and the UI says so. When the node evaluator is wired in, `NodeCache.clear()` must be called on lock/profile close (documented in cache.ts, tested, not yet connected). Record in HANDOFF.
- Low L2: `src/shared/commands.ts` `music.punchIn` lost the space after the first comma (cosmetic, no behaviour change).
- Low L3: GPU 3D path (3D-scene-render-c) is deferred out of 1.8.5; the CPU 3D path is what ships.

## Security
- Expression interpreter: own tokenizer/parser/tree-walker, no eval/Function; name tables are own-property checked and DENIED names fail with real codes; budgets on source length, depth, steps and nodes; non-finite results become 0; `audio(n)` reads only prepared project data (no audio thread, IO or IPC). Fuzz test passes (7/7).
- `expr.*` and `nodecomp.*` are held (`HELD_ID` gained `^expr\.`; nodecomp is local/Media, not an exposed category). `docs/automation/exposed-commands.json`, `docs/CODEC-LICENSING.md`, `package.json` unchanged since the cut: no exposed-commands creep, no new dependency (no GPL/OBS).
- Node cache is memory-only, zero-fills on clear/evict; no disk or shared-cache path.
- 3D import: refusals surface a message; a protected file's real name is replaced by `protectedDisplayName` before reaching the screen (scene3dImport.ts). File picker only adds the 3D extensions filter.
- Not falsely advertised: the inspector says FBX and Draco/meshopt models are refused; the expression UI/commands make no After Effects compatibility, tracker or network-pack claim (interpreter header says NOT After Effects compatible).

## Checks (real output)
- `npm run typecheck`: clean.
- nodecomp, nodecompEdit, expressions, scene3dEdit, automation-commands, qaUi, shortcutSnapshot, uiSecurity: 52 tests, 52 pass, 0 fail.

## Follow-ups
- No FIX-REVIEW-1.8.4b-ml needed; removed it from `Depends` in planning/queue/2150z2-QA-1.8.4b.md.
- UIREVIEW verdicts considered; review-loop cap respected (no new UI round queued).
