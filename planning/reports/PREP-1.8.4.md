# PREP-1.8.4
Agent: Claude
Result: done

## What
Bumped `package.json` and `package-lock.json` (root + packages[""]) version 1.8.3 -> 1.8.4. Static checks only; no live install, no publish.

## Static checklist
- Dependencies met: R-release-1.8.3 report says "Release 1.8.3 done and published"; QA-1.8.4 is `Result: done` (CODEX-LOG line 61; no critical/high; health fixed by extraction refactors, 29 targeted tests pass).
- `git log -- package.json`: last change is PREP-1.8.3 (version only), so no dependency changes since the last release; DEPENDENCIES / CODEC-LICENSING / notices need no update. No PQ-8 refresh ran at activation.
- No GPL/libobs strings in package.json (grep count 0).
- docs/automation/exposed-commands.json untouched by this task.
- QA-1.8.4 qa:ui PR PASS with 6 medium visual diffs (video 1366x768), tracked, not critical/high.
- Typecheck not run: only version strings changed.
- Not verified: git tag listing not checked; relied on the R-release-1.8.3 report.

## Follow-ups
None. Ready for runner R-release-1.8.4.
