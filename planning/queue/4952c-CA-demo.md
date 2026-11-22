# Task

Status: queued
Id: 4952c-CA-demo
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: exact allowlist narrowed at checkpoint 1: the demo project and its manifest (generated assets only), docs/help/ "What is new" entry, scripts only through an existing demo task, docs/DEPENDENCIES.md (demo asset licences), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership; no downloaded third-party media
Tests: npm run typecheck; the existing demo manifest test named in checkpoint 1; full npm test and npm run build before the last commit
Depends: 4952b-CA-i18n
Output: validated commit SHA(s), actual test output, report planning/reports/4952c-CA-demo.md
Coverage: PQ-7 (demo for the release)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492032-CA-demo.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Small licence-clean demo showing released captions/text/podcast/board/takes, reachable as a copy from Help > What is new; manifests/attribution, generated assets only.

## Numbered checkpoints
1. Audit: read the existing demo task pattern and manifest; list the assets to be generated; narrow Owns. Done when the asset list and licences are recorded.
2. Implement the demo as generated assets with a manifest and attribution; reachable from Help > What is new as a copy. Done when the manifest test passes and the copy action creates a project without touching the demo original.
3. Verify, document, commit: in-app check of the Help > What is new entry with one screenshot; typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 demo: 4952c-CA-demo ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
