# CODEX-REPORT: FIX-QA-1.6.17-journeys
Agent: Claude
Result: done

Journeys (first): before 27/46 with J1 stage 4 regression; now d18 45/45, stage 4 22/22, Music Video reference production 58/58; J1 5 passing / 5 possible, no regression.
All failures were stale harness, not product bugs (session autosave default 60 s, clip order assumption, studio-scoped Import files, env object copied in lib/fresh.mjs, Export dialog Normal/Advanced + sections, post-relaunch engine race). No src/ change.
Full details, cause table and caveats: planning/reports/FIX-QA-1.6.17-journeys.md
