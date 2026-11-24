# PREP-1.8.6 (Live Studio pro row)

Agent: Claude
Result: done

## What
Version bump for the Live Studio pro release, as named by the manager (owner release order: Mixer V3 = 1.8.7, Notes = 1.8.8, Live Studio pro = 1.8.9): `1.8.8` -> `1.8.9`.

- `package.json`: `version` 1.8.9
- `package-lock.json`: top-level `version` and `packages[""].version` 1.8.9

The task Ids (PREP-1.8.6, R-release-1.8.6) stay as they are; the runner runs R-release-1.8.6 with `-Version 1.8.9`.

## Dependencies
- R-release-project-notes: shipped (planning/release-result.md: "Release 1.8.8 done and published").
- QA-1.8.6: `Result: done`, no critical/high open (planning/reports/QA-1.8.6.md).
- R-release-1.8.5: report present.

## Static checklist (no live install/uninstall, no publishing)
- Version strings: package.json and package-lock.json (both entries) read 1.8.9.
- No dependency changes, so no DEPENDENCIES.md or PQ-8 refresh was needed here.
- `liveStudio` stays a dev flag, unset = off; all `live-studio` commands are hidden while it is off (src/shared/commands.ts:34, 877-918). I did not turn it on for packaged apps.
- `docs/automation/exposed-commands.json` untouched (QA-1.8.6 confirms it is unchanged).
- No GPL/OBS/paid guest-relay features advertised: not re-audited line by line; QA-1.8.6 and REVIEW-1.8.6 found none, and no code or docs changed in this task.
- Guests/captions/SDK outcome (from QA-1.8.6): captions need an explicit opt-in, a model and an unlocked, unprotected project. The caption service is not yet fed live audio, so caption stages are not claimed. The guest media plane is `unavailable` by design. Both stay dark behind `liveStudio`, so neither ships as a user-visible feature.
- Live remains in development; no owner exit exists.

## Checks
Static only (version strings). Typecheck not run (no source touched). Harness paused.
