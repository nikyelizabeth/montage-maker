# PREP-1.8.2
Agent: Claude
Result: done

## What
Bumped `package.json` and `package-lock.json` (root + packages[""]) version 1.8.1 -> 1.8.2. Static checks only; no live install, no publish.

## Static checklist
- QA-1.8.2 is `Result: done` (CODEX-LOG: typecheck clean, npm test 7107 pass 0 fail, build/health/audit:release/bench:budgets/journeys/docs:map green); no critical/high open.
- No dependency changes: `git log -- package.json` shows the last change was PREP-1.8.1 (version only), so DEPENDENCIES / CODEC-LICENSING / notices need no update.
- No GPL/libobs/OBS strings in package.json (grep: no matches).
- docs/automation/exposed-commands.json untouched.
- Not verified: the v1.8.1 release tag (git tag listing was refused in this session); the dependency on R-release-1.8.1 was inferred from QA-1.8.2 having run after PREP-1.8.1.
- No typecheck run: only version strings changed.

## Follow-ups
None. Ready for runner R-release-1.8.2.
