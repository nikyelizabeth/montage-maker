# J5 — Photographer / designer

Current source/CHECKLIST/release availability audit,2026-11-06. Runtime stage status: **not run as a complete journey**. Follow README save/close/reopen/hash/security rules for every stage. Availability is not a passing result.

| Stage | Earliest milestone / dependency | Current availability | Exact stage acceptance | Audit evidence / gap |
|---|---|---|---|---|
| 1. Import/cull | 1.7.2 | partial | Import owned photo set, ratings/reject/compare without deleting originals; stable ids and ratings reopen. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | Library import exists; Image culling not yet |
| 2. RAW develop/retouch | 1.6.14 RAW;1.7.3 retouch | not yet | Develop reviewed RAW fixture, mask/retouch reversibly, retain original bytes and real output; compare colour. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | Colour/Image plans |
| 3. Layered design | 1.7.2 basic;1.8.12 design | not yet | Create editable layers/text/masks with shared effect stack and correct alpha; reopen all identities/settings. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | Image core/design pending |
| 4. Brand variants | 1.6.15 brand kit;1.8.4 variations | not yet | Apply licensed brand assets,derive sizes with overrides; master edits propagate only to inherited fields. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | Effects/variations plans |
| 5. Batch private export | 1.8.13;Image core basic | not yet | Batch formats/sizes,strip GPS/device metadata by default, retain chosen credits/colour; no original overwrite; verify artifacts. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | Image/export privacy planned |

Fixtures: manifest stereo marker PCM/chart/script for deterministic plumbing; add hashed reviewed realistic material appropriate to each stage. A stage needing unavailable input hardware, licence, future engine or missing fixture stays partial/not-run and is never mocked. Explicit publication/broadcast stages require separately authorized safe endpoints; documentation does not send anything.

Evidence baseline: docs/CHECKLIST.md, docs/RELEASE-1.6.6.md, planning/reports/QA-1.6.6b.md, current shared/music/model and workspaceMode plus relevant current PLAN overrides. Historical checklist x-marks may describe pure models or partial UI; limitations in release notes/QA win over inferred complete workflows.
