# prep-1.6.12
Agent: cursor
Result: done

## What
- Continued Claude's partial prep (`c095907f1`: package/lock 1.6.12, HANDOFF, dist installer, unpacked vault hash).
- Finished the manager NSIS install check: silent install to `%TEMP%\mm-prep-1.6.12-inst`, vault hash + vault-dark without `MM_KEY_VAULT=1`, silent uninstall; owner Programs / Stable AppData untouched.
- Refreshed docs/HANDOFF.md, docs/CHECKLIST.md (1.6.12 checkpoint), release notes artifact planning/reports/RELEASE-1.6.12.md.

## Gate basis (checkpoint 1)
- QA Id: QA-1.6.12 — planning/reports/QA-1.6.12.md (`Result: done`, private drafts only).
- Also: QA-1.6.12-followup, REVIEW-1.6.12-full, FIX-1.6.12-rt-graph-reclaim, FIX-REVIEW-1.6.12-full-ml, FIX-QA-1.6.12, FIX-QA-1.6.12-nightly-baselines (CODEX-LOG.md).
- Base sha before this finish commit: `70905e08f` (QA final re-run). Version bump commit: `c095907f1`.

## Critical/high check (checkpoint 2)
- No critical.
- High: only browser real OS clicks ENVIRONMENT-BLOCKED (Bitdefender) — allowed for a private draft; must pass before any public release.
- The review high (RtEngine graph reclaim race) is fixed.
- Medium nightly music/gallery/browser visual rows remain in queue-hold — not blocking.

## Installer / vault check (manager note 2026-11-17 07:18)
Commands and results (verbatim summaries):

1. Silent install  
   `Montage-Maker-Setup-1.6.12.exe /S /D=%TEMP%\mm-prep-1.6.12-inst`  
   `INSTALL_EXIT=0`; exe and `resources\vault\mm-vault.exe` + `.sha256` present.

2. Hash match  
   `EXPECTED=1f64fe5a138822e158f83a804261118d757ea826c8ec638c6c25cf052c5b022f`  
   `ACTUAL=1f64fe5a138822e158f83a804261118d757ea826c8ec638c6c25cf052c5b022f`  
   `HASH_MATCH=True`

3. Vault stays dark without `MM_KEY_VAULT`  
   Launched installed `Montage Maker Dev.exe` with `MONTAGE_USER_DATA`/`MM_DATA` under `%TEMP%\mm-prep-1.6.12-data`, `MM_TEST_WINDOW_MODE=desktop`, `MM_KEY_VAULT` unset.  
   Pre-existing unrelated `mm-vault` PID 30088 left alone.  
   `NEW_VAULT_COUNT=0`, `VAULT_CHILD_OF_APP=0`. Test app then killed; temp data removed.

4. Silent uninstall  
   `Uninstall Montage Maker Dev.exe /S _?=%TEMP%\mm-prep-1.6.12-inst` → `UNINSTALL_EXIT=0`; temp inst/data removed.  
   `OWNER_PROGRAMS_EXISTS=True`, `OWNER_STABLE_APPDATA_EXISTS=True` (untouched).

## Tests (real output)
- `npm run typecheck` (this finish session): clean (`tsc --noEmit`, exit 0).
- Full `npm test` was already run for the version-bump prep commit and again for QA-1.6.12 on this tree: tests 5768, pass 5758, fail 0, skipped 10. No `src/` / `native/` changes in this finish commit (docs/reports/task/log only).

## Manager: delete
None.

## Follow-ups
None for prep. Exact next step: runner `R-release-1.6.12`. Public release still blocked on browser real-clicks + senior-engineer public-build list.
