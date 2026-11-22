# PREP-1.7.3
Agent: Claude
Result: done (static checks only; no live install, nothing published)

## Gate
- QA-1.7.3b: Result done, no critical/high open (npm test 6951 pass / 0 fail, health:check OK, audit:release OK, bench budgets, journeys; see planning/reports/QA-1.7.3b.md). It supersedes the partial QA-1.7.3.
- FIX-REVIEW-1.7.3-dest closed the REVIEW HIGH (commit 99d801fb7).

## Static checklist
| Item | Result |
|---|---|
| Version | package.json 1.7.2 -> 1.7.3; package-lock.json root entries (top-level and `packages[""]`) 1.7.2 -> 1.7.3. The other "1.7.2" entries in the lockfile are third-party packages (@peculiar/webcrypto, resedit) and were left alone |
| What's new | "Release 1.7.3: Image Studio for creators" added to docs/help/whats-new.md |
| Dependencies | no package.json dependency changes since PREP-1.7.2; docs/DEPENDENCIES.md has the 2026-11-22 IMG-merges row (no new packages, first-party merges over shipped sharp/libvips, GPL Hugin/enblend/libpano13 refused) |
| GPL / Lensfun | none linked; Lensfun database and library listed as Deferred (LEGAL-lensfun), not shipped |
| FFmpeg build / corresponding source / CODEC-LICENSING | not touched by this cut |
| Live install/uninstall | not performed |
| exposed-commands.json | not touched |

## Notes
- Many unrelated modified planning/ files (screenshots, checks) were already in the tree; not committed.
- Ready for the runner's R-release-1.7.3.
