# MAINT-apply-patch-20261112

Agent: claude
Result: done

## What
Ran `npm run maint:apply -- --level=patch` (same-major patch updates only). Typecheck, `npm test` and `npm run build` all passed inside the script; no rollback.

Packages updated:
- @babel/parser 7.29.12 -> 7.29.14
- immer 11.2.9 -> 11.2.10
- jsdom 31.0.0 -> 31.0.1
- koffi 3.3.7 -> 3.3.8
- vite 8.3.6 -> 8.3.8

## Evidence
Script output ended with "Wrote planning/reports/MAINT-apply-2026-11-13.md" after the install, typecheck, test and build steps ran without failure. Per-test counts are not shown by the script output.

## Notes
- Untracked `test/j2kProbe.scratch.test.ts` and other dirty planning files predate this task; not committed.
- No minor/major updates applied.

Status: done
