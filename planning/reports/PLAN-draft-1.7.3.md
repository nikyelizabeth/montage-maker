# PLAN-draft-1.7.3

Journey status: not run/unknown (planning only). Draft targets J5 retouch/design/social export, J2 thumbnail and J1 cover artwork; gallery also supports J3/J7 setup. No feature or runtime journey completion is claimed.
Agent: codex
Result: done
Task status: done; generated implementation tasks remain draft
Commits: none (ignored planning only; task forbids any tracked-file change). Base:2a864d8, lane-b.

## Delivered

planning/roadmap/drafts/1.7.3/:00-overview.md,29 implementation/support drafts,4 prescribed gates,26 full local source snapshots plus SHA-256 manifest,task index and reproducible validate-draft.py. All task numbers4605..4649 fit4601..4699; numbered checkpoints have concrete done-when evidence, full headers, dependencies, models and commit rules. No queue promotion/edit, implementation, tracked docs/map change, publication or forced git add.

Full scope routed:IS-2 selections/retouch/offline video RGBA; IM-5/6/7/10; IG-1 manual/AI masks; G9-IMG-1 all five filter categories; basic TextSpec typography; IM-1 thumbnails; IG-7 social/carousel; SW-8 all five multi-studio template examples. PQ-8 first, debt/flag review, I04/T03 integration, help/onboarding/tutorials/screenshots, i18n/demo and full review/QA/prep/runner-release gates preserved. All20 approved-source incorporation entries are snapshotted in full.

Codex decision: propose three useful slices (retouch essentials, advanced photos, creator deliverables) because26 implementation/maintenance/integration tasks exceed~15, plus3 support tasks. Preserve original single-release draft dependency graph and require authorized activation to resolve split/versioning/per-slice gates. Do not edit RELEASE-MAP or live queues from Lane B. Milestone override beats stale1.8.1/1.8.7 numbering and historical start restriction; licensing-split renumbering is pending activation, not enacted here.

## Readiness check

Existing VOR registry explicitly descriptive and SA4 document model unwired: never assume future runtime foundation completion from contracts. Current image I/O/worker/security ownership are reuse points. I04 waits for E03/E06 acceptance and current shared colour pipeline, TextSpec engine adoption requires G-TEXT, production store/media/GPU changes require their actual owner gates. Keep existing engines and compatible work progressing. RoI/halo, CPU fallbacks, measured memory/tile budgets, safe arithmetic, durable outputs+recipes, private encrypted caches and100MP/200-layer fixtures are explicit. Extension-point notes are in overview; activation task updates living readiness doc because Lane B may not edit tracked docs. No new engine/process or32K production work.

Current benchmark results contain no Image run; scores/runtime platform results remain unknown. Package currently lacks audit:release,bench:budgets,journeys commands: drafts require activated prerequisites to supply them, QA never skips blockers. D-005 protected-staging conflict is carried through path-specific audit/refusal and debt task; no broad unrelated cleanup.

## Licensing / source-access limitations

Model code and weights/output rights, brush tips/fonts/templates, stitch/HDR/focus/mesh algorithms, optional runtimes and codec changes are licence-sensitive and explicitly flagged. No vendor/model selected, licence approved, purchase or legal conclusion. Missing rights preserve adapter/interface, hide unsupported controls and require DEFERRED-FEATURES record with reason/unblock/owner decision; manual core workflow stays usable. No actual licence-blocked feature established solely by this plan.

The referenced Claude assessment URL could not be fetched: web tool returned `URL ... is not accessible via this tool.` Local approved engine/image summaries were used. Activation must recover and reconcile the assessment before promotion; no claim of reading its unavailable content. Linux/macOS/Windows evidence is required at implementation/QA and remains untested here.

## Actual validation

Command from lane-b worktree: `python planning/roadmap/drafts/1.7.3/validate-draft.py` (exit0):

```
PASS: 33 unique draft tasks (29 implementation/support + 4 gates); required headers/models/ranges/checkpoints/commit rules.
PASS: dependency references resolve; graph acyclic; REVIEW covers all 29 implementation/support tasks.
PASS: 26 full source snapshots match SHA-256; all 20 approved-source incorporation entries preserved.
PASS: prescribed gate names, sonnet models, release Kind/Version; git status --short empty (tracked worktree unchanged).
```

Earlier validator attempts failed with `AssertionError` during snapshot comparison, then `AssertionError: planning/roadmap/DECISIONS-2026-11-04.txt`: Windows CRLF was being translated twice in raw-decoded snapshots. Regenerated snapshots using text newline normalization; byte hashes still cover original raw sources. Later tracked-tree assertion failed because resolving the shared planning path selected montage-maker-dev rather than lane-b. Validator now anchors root to current worktree directory; lane-b status is clean. These were draft-validator defects, not app-test failures; no safety test rerun/quarantine.

Tests:none per task (planning only). No npm unit/typecheck/build/native/harness/platform test run or app screenshots required/claimed for these planning artifacts. Map unchanged because no source/contracts changed. Final git status is clean. Follow-up: authorized Lane A planner activation audit, split/renumber and external assessment recovery; future tasks remain draft. Stopped after this one task.
