Task: RF-release-test-failure-1.6.0 · Result: done

Changes:
- `test/browserMenu.test.ts`: the test "only the Browser tabs have a native right-click menu" read `src/main/browser.ts` and matched it with a `\n` regex. A fresh Windows clone has CRLF line endings, so it failed there. The test now converts CRLF to LF before matching.
- `docs/HANDOFF.md`: one Verification log line.
- `planning/app/checks/rf-clean-test.mjs` (gitignored): reproduction script. It clones develop into `%TEMP%\mm-rf\clean`, runs `npm ci`, then runs the suite with all MM_*/MONTAGE_* variables removed. Log: `planning/logs/rf-clean-test.log`. `--keep` reuses the clone and pulls develop.

Cause: line endings only. The release log has no test detail. The reproduction showed exactly one failure in the clean clone (1312 pass, 1 fail, 1 skipped), which is the test above. No dependency on uncommitted files, env vars or timing. `npm ci` worked offline-cached, so node_modules did not need copying.

Commits: 9bf9e2f Tests: pass in a clean checkout

Checks:
- Clean clone before fix: 1314 tests, 1312 pass, 1 fail, 1 skipped.
- Clean clone after fix, run twice: 1314 tests, 1313 pass, 0 fail, 1 skipped (clipEmbed, optional local model), both runs.
- `npm run typecheck`: clean.
- I did not run the full `npm test` in this worktree. The clean-clone run is the same suite and glob as `npm test`, and it ran twice with 0 failures.

Deviations / open questions:
- The clone is in %TEMP%, not under the repo. `core.autocrlf` came from the machine's git config, which is the same condition the release script's checkout has.
- I did not find other tests that read source files and are CRLF-sensitive. All others passed in the CRLF clone.

In-app checks: none
Manual checks needed: none. The planner's release task can follow.
