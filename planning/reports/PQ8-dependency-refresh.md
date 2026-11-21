# PQ8-dependency-refresh (1.8.10)
Agent: claude
Result: done

## What
- `npm outdated` was refused in this session (3 attempts: plain, `--json`; then `npm update --dry-run`, which ran).
- `npm update --dry-run`: "change katex 0.16.47 => 0.16.47 / changed 1 package": no in-range updates available. package.json and package-lock.json unchanged, so no commit of dependency files.
- `npm audit --omit=dev`: 1 low: katex 0.11.0 - 0.18.1, GHSA-238p-pmpm-9mq7 (prototype pollution bypasses trust restrictions). Fix = katex 0.19.1, outside `^0.16.47` (breaking). Deferred to 5225.
- `npm run audit:release`: "OK: no high/critical production advisories" ({"low":1,"total":1}).
- `npm run bench:budgets`: "25 metrics, 5 unmeasured, 0 warning (warn-only profile), 0 failing".
- `npm run typecheck`: clean (tsc --noEmit, no output).
- Full npm test / build not run: no code or dependency change; not the release's last commit.

## Changes
- docs/DEPENDENCIES.md: advisory-table row dated 2026-11-21 (licence delta: none).

## Follow-ups
- 5225: katex 0.19.x major upgrade (check usage in renderer for breaking changes).
