# 4922-CA-PQ8-refresh (1.8.3, PQ-8 dependency refresh)
Agent: claude
Result: done

## What
`npm update` within current majors. package.json ranges unchanged; package-lock.json refreshed (55 changed, 26 added, 7 removed transitive packages: undici 7.30.2 / 8.13.1, @babel/* 7.29.x, postcss 8.5.33, tar 7.5.23, semver, tslib 2.9.1, electron 45.4.1 and others). No direct major bumps, no new direct dependencies, no licence changes (MIT/ISC/BSD/Apache-2.0 families). Recorded in docs/DEPENDENCIES.md.

## Evidence
- `npm audit --omit=dev`: found 0 vulnerabilities (before and after). Full `npm audit` shows 6 moderate in the dev-only tree (not packaged).
- `npm run typecheck`: clean.
- `npm test`: tests 6377, pass 6367, fail 0, skipped 10.
- `npm run build`: electron-vite build succeeded (main, preload, renderer).
- `npm outdated` was refused in the unattended session; the candidate list came from `npm update --dry-run`.

## Commits
See git log (subject `1.8.3 platform: 4922-CA-PQ8-refresh ... (Claude)`).

## Notes
- No major upgrade needed; none planned.
- Repo had many unrelated uncommitted planning/docs/screenshot changes on entry; not committed by this task.
