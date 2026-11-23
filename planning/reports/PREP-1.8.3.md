# PREP-1.8.3
Agent: Claude
Result: done

## What
Bumped `package.json` and `package-lock.json` (root + packages[""]) version 1.8.2 -> 1.8.3. Static checks only; no live install, no publish.

## Static checklist
- Dependencies met: R-release-1.8.2 report says "Release 1.8.2 done and published"; QA-1.8.3 is `Result: done` (CODEX-LOG line 43; journeys 77/77, health follow-up fixed by FIX-health-complexity-1.8.3 a88df3c1d). No critical/high open per that log line.
- `git log -- package.json`: last change is PREP-1.8.2 (version only), so no dependency changes since the last release; DEPENDENCIES / CODEC-LICENSING / notices need no update (whisper/fonts notices not re-audited beyond this).
- No GPL/libobs/OBS strings in package.json (grep count 0).
- docs/automation/exposed-commands.json untouched by this task.
- Not verified: Git tag listing was refused in this session, so the v1.8.2 tag was not checked; relied on the R-release-1.8.2 report.
- QA-1.8.3 qa:ui had one env-caused File-menu click failure (needs a clear-desktop rerun); not a critical/high per QA log.
- Typecheck not run: only version strings changed.

## Follow-ups
None. Ready for runner R-release-1.8.3.
