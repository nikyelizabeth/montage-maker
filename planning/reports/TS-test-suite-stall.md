Task: TS-test-suite-stall · Result: done (one caveat below)

Changes:
- `test/cloud.test.ts`: "Z1: two quick asks" waited a fixed 20 ms, then called `release(false)`. `release` is a no-op until the consent dialog has opened, so under load `await first` hung forever. It now waits until the dialog is open (up to 4 s) and asserts `dialogs === 1`.
- `test/migration.test.ts`: "registry holds no profile secrets" searched ciphertext for the 3-byte strings `abc`/`def`, which match random bytes now and then (1 failure in about 14 runs). The seeded vault secrets are now long unique strings.
- `package.json`: `npm test` now passes `--test-timeout=60000`, so a hang fails with the test name.
- `planning/app/checks/suite-loop.mjs` (new): runs the suite N times. It kills a run after 90 s with no output and prints the tail. Usage: `node planning/app/checks/suite-loop.mjs 8`. It isn't in the commit (`git status` doesn't list it, so planning/ is probably gitignored).
- `docs/HANDOFF.md` (Verification log), `docs/CHECKLIST.md`: entries added.

Commits: 67557d6 Tests: fix intermittent full-suite stall

Checks:
- Typecheck clean.
- Before the fixes, 14 runs gave 2 hangs (both the cloud Z1 test, each cut off by the 60 s timeout) and 1 migration failure.
- After the fixes, 8 full runs in a row were all clean, 1258 pass, 0 fail, 1 skipped. Times: 33.2, 34.5, 32.6, 32.7, 33.2, 32.7, 32.6, 32.4 s.
- I did not run `npm test` itself after adding the flag. The loop script passes the same flag to the same files.
- No build run (no app code changed).

Agent findings: none consulted.

Deviations / open questions:
- I could not reproduce the two earlier stalls after clipEmbed and after the securityVault "own wait" test. The Z1 hang is the only stall I caught. It is a plausible cause: the unfinished promise leaves the file waiting with no output, but the earlier reports named different tests. If a stall comes back, the timeout will name the test.
- I did not change clipEmbed's or securityVault's fixed 10–30 ms waits (they look safe).
- The run with truncated output and exit 1 (F1b) is probably the migration flake. I couldn't confirm that.

In-app checks: none (tests only).

Manual checks needed: none.
