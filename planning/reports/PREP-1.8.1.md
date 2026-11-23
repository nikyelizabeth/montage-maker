# PREP-1.8.1
Agent: claude
Result: done

## What
Bumped `package.json` and `package-lock.json` (root + packages[""]) version 1.8.0 -> 1.8.1. Static checks only; no live install, no publish.

## Static checklist
- QA-1.8.1 was `partial` (health:check + docs:map:check). Fixed by b132a46e7 (FIX-QA-1.8.1-health-map). Re-run now:
  - `npm run health:check`: "Health check OK: no new serious regression" (50 high-complexity functions, baseline 56).
  - `npm run docs:map:check`: "docs/MAP.md is current."
  - QA's other findings: no critical/high; audit:release OK (1 low, katex, deferred).
- No dependency changes: `git log -- package.json` shows last change was PREP-1.8.0, so DEPENDENCIES / CODEC-LICENSING / notices need no update.
- No GPL/libobs/OBS strings in package.json.
- docs/automation/exposed-commands.json untouched.

## Follow-ups
None. Ready for runner R-release-1.8.1.
