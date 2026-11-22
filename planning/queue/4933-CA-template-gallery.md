# Task

Status: queued
Id: 4933-CA-template-gallery
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/renderer/ Home template gallery and File > New from template (registry entries only), src/shared/ built-in starter definitions, test/ gallery tests, docs/help/ (templates page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test <gallery test named in checkpoint 1>; full npm test and npm run build before the last commit
Depends: 4932-CA-K11-template-format, 4931-CA-title-presets
Output: validated commit SHA(s), actual test output, UI screenshots, report planning/reports/4933-CA-template-gallery.md
Coverage: K11 (gallery, save-as-template and drag-fill placeholders)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492012-CA-template-gallery.md (full Goal, numbered checkpoints, binding acceptance); docs/spec/ux-guidelines.md.

## Goal
Home gallery and File > New from template, save-as-template and drag-fill placeholders; licence-clean code-built starters; preserve layouts and settings across workspaces.

## Numbered checkpoints
1. Audit: read the Home page and File menu code and the shared components; narrow Owns; apply the UI rules (shared components and tokens, registry entries, Ctrl K). Done when the gallery reuses shared components and no one-off control is added.
2. Implement the gallery, save-as-template and drag-fill placeholders; code-built starters only. Done when a fixture creates a project from each starter and a placeholder accepts a dropped clip.
3. Verify, document, commit: in-app check of the gallery in one theme (screenshot under planning/app/shots/4933-*.png) plus a UI self-check against the board; typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 projects: 4933-CA-template-gallery ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
