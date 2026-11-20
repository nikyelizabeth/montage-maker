# Task

Status: queued
Model: sonnet
Agents: cursor,claude-opus
Id: FIX-NSIS-temp-install-isolation
Release: 1.6.18
Lane: A
Size: medium
Depends: none
Owns: package.json, electron-builder*.yml, electron-builder*.yaml, build/, scripts/dist.mjs, scripts/*nsis*, planning/reports/FIX-NSIS-temp-install-isolation.md, docs/SECURITY.md (only if installer isolation policy changes), planning/reports/VERIFY-installer-1.6.17.md (reference only — do not rewrite history)
Must-not-touch: the owner's installed app and its data, profiles, keys, release repo/drafts, hardware settings, %LOCALAPPDATA%\Programs\Montage Maker (restore is owner-only), %APPDATA%\Montage Maker Stable

# Goal
VERIFY-installer-1.6.17 (cursor, 2026-11-20) found HIGH: silent install of Setup-1.6.17.exe to `%TEMP%\mm-verify-1.6.17-inst` then silent uninstall with `_?=%TEMP%\…` deleted `%LOCALAPPDATA%\Programs\Montage Maker` (mtime before 2026-11-18T19:44:17Z → MISSING after). Stable AppData mtime unchanged. Vault-dark and vault hash steps passed. See planning/reports/VERIFY-installer-1.6.17.md.

Make NSIS / electron-builder packaging so a side-by-side `/D=%TEMP%\…` verify install + uninstall cannot unregister or delete the owner's Programs install. Then prove it with a temp verify that leaves Programs untouched (paths + mtimes before/after), after the owner has restored Programs (or skip the Programs-mtime assertion if Programs is still missing and record that; never recreate Programs yourself).

# Checkpoints
1. Root-cause: confirm shared Uninstall registry key / InstallLocation overwrite (or equivalent). Done when report quotes the registry/keys/scripts involved.
2. Fix: packaging change so temp `/D=` installs are isolated (safest option that keeps one product identity for normal installs). Done when typecheck + relevant packaging/unit tests pass; no weakening of vault sidecar checks.
3. Proof: silent install to `%TEMP%\mm-verify-nsis-iso-inst`, vault hash + vault-dark (NEW_VAULT_COUNT=0), silent uninstall; `INST_REMAINING=False`; if Programs exists, `OWNER_PROGRAMS_MTIME_UNCHANGED=True` and `OWNER_STABLE_MTIME_UNCHANGED=True`. Done when verbatim output is in the report.
4. Report + log; Status done. If Programs still missing (owner not restored), Result: partial and queue a VERIFY follow-up that requires Programs present.

# Manager decisions
- Already decided: HIGH blocks public 1.6.17; fix in 1.6.18 (parked VERIFY text).
- Agent must not write into `%LOCALAPPDATA%\Programs\Montage Maker` to "restore" — owner reinstalls from known-good Setup.
- Safest in-scope design: isolate temp/side-by-side uninstall from the registered Programs location without changing default install path for normal users.

# Tests
npm run typecheck; any packaging/installer unit tests that cover NSIS custom scripts; in-session PowerShell proof for checkpoint 3 (no full npm test unless packaging scripts change product code paths that need it — if src/ changes, run covering tests + full npm test before last commit).
