Task: AI-V1 · Result: partial (verification done; four listed in-app checks could not be run, see below)

Changes:
- docs/HANDOFF.md: Completed entry for V1, Exact next step (E1), QA findings under Unresolved issues.
- docs/CHECKLIST.md: V1 ticked.
- planning/app/checks/ai-v1-*.js: check scripts (gitignored, not committed). No source code changed.

Commits: 3753766 AI: V1: stage-end verification of D1-S0

Checks:
- `npm run typecheck`: clean.
- `npm test`: 1009 tests, 1009 pass, 0 fail.
- `npm run build`: ok.

Agent findings: `qa-engineer` over D1+I1b+I2b+O1: verdict ready to commit, no blockers. It did not read the settings migration, securityLog or ops approval code. Ranked recommendations (all deferred, recorded in HANDOFF Unresolved issues): confirm tests for lock mid-analyse / invalidate between begin and commit / failure record via commit; failed analysis stored with current ANALYSIS_VERSION (check retry after bump, StrictModeError not looping); extra download edge-case tests; tampered-model-file test; settings migration with hand-edited values.

Deviations / open questions:
- The task wanted checks for blocked-host model download, lock during indexing, settings migration and a "duplicate group list". The model manifest is empty, so no download can run in-app. The duplicate dialog is the exact-duplicate one; there is no near-duplicate group UI yet (already noted in I1b). Lock during indexing needs a protected folder set up with a password, which I did not do in unattended mode; on fresh data the Lock button did nothing visible and indexing finished. Settings migration from an old settings file was not tried in-app (unit tests `ai-settings` cover it).
- First-run setup "Use the defaults" leaves the "What should we call you?" dialog showing; it came back after I entered a name and pressed Continue. I did not investigate; it may be a test-harness artifact.

In-app checks (fresh isolated data, 26 test media from planning/spikes/tm, imported through `window.api.library.import`):
- Setup + Library create + import 26 items: pass (planning/app/shots/ai-v1-03-import.png).
- Index level "Prepare for editing" analyses all items (index status done 26, waiting 0): pass.
- Library search on analysis terms: "short clip" -> 14 items: pass. "dark", "blurry", "bright", "silent" -> 0: expected for these generated clips (colour bars with sound), so "dark/blurry searchable" is not demonstrated with a positive hit (ai-v1-05-search-dark.png).
- Exact duplicate dialog: 4 sets listed (clip01, clip05, photo03, photo07): pass (ai-v1-07-dups.png, looked at by eye). The other screenshots were taken but not all looked at by eye.
- Search model dialog: shows "isn't part of this version yet": pass as expected, not a download test (ai-v1-09-model-dialog.png).
- Lock during indexing: not verified (ai-v1-10-lock.png shows no lock took place).

Manual checks needed:
- With a protected folder and password: lock while indexing runs, confirm no analysis lands on locked items and it resumes after unlock; turn "Also analyse items in protected folders" off and confirm those items stay unanalysed.
- Search "dark" / "blurry" with a genuinely dark or out-of-focus clip.
- Model download, once the manifest has real entries (cancel, network loss, low disk).
- Open an older settings file (with `indexing: true`/`false`) in the app and confirm the level shown.
