# Code-health diagnostics

Build/release tooling contract: [scripts README](../README.md). These tools read
the product inventory; runtime modules must never import them.

Run `npm run health:metrics` for per-module size, cyclomatic complexity and
normalised-line duplication estimates, dependency cycles and boundary violations.
Native code contributes size/duplication only; Babel complexity covers JS/TS.
Coverage is explicitly unmeasured by default. Run
`npm run health:metrics -- --coverage --out <report.json>` to execute the JS suite
with Node coverage. The report preserves the suite exit status and the command
fails if the suite fails, even when percentages are available.

Run `npm run health:check` at each release QA gate. Existing cycles, boundary
violations and high-complexity functions are historical debt. New cycles, new
boundary violations, functions reaching complexity 40, or growth of already-high
functions fail. Duplication is diagnostic, not a gate. Never update the baseline
just to clear a failure: inspect the diff and record the review first.
`node scripts/health/check.mjs --update` writes an intentionally accepted baseline.

Run `node --test scripts/health/*.test.mjs` for coverage and ratchet regression checks.
Flaky-test evidence and the never-quarantine rule live in [FLAKY](../../docs/FLAKY.md).
