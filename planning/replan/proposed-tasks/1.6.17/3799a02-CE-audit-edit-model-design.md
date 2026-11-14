# Task

Status: proposed
Model: sonnet
Id: CE-audit-design
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-PQ8-refresh
Owns: planning/reports/CE-audit-design.md, docs/spec/2026-11-core-editing.md (new), docs/MAP.md
Must-not-touch: src/, native/
Tests: npm run docs:map check
Patent: magnetic/trackless spine/anchor lanes/hover skimming excluded; see planning/legal/PATENT-CHECKLIST.md
Common: COMMON.md

## Goal
One written design for the whole release before any code: how monitors, in/out marks, 3/4-point edits, sync lock, trim modes, split edits, disable, subclips and the edit index map onto Arrangement/Scene/ScenePanel/ClipInstance and the op layer. Senior-engineer review of this design only (project format additions + preview/export pipeline).

## Checkpoints
1. Audit exact symbols/tests for each item in COMMON.md "Not found" list (Grep, record file:line or "absent"). Done when the table is in the report.
2. Spec: new optional fields (clip `disabled`, split-edit audio offsets `jIn/lOut`, subclip record, source marks), ops list (name, payload, undo), preview+export treatment of each, migration/backup note, which panel = "track" for lock/sync-lock. Done when docs/spec/2026-11-core-editing.md exists and names acceptance tests per feature task.
3. senior-engineer review (written design) - accepted findings recorded. Done when blockers are fixed in the spec; MAP regenerated.
