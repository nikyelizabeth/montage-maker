# BRANCH-core (1.8.4)

Agent: claude
Result: done

## What / why
Branch store + selective three-way merge, built on the accepted design (`docs/spec/project-branching.md`): branch heads live INSIDE the sealed project as the optional `Project.branches` block (additive, `requires: project-branches`, `PROJECT_VERSION` stays 4, key absent until a branch exists). Existing snapshot APIs are used only for the before-operation safety copy (`defaultSafety`: `rollingBackupProject` + `snapshotProject('before-operation')`, no label). Media is by reference; nothing is ever copied or deleted by a branch operation.

## Touched modules
- New `src/shared/branches/` (`model.ts`, `diff.ts`, `merge.ts`, `README.md`), new `src/main/branches.ts`.
- Additive edits outside the Owns list, needed for the stored block and its `requires` stamp (same pattern as variations; spec lists `migrate.ts` as "extend"): `src/shared/types.ts` (`Project.branches?`), `src/shared/montage/migrate.ts` (known feature, `deriveRequires`, explicit copy in `normalizeProject`). `docs/MAP.md` regenerated.
- Tests: `test/branches.test.ts` (7), `test/branchesMerge.test.ts` (7).

## Acceptance
- Diff kinds added/removed/changed/moved for tracks, clips, texts, layers, mix: `diff kinds` test. Music and scene structure are reported as one unit each.
- Create/switch/rename/delete round trip, main + active branch undeletable, media JSON identical, history: `create / switch / rename / delete` test. 200-clip bound documented in README and asserted (one extra branch < 3.2x project JSON, no media path inside the block).
- Kill / lock (before and after the safety copy) / safety failure / write failure leave the file byte-identical and loadable; protected names stay inside the sealed envelope and the snapshot copy has no `.label`.
- `planMerge`/`applyMerge`: conflicts through the shared model, never auto-resolved (only explicit `take-theirs` applies); dependency refusal with reason and cascade (missing track, source, scene; track still has clips); undo = previous project, writing it back is byte-identical; injected mid-apply failure rolls back; safety runs before write.
- Merge re-resolves variations with `propagate`: overrides kept, conflicts raised (`merging a master change re-resolves variations`).

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/branches.test.ts test/branchesMerge.test.ts test/variations.test.ts test/migrate.test.ts test/snapshots.test.ts`: tests 39, pass 39, fail 0.
- `test/fixReview1616Lows.test.ts release163Gaps scene3dProject trackState lyrics` (feature-stamp users): 34/34 pass.
- `npm run lint:boundaries`: no new warnings (generic arrow functions had broken its parser; rewritten as function declarations). `npm run docs:map:check`: current.
- Full `npm test` not run: BRANCH-UI and later 1.8.4 tasks follow; the full suite belongs before the stage's last commit. AGENT-PROMPT item 8 (UI/commands gate) not applicable: no UI, no commands, `exposed-commands.json` untouched.

## Decisions / deviations
- Branch document = arrangement, `render.audioMix`, `music` (opaque, never merged), `variations` (follow the active branch). `sequences` other than the main arrangement are not branched (README known gap).
- Active branch = the live project (no stored head); each other branch keeps `head` + fork-point `base` (merge base). Conflict-record mapping: "master" side = incoming branch, "overlay" side = target.
- Merge does not recompute scene timing or panel `itemCount`/`length` after placing clips; the editing pipeline does that on the next edit. Instrument/music and scene `structure` merges are refused with a reason (spec: no generic three-way over opaque music).
- No IPC/command/UI added; BRANCH-UI owns the switcher, history view, A/B and merge UI. The BRANCH-UI task file is not in `planning/queue` (not created here: it is a separate downstream Id).

## Follow-ups
BRANCH-UI (switcher, history, A/B, selective merge UI); wire `defaultSafety` + a sealed `ProjectWriter` into an IPC handler there.
