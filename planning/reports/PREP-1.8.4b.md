# PREP-1.8.4b
Agent: Claude
Result: done

## Version question and answer
Question to manager: which runner `-Version` for map row 1.8.4b? Answer (CODEX-TASK.md "Manager decision (runner version, 2026-11-22)"): **1.8.5**. No version was invented. Task Ids (PREP-1.8.4b, R-release-1.8.4b) are unchanged.

## What
Bumped `package.json` and `package-lock.json` (root + packages[""]) version 1.8.4 -> 1.8.5. Static checks only; no live install, no publish.

## Static checklist
- R-release-1.8.4 report: "Release 1.8.4 done and published" (2026-11-22 21:22).
- QA-1.8.4b is `Result: partial`: one open HIGH qa:ui "browser real OS clicks" row (fileOk=false), unrelated to 3D/node/expressions code. Manager (2026-11-23 02:22) accepted it as a known untested row for 1.8.5; follow-up QA-1.8.4c is in queue-hold until NO-APP-HARNESS is removed.
- **Release note required:** "Browser capture real-click check not re-run (harness paused)".
- package.json dependency lists unchanged by this task (version line only); DEPENDENCIES / CODEC-LICENSING / notices need no update. No PQ-8 refresh ran at activation.
- package.json grep for "gpl" / "libobs": no matches. No GPL/FBX/AE-dialect/network features advertised.
- docs/automation/exposed-commands.json untouched.
- Typecheck not run: only version strings changed. Live app harness paused; no app run.
- Not verified: git tag listing; relied on the R-release-1.8.4 report.

## Follow-ups
None new. Ready for runner R-release-1.8.4b (`-Version 1.8.5`). QA-1.8.4c stays in queue-hold.
