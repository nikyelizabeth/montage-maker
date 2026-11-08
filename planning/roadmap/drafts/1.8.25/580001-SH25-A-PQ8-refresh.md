# Task (DRAFT - Lane A activation required)

Status: draft
Id: SH25-A-PQ8-refresh
Release: 1.8.25 (candidate slice A; version assigned only on activation)
Lane: A
Model: sonnet
Size: small
Depends: Shipped Documents depth DG-4 Sheet slice and G-DOCS approved integration; shared UI registries/design system; current i18n/help foundation (resolve actual completed IDs at activation)
Owns: package.json; package-lock.json; docs/DEPENDENCIES.md; docs/SUPPORT-POLICY.md
Must-not-touch: stable checkout/data; runner/agent/release scripts; unrelated modules; queue files outside activated scope; native/audio-service unless separately authorized
Tests: npm run typecheck; targeted test files resolved from current DG-4 symbols during checkpoint 1; full npm test; npm run build; npm run docs:map:check
Output: validated commit SHA(s), report with Agent and actual evidence

## Goal and acceptance
PQ-8 first task: refresh within current majors and audit readiness for this slice.

## Numbered checkpoints (each bounded to 1-3 hours)
1. Audit existing DG-4 implementation, contracts and prior slice results; record exact symbols, relevant test command paths and fixture expectations before changing code. Done when missing behavior is mapped and already verified work is excluded; any absent prerequisite is named and dependent work waits.
2. Deliver this bounded slice. Done when: Public-registry within-major refresh, npm audit --omit=dev, official support/security advisories for Electron/Node/JUCE/FFmpeg/libvips and changed licence texts recorded; lockfile committed; full tests/build pass; major upgrade need gets a separate task, no implicit migration. DG-4 model/import/export/encryption tests and approved G-DOCS evidence are located before dependent work. If the concrete implementation exceeds 3 hours, split into numbered follow-ups before REVIEW/QA, preserving every acceptance line; do not call a category complete from a minimal sample.
3. Verify and document. Done when Tests output and fixture results are quoted verbatim with counts/failures; relevant real isolated-data hardware-locked app checks and screenshot paths are recorded; help/tutorial/feature inventory and map are current; no unexplained regression remains; checkpoint is committed under the rule below.

## Binding execution and preservation rules
Draft only: activation by Lane A must refresh the source audit, resolve prerequisite task IDs from shipped milestone evidence, and narrow Owns to exact files. Do not treat candidate directories as permission for unrelated edits. Read docs/MAP.md and touched module contracts first. Reuse DG-4 Sheet engine, current operation log/undo, versioned atomic save/backups, central security and media access; no new engine/process/store or production migration is approved here. Preserve unknown fields and original imports; never execute macros or fetch external workbook links automatically.
Use shared components/tokens and command/toolbar/menu/context-menu/panel/Inspector registries; update feature inventory. Full keyboard editing and accessible grid/table alternatives; all interaction states, themes, 100/125/150/200% scaling and responsive guideline sizes; workArea-safe windows/popups; preserve shortcuts and features. Strings through current i18n, logical CSS, locale-aware display distinct from formula storage. Current help plus real app-harness screenshots and truthful tutorial for each newly possible journey ship with the feature, not after release.
Protected data/derived caches/temp/backups remain encrypted per profile; no shared cache, identifying logs, automatic upload or Private Browsing backups. Range edit protection is not encryption. Video-only projects never start audio service. Windows/macOS/Linux evidence separately labelled tested/unverified; no invented platform pass.
Own code or verified permissive dependencies only; inspect actual package/version licence and record docs/DEPENDENCIES.md/notices before adoption. HyperFormula GPL/commercial is excluded absent licensing review and owner agreement; no LibreOffice/GPL runtime bundling by assumption. LGPL only dynamic and replaceable with required terms. Blocked capability keeps adapter/interface and gets DEFERRED-FEATURES row with reason/unblock/owner decision, never disappears. No purchase/install/account creation for reference apps.
Commit rule: update STATE before each validated checkpoint commit on develop; subject ends (<Agent>); quote actual output/counts and failures, screenshots, limitations and Agent in report. Full npm test and npm run build once before final task commit; never quarantine security/integrity/recovery tests. Regenerate/check docs:map after source/contract changes. Release publication belongs exclusively to runner; no manual push/tag/publish.
