# CODEX-REPORT — VERIFY-installer-1.6.17-retry

Agent: cursor
Result: blocked

## Journey status
Not a journey task. Installer verify only.

## What / why
Retried VERIFY-installer-1.6.17 with a working shell. Steps 0–3 passed (hash, temp silent install, vault sidecar match, vault dark without MM_KEY_VAULT). Step 4 failed HIGH: uninstall of the temp copy removed `%LOCALAPPDATA%\Programs\Montage Maker`. Stable AppData untouched.

## Commits
- `64f8f9456` — VERIFY report, ALERT, follow-up 0500z1, STATE/LOG/REPORT

## Evidence (summary)
- STEP0_MATCH=True (5C24F0A68FF81F10D0EFF240AD5993525F3BCF1D0B064A17ACBE9E31A54E35E3)
- INSTALL_EXIT=0; HASH_MATCH=True; NEW_VAULT_COUNT=0; VAULT_CHILD_OF_APP=0
- UNINSTALL_EXIT=0; INST_REMAINING=False; DATA_REMAINING=False
- OWNER_PROGRAMS_EXISTS=False after (was True before); OWNER_STABLE_MTIME_UNCHANGED=True

## Follow-ups
- Owner restore Programs (not agent).
- planning/queue/0500z1-FIX-NSIS-temp-install-isolation.md
- planning/ALERT-A-owner-programs-removed-by-verify.md

## Deviations
Only primary display; used %TEMP% (same as PREP-1.6.16). Entry dirty tree not committed.
