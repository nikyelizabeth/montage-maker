# REVIEW-1.8.4 — linked variations + project branching

Agent: claude
Result: done (0 critical / 0 high open)

Scope: commits d400b21b7..HEAD for VAR-contract, VAR-core, VAR-UI-manager (+FIX), VAR-export-recipes, BRANCH-core, BRANCH-UI (+FIX), VAR-help-tutorials, and the UIREVIEW verdicts. Read: `src/main/variations.ts`, `src/main/branches.ts`, `src/shared/branches/model.ts` (first 140 lines), the `migrate.ts`/`types.ts` diffs, command registry rows, `commandMeta.ts` HELD_ID, and the help pages. I did NOT re-read merge.ts, diff.ts, resolve.ts, exportPreset.ts or the renderer dialogs line by line; their behaviour is covered only by the tests below.

## Tests (real output)
- `npm run typecheck`: clean (tsc --noEmit, no errors).
- `node --import ./test/ts-hooks.mjs --test test/variations.test.ts test/conflicts.test.ts test/variationsExport.test.ts test/branches.test.ts test/branchesMerge.test.ts test/variationsUi.test.ts test/branchesUi.test.ts`: tests 47, pass 47, fail 0.
- Not run (no code changed by this review): full `npm test`, build, the qaUi/shortcut/automation/uiSecurity set (rule 8 applies to tasks that change UI; none changed here).

## Security findings (checked first)
- Sealed storage: PASS. Variations and branches ride inside the same project file through the caller-supplied sealed atomic writer (`ProjectWriter`); no new store, crypto, or sidecar. Tests "protected: variation contents are sealed at rest" and "protected: names stay inside the sealed envelope; snapshot copies carry no label or branch name" pass.
- Non-destructive: PASS. `deleteBranch` refuses main and the active branch; merge/switch take a rolling backup + snapshot first, re-check the lock after the slow copy, then do ONE atomic write; kill/lock/safety failure leaves the file byte-identical (test passes). Media, sources and keys are never touched. Undo returns the previous project.
- Additive format: PASS. No PROJECT_VERSION bump; `requires` stamped only when a variation/branch exists; untouched projects stay byte-stable (test).
- No exposed-commands creep: PASS. `docs/automation/exposed-commands.json` has no variation/branch entries; `variation.*` is in HELD_ID. `branch.*` is NOT matched by the HELD_ID regex shown (`^variation\./` only) — see M1.
- No network / GPL / paid: PASS. No fetch/http/child_process in `shared/{variations,branches,conflicts}`; no dependency changes in these commits.
- Decoy, RT audio: untouched by these commits (no files in those areas changed).
- Preview/export one resolver; shared conflict model not forked: PASS. Test "preview resolver equals export plan for 3 fixtures" passes; branch merge and variations both use `shared/conflicts/model.ts` (`classifyThreeWay`).
- Honest advertising: PASS. `linked-variations.md`, `export-variations.md` and OFFLINE-INDEX state that smart reframe, short-form auto-cuts and language versions are NOT available and that reframing is manual with no screen. J1 stage 7 tutorial correctly omitted.

## Findings
- M1 (medium, unverified whether it matters): `branch.*` commands are registered with menu entries but the HELD_ID regex in `src/shared/automation/commandMeta.ts:43` only lists `^variation\.`. Because `exposed-commands.json` has no branch entries, they are not exposed to automation today, so nothing leaks; but the "new commands stay held unless reviewed" rule would be safer with `^branch\.` added. I did not check whether another mechanism holds them (the automation snapshot test passes). Not changed in this review: the file is outside this task's Owns and an automation-snapshot change needs its own test run. Proposed one-line follow-up for the manager.
- L1 (low): `cleanBranches` (branches/model.ts:~130) stops reading after MAX_BRANCHES (16) and drops invalid entries on load. For a hand-edited/tampered file, extra branches would be lost the next time the project is saved. Not reachable through the UI (create is bounded to 16). Consider preserving overflow entries as unknown fields.
- L2 (low): `main/variations.ts` `saveVariations` and the `*BranchFile` functions in `main/branches.ts` have no callers in `src/` outside tests (renderer stores persist via the draft/undo path). So the main-side atomic-write, lock re-check and safety-snapshot guarantees the tests prove may not be the path actually used at runtime. I did not trace how `store/branches.ts` persists; this should be confirmed before the 1.8.4 release claim "branch ops take a safety snapshot first".
- Open UIREVIEW lows were moved to queue-hold 2100a141c / 2100a111b; review-loop cap respected (one review + one fix round each, final BRANCH verdict PASS).

## Verdict
No critical/high. L2 is the item I would look at before release (verify the runtime save path takes the safety snapshot). No FIX-REVIEW-1.8.4 queue file written (no high findings, and the follow-up items are small; manager may place M1/L2 as one small task).
