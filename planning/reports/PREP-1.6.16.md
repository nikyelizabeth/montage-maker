# PREP-1.6.16
Agent: cursor
Result: done

## What
- Bumped `package.json` / `package-lock.json` to 1.6.16.
- Built `dist-dev/Montage-Maker-Setup-1.6.16.exe` via `npm run dist`.
- Finished the manager NSIS install check: silent install to `%TEMP%\mm-prep-1.6.16-inst`, vault hash + vault-dark without `MM_KEY_VAULT=1`, silent uninstall; owner Programs / Stable AppData untouched.
- Refreshed docs/HANDOFF.md, docs/CHECKLIST.md (1.6.16 checkpoint), release notes artifact planning/reports/RELEASE-1.6.16.md.

## Gate basis (checkpoint 1)
- QA Id: QA-1.6.16-rerun — planning/reports/QA-1.6.16.md / QA-1.6.16-rerun.md (`Result: done (drafts)`).
- Also: REVIEW-1.6.16, FIX-REVIEW-1.6.16-ml, FIX-UIREVIEW-FIX-REVIEW-1.6.16-ml, FIX-QA-1.6.16-design-tokens-burnin (`67a0eaaa8`).
- QA product sha under test: `a60d737fa` / FIX `67a0eaaa8`.
- Version collision: no `v1.6.16` git tag; no official draft release named 1.6.16 (only private `1.6.16-dev.*` pre-releases). Free to bump.
- Exact commands proving Depends this session:
  ```
  Select-String -Path planning\reports\QA-1.6.16-rerun.md -Pattern "^Result:|^Agent:|^Date:|^Commit"
  Agent: cursor
  Result: **done (drafts)**
  Commit under test: `a60d737fa` / product FIX `67a0eaaa8`
  Date: 2026-11-20
  CODEX-LOG: FIX-QA-1.6.16-design-tokens-burnin done (67a0eaaa8); QA-1.6.16-rerun done (drafts) c74a69be5
  ```

## Critical/high check (checkpoint 2)
- No critical.
- No high (design-tokens cleared by FIX; qa:ui pr + nightly blocking 0 from QA-1.6.16-rerun).
- Medium gallery polish remains in queue-hold — not blocking.

## Installer / vault check (manager note 2026-11-18 01:20)
Only one display (primary ultrawide); used `%TEMP%` install path like PREP-1.6.15 (task asked desktop 2/3/4 when available).

Commands and results (verbatim):

1. Silent install  
   `Start-Process Montage-Maker-Setup-1.6.16.exe -ArgumentList '/S',"/D=%TEMP%\mm-prep-1.6.16-inst" -Wait`  
   `INSTALL_EXIT=0`; exe and `resources\vault\mm-vault.exe` + `.sha256` present.

2. Hash match  
   `EXPECTED=1f64fe5a138822e158f83a804261118d757ea826c8ec638c6c25cf052c5b022f`  
   `ACTUAL=1f64fe5a138822e158f83a804261118d757ea826c8ec638c6c25cf052c5b022f`  
   `HASH_MATCH=True`

3. Vault stays dark without `MM_KEY_VAULT`  
   Launched installed `Montage Maker Dev.exe` with `MONTAGE_USER_DATA`/`MM_DATA` under `%TEMP%\mm-prep-1.6.16-data`, `MM_TEST_WINDOW_MODE=desktop`, `MM_KEY_VAULT` unset.  
   Pre-existing unrelated `mm-vault` PID 30088 left alone.  
   `NEW_VAULT_COUNT=0`, `VAULT_CHILD_OF_APP=0`. Test app then killed; temp data removed.

4. Silent uninstall  
   `Uninstall Montage Maker Dev.exe /S _?=%TEMP%\mm-prep-1.6.16-inst` → `UNINSTALL_EXIT=0`; temp inst/data removed (`INST_REMAINING=False`, `DATA_REMAINING=False`).  
   `OWNER_PROGRAMS_EXISTS=True`, `OWNER_STABLE_APPDATA_EXISTS=True` (untouched).

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, exit 0; package already `@1.6.16`).
- `npm run dist`: built `dist-dev/Montage-Maker-Setup-1.6.16.exe` (check-no-tokens OK before/after package).
- Full `npm test` (once, before this prep's final commit):
  ```
  ℹ tests 6145
  ℹ pass 6135
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 10
  ```
  No `src/` / `native/` product changes in this prep beyond the version bump.

## Dirty on entry (not committed)
Large unrelated dirty set (shots, checks, queue leftovers, reports leftovers, deleted ALERT, untracked `Testing/`, `native/audio-service/src/PluginHost.cpp.tail.txt`, `vendor/ffmpeg-public-safe/`, etc.). Listed for the log; not staged. Task forbids packaging those strays.

## Manager: delete
None for this prep. Strays remain untracked for the manager: `Testing/`, `PluginHost.cpp.tail.txt`, `vendor/ffmpeg-public-safe/`.

## Follow-ups
None for prep. Exact next step: runner `R-release-1.6.16`. Public release still blocked on senior-engineer public-build list.

## Decisions
- Edited `docs/HANDOFF.md` and `docs/CHECKLIST.md` (draft Owns listed `docs/` paths); same as PREP-1.6.15.
- Expanded Owns to include `planning/reports/RELEASE-1.6.16.md` (release-auto notes artifact).
- Did not change `src/shared/whatsNew.ts` / Help › What's new catalogue (still 1.6.9 demo list); RELEASE-1.6.16.md is the release-notes source of truth (same as 1.6.15).
- Single-display PC: `%TEMP%` install satisfies the vault check without touching owner Programs/Stable.
