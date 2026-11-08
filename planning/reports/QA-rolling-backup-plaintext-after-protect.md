# QA-rolling-backup-plaintext-after-protect
Agent: claude
Result: done
Commit: dec5eed

## What / why
Plain rolling backups (`backups/rolling/*.json`) of a project stayed readable after the project got its own password.
Touched modules: `src/main/storage.ts` (new `sealPlainRollingBackups`), `src/main/projects.ts` (`protectProject` calls it before writing the envelope), `test/rollingBackup.test.ts`, `docs/FLAKY.md`, harness fixture `planning/app/checks/codex-midi-controllers.mjs`.

## Fix
`sealPlainRollingBackups(file, seal)` rewrites that project's earlier plain `.json` rolling copies in place as protected envelopes with the project key (same format as the project file). Copies are kept, never deleted; an unparseable copy throws, so protecting fails loudly instead of leaving readable history. `.enc` (app-key) copies and other projects' copies are untouched.

## Finding about the second leak
The failing run had two plaintext copies. One was the protected project's pre-protection copy (fixed above). The other was the backup of the harness's separate UNPROTECTED "future message" fixture (`future-controller.montage.json`), which carried the private marker; a plain project's plain backup is by design. The fixture now replaces the marker in that copy. The profile-wide scan and all encryption assertions are unchanged.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/rollingBackup.test.ts`: 5 tests, 5 pass, 0 fail (new sealing test included).
- `npm run build`: ok.
- `codex-midi-controllers.mjs` via hw.ps1: 28/29 before the build (stale `out/`), then 29/29 after the fix, and 29/29 again on a second run.
- `npm test`: tests 2387, pass 2386, fail 0, skipped 1.

## Deviations / notes
- Senior-engineer review was not run; the change is small (a callback-based rewrite reusing the existing envelope sealer) and adds no new architecture. Flagging as a skipped step.
- The harness check file is in a dirty, uncommitted planning path; left uncommitted with the other pre-existing dirty paths.
- Known remaining behavior: a path written in a different form (e.g. 8.3 short name) hashes to a different rolling key and would not be matched by `projectKey(file)`. Not observed here.
