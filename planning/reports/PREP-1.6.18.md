# PREP-1.6.18 report

Agent: claude
Result: done

## Checkpoint 1: gate
Latest QA is QA-1.6.18d (planning/reports/QA-1.6.18d.md): `Result: done`, "No critical/high open", qa:ui PR matrix `Checks: 731 | pass 726 | fail 0 | untested 5 | blocking 0`. Earlier QA-1.6.18/b/c and REVIEW-1.6.18b are `partial`; their open items were the ones QA-1.6.18d closed (design-tokens high fixed, provider-settings check fixed).

## Checkpoint 2: notes, version, docs
- package.json and package-lock.json (two places): 1.6.17 -> 1.6.18.
- docs/help/whats-new.md: "Release 1.6.18: AI foundation" (providers, local models, analysis cache, smart search, theme-aware scopes).
- docs/HANDOFF.md, docs/CHECKLIST.md updated; exact next step is the runner's R-release-1.6.18.
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `npm test`: `tests 6359 / pass 6349 / fail 0 / cancelled 0 / skipped 10`.
- `npm run build`: electron-vite build succeeded (main, preload, renderer all "built"); only the two pre-existing INEFFECTIVE_DYNAMIC_IMPORT warnings.

## Installer guard (static only)
No install/uninstall run (manager hold); live install test deferred (manager hold). No installer was built or hashed in this task (release-auto.ps1 builds it); vault sidecar/.sha256 content check is therefore deferred to the runner.
- build/installer.nsh:14-22: `${If} ${Silent}` / read registered `InstallLocation` into `$R8` / `${If} $R8 != ""` `${AndIf} $R8 != "$INSTDIR"` / `SetErrorLevel 3` / `Quit`. Refuses only a silent install whose target differs from the registered folder.
- node_modules/electron-updater/out/NsisUpdater.js:107-117: args are `--updated`, `/S` (silent), `--force-run`, and `/D=${this.installDirectory}` only `if (this.installDirectory)`. `installDirectory` is referenced nowhere else in electron-updater or in src/, so it is never set: updates pass no `/D=`, NSIS uses the registered folder as `$INSTDIR`, `$R8 == $INSTDIR`, the guard does not fire. A normal silent auto-update into the same folder is allowed.
- Interactive installs: guarded by `${If} ${Silent}`, so the wizard path is untouched.
- Caveat: this relies on NSIS resolving `$INSTDIR` from the registry on update, which is electron-builder's standard behaviour; not exercised live.

## Follow-ups
None. Untested: live installer run, real-hardware checks.
