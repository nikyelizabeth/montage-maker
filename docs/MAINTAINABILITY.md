# Maintainability and reliability

Standing requirements from the owner-approved 2026-11-06 addendum; no new feature release or speculative framework. Keep checks proportional and Music work uninterrupted. The architecture programme is provisionally complete; further major changes need demonstrated limitation, measured benefit and owner approval.

| Rule | Working policy | Current status |
|---|---|---|
| MT-1 | Flexible15–20% capacity target for debt/refactor/dependency/test work; no mechanical quota | DEBT register established; bounded debt tasks in later PLANs |
| MT-2 | Measure complexity/duplication/coupling/cycles/coverage/size/boundaries; ratchet new serious regressions, not arbitrary historic ceilings | Boundary WARN baseline exists; code-health baseline/ratchet queued3424 |
| MT-3 | Every temporary flag/legacy path has owner/purpose/retirement evidence | FLAGS register initial audit; never remove needed recovery fallback |
| MT-4 | Investigate flaky tests immediately, aim to repair within one release | FLAKY register; safety tests never quarantined |
| MT-5 | Bounded explicit acceptance, module contracts, relevant tests, independent review for significant risk, honest why/what and actual output | Handoff and CLAUDE/AGENTS rules; no unrelated refactor |
| MT-6 | Supported dependency versions, reviewed upgrades and expedited critical security fixes with compatibility checks | PQ-8/EN-10 and3422 queued; no vulnerability scan claimed here |
| MT-7 | Recurring stabilization about8–10 releases adjusted to regressions |1.7.4/1.8.15/1.9.0; light reviews1.6.16/1.8.4 |
| MT-8 | Health reviews examine boundaries/trends/budgets/debt/migration | Existing governance; changes only with evidence |
| MT-9 | Human can setup/build/debug/test/release/recover without agents | Module contracts/map exist; developer guide queued3412p; reproducible VM/container by1.7.4 |
| MT-10 | Explicit OS/CPU/GPU/plugin/project support and deprecation policy | SUPPORT-POLICY initial evidence; unresolved support windows to owner |

DR disaster recovery extends RH-1: actually restore databases, encrypted projects/Libraries, media, portable packages, plugin state and previous app versions in isolation; test interrupted migration, corruption, missing assets and post-crash restore. Backup creation alone is not restore evidence. Extend drills as each store/format ships.

IR incident response follows INCIDENT-RUNBOOK: halt affected distribution through authorized release/update controls, preserve evidence, test compatible rollback, recover work, notify testers with explicit communication authorization, record cause/prevention. Never auto-downgrade user data.

ME effectiveness records diagnosis/change time, unrelated regressions, upgrade difficulty, test reliability/CI duration, migration success and reproducible onboarding where measured. Begin trends from real results, not invented retrospective values.

Five health indicators in HEALTH: reliability, performance, maintainability, test health, operational independence. Review at every stabilization/light health review, journey stages first. Feature counts/lines or claimed studio scores do not substitute for smooth journeys and benchmark evidence.

Small current additions are these registers/policies, human guide and3424 metrics. Later work enforces flag ownership from1.6.13, extends restore drills to Libraries/plugins, records ME metrics from1.7.4, and keeps documented debt work in every PLAN. Governance stops expanding unless a concrete failure shows a gap.
