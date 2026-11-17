# prep-1.6.12
Agent: Claude
Result: partial (installer install check not run: command denied in unattended mode)

## What
- package.json / package-lock.json bumped 1.6.11 -> 1.6.12.
- docs/HANDOFF.md: new 1.6.12 checkpoint block.
- Gate basis: QA-1.6.12 (+ follow-up), REVIEW-1.6.12-full, FIX-REVIEW-1.6.12-full-ml, FIX-1.6.12-rt-graph-reclaim, FIX-QA-1.6.12-nightly-baselines (log lines in CODEX-LOG.md). QA Id: QA-1.6.12. Base sha before prep: 90565fddf.

## Critical/high check (checkpoint 2)
- No critical. The one high from the review (graph reclaim race) is fixed. Nightly visual highs were refreshed by FIX-QA-1.6.12-nightly-baselines (re-run: only the browser real-clicks check blocking, ENVIRONMENT-BLOCKED; allowed for a private draft, must pass before any public release). 35 medium music baseline rows remain (not blocking).
- QA-1.6.12 report still says `partial` at its top; the gated re-run `queue-gated/3716b-QA-1.6.12.md` has not been executed.

## Tests (real output)
- `npm run typecheck`: clean.
- `npm test`: tests 5768, pass 5758, fail 0, cancelled 0, skipped 10.
- `npm run dist` (dev identity, dist-dev only): built Montage-Maker-Setup-1.6.12.exe + zip; check-no-tokens OK.

## Installer / vault check (manager note 2026-11-17 07:18)
- Done: `dist-dev/win-unpacked/resources/vault/mm-vault.exe` sha256 1f64fe5a138822e158f83a804261118d757ea826c8ec638c6c25cf052c5b022f equals `mm-vault.exe.sha256` and `native/vault/build/Release/mm-vault.exe`.
- NOT done: silent install of the NSIS installer to a temp folder, vault-stays-dark check without MM_KEY_VAULT=1, and uninstall. Running the installer was denied by the permission mode. Nothing was installed. Needs the owner/manager to run it (e.g. `Montage-Maker-Setup-1.6.12.exe /S /D=<temp dir>` on desktop 2/3/4, then uninstall), or to allow the command.

## Manager: delete
None.

## Follow-ups
Installer install check above; run queue-gated 3716b QA if the manager wants Result done on QA-1.6.12.
