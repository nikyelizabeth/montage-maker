## STATE (updated 2026-11-22 by claude)
Last commit: (this commit) BRANCH-core: branch store + selective three-way merge (Claude)
Done: CP1 model+diff+store, CP2 merge plan/apply/undo + variations interplay, CP3 typecheck + commit
Next action: none for this task; BRANCH-UI is the downstream Id.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: BRANCH-core
Release: 1.8.4
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: VAR-contract, VAR-core
Owns: src/shared/branches/ (new: model.ts, diff.ts, merge.ts, README.md); src/main/branches.ts (new â€” uses storage.ts snapshot APIs; no second snapshot store); test/branches*.test.ts test/branchesMerge.test.ts; docs/MAP.md if regenerated; planning/reports/BRANCH-core.md
Must-not-touch: renderer BRANCH/VAR UI; docs/help; docs/automation/exposed-commands.json; stable checkout/data; crypto/keyring internals; native/; rewriting history; deleting media on branch delete; destructive migrations
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/branches*.test.ts (+ existing snapshot tests if storage touch surface); full suite before final if last A feature of stage
Patent: none

# Goal
Ship **branch store + selective three-way merge**: create/list/switch/rename/delete/history on existing sealed snapshots; per-item diff; merge plan/apply with shared conflict model from VAR-core; media by reference never duplicated. Fold old 4980 + 4982. Never delete or overwrite the live project outside atomic sealed save; â€œmainâ€ undeletable.

# Acceptance
- Diff kinds: added/removed/changed/moved for tracks/clips/mix/instrument choice (fixtures).
- Create/switch/delete round-trip; 200-clip branch size bound documented; media files untouched; kill mid-switch leaves project loadable.
- Protected sealed-at-rest; lock mid-switch/merge leaves project unchanged.
- `planMerge` / apply: dependency refusal with reason; conflicts via shared model; apply then undo â†’ byte-identical JSON; injected mid-apply failure rolls back; rolling backup + before-operation snapshot first.
- Merging changes that affect master items re-resolves variations and raises conflicts per VAR-core.
- Delete branch never deletes media/sources/keys; never history-rewrites.

# Done when
Targeted tests quote real output; typecheck green; MAP/README updated.

# Checkpoints
1. Model + diff + store on snapshots. Done when round-trip + protected + kill tests pass.
2. Merge plan/apply/undo + variations interplay. Done when fixtures pass.
3. Typecheck + commit.

# Manager rules (1.8.4 Linked variations + branching)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; never delete/overwrite existing project, version, or key; protected projects never write plaintext.
- No network calls or paid services; no GPL/AGPL deps.
- Real-time audio thread never waits; video-only projects never start the audio service; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.4.

# Manager decisions
- Merge 4980+4982; reuse snapshots; never auto-resolve conflicts; variations follow active branch per VAR-contract.

## Manager notes
- Apply the VAR-contract must-fix items for branches: branch heads not in the snapshot folder; no plaintext branch names in .label; protected branch names stay inside the encrypted envelope; no generic three-way merge over opaque music this cut. Never delete or overwrite an existing project, version or key.
