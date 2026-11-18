# PREP-1.6.13
Agent: cursor
Result: done

## What
- Bumped `package.json` / `package-lock.json` to 1.6.13 (required for release-auto; same decision as prior PREPs when Owns listed docs/reports only).
- Built `dist-dev/Montage-Maker-Setup-1.6.13.exe` via `npm run dist`.
- Finished the manager NSIS install check: silent install to `%TEMP%\mm-prep-1.6.13-inst`, vault hash + vault-dark without `MM_KEY_VAULT=1`, silent uninstall; owner Programs / Stable AppData untouched.
- Refreshed docs/HANDOFF.md, docs/CHECKLIST.md (1.6.13 checkpoint), release notes artifact planning/reports/RELEASE-1.6.13.md.

## Gate basis (checkpoint 1)
- QA Id: QA-1.6.13 — planning/reports/QA-1.6.13.md (`Result: done`, private drafts only; rerun after FIX deps).
- Also: REVIEW-1.6.13, FIX-REVIEW-1.6.13-ml (`4f19e4b96`), FIX-QA-1.6.13-mixer-tokens-music (`ba5af79ad`), QA-1.6.13-rerun (`c94345e28` / `ee828b8cb`), FIX-QA-1.6.13-nightly-baselines (`193e7c1dc` / `82304ffc9`).
- QA product sha under test: `ba5af79ad`.

## Critical/high check (checkpoint 2)
- No critical.
- High: only browser real OS clicks ENVIRONMENT-BLOCKED (Bitdefender) — allowed for a private draft; must pass before any public release.
- Mixer.css design-tokens high cleared; pr + nightly blocking 0.
- Medium gallery polish remains in queue-hold (`3801z2c`) — not blocking.

## Installer / vault check (manager note 2026-11-17 19:33)
Commands and results (verbatim summaries):

1. Silent install  
   `Montage-Maker-Setup-1.6.13.exe /S /D=%TEMP%\mm-prep-1.6.13-inst`  
   `INSTALL_EXIT=0`; exe and `resources\vault\mm-vault.exe` + `.sha256` present.

2. Hash match  
   `EXPECTED=1f64fe5a138822e158f83a804261118d757ea826c8ec638c6c25cf052c5b022f`  
   `ACTUAL=1f64fe5a138822e158f83a804261118d757ea826c8ec638c6c25cf052c5b022f`  
   `HASH_MATCH=True`

3. Vault stays dark without `MM_KEY_VAULT`  
   Launched installed `Montage Maker Dev.exe` with `MONTAGE_USER_DATA`/`MM_DATA` under `%TEMP%\mm-prep-1.6.13-data`, `MM_TEST_WINDOW_MODE=desktop`, `MM_KEY_VAULT` unset.  
   Pre-existing unrelated `mm-vault` PID 30088 left alone.  
   `NEW_VAULT_COUNT=0`, `VAULT_CHILD_OF_APP=0`. Test app then killed; temp data removed.

4. Silent uninstall  
   `Uninstall Montage Maker Dev.exe /S _?=%TEMP%\mm-prep-1.6.13-inst` → `UNINSTALL_EXIT=0`; temp inst/data removed.  
   `OWNER_PROGRAMS_EXISTS=True`, `OWNER_STABLE_APPDATA_EXISTS=True` (untouched).

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, exit 0).
- `npm run dist`: built `dist-dev/Montage-Maker-Setup-1.6.13.exe` (check-no-tokens OK before/after package).
- Full `npm test` (once, before this prep's final commit): tests 5890, pass 5880, fail 0, cancelled 0, skipped 10 (duration ~207 s). No `src/` / `native/` product changes in this prep beyond the version bump.

## Manager: delete
None.

## Follow-ups
None for prep. Exact next step: runner `R-release-1.6.13`. Public release still blocked on browser real-clicks + senior-engineer public-build list.

## Decisions
- Expanded edits to `package.json` / `package-lock.json` and `planning/reports/RELEASE-1.6.13.md` even though Owns listed docs/reports only — release-auto refuses when develop's version ≠ release id; prior PREP-1.6.12 made the same call.
