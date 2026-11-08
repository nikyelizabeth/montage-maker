# Task (DRAFT - Lane A refresh required)

Status: draft
Id: CP-X3-ST1-templates
Release: 1.6.16
Lane: A
Model: haiku
Size: small
Owns: src/shared/montage/layers.ts and preset commands; renderer preset/Inspector UI; test/layers.test.ts, test/panelEdges.test.ts; docs/help/video/picture-in-picture.md
Must-not-touch: stable checkout/data, native RT/security policy, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; focused tests named below; full npm test and npm run build before final checkpoint; native tests if affected
Depends: CP-PQ8-refresh; CP-contract-audit; G2/G3 existing panel edges; 1.6.15 preset browser
Output: validated commit SHA(s), actual verification output, report and screenshot paths where relevant

## Goal and acceptance
X3 + ST-1: reuse current placement presets; four corner insets S/M/L with margins, side-by-side and top/bottom split-screen; G3 border/shadow; apply selected panel or add panel. Journey: J2/J7 edit and J3 video podcast layout.

## Numbered checkpoints (bounded 1-3h each)
1. Audit current layers position presets (including br watermark), panel geometry and edge math. Done when existing behavior is preserved and only missing template fields/operations added with deterministic layout, aspect and undo tests.
2. Integrate data-only typed templates with shared preset browser and Inspector. Done when add-vs-apply is explicit, one undo restores panel count/geometry/content, custom Pro values survive Quick switching, no silent media/timeline insertion.
3. Verify four corners x S/M/L plus side-by-side/top-bottom, margins/borders/shadows on portrait/landscape. Done when real preview/export ROI parity and save/reopen pass, small/detached/DPI keyboard checks, help/screenshots and full npm test twice/typecheck/build recorded.

## Binding acceptance and execution rules
Read 00-overview.md, source-acceptance.txt (applicable source lines are acceptance), docs/MAP.md and touched module READMEs before edits. Narrow Owns to audited files/symbols at activation. Preserve functions; reuse existing layer/overlay/background, op-layer commands, VOR, shared automation/timebase, Inspector, Library, Player, jobs and preset families. No parallel studio implementation. Main owns security and media access; pure shared code never imports UI/main. Run docs:map and docs:map:check after source/contract changes.
APPROVED IMPLEMENTATION only: compatible reversible extensions on current preview/FFmpeg paths. E04 remains EXPERIMENT in the existing prototype programme; I05 is PRODUCTION MIGRATION, NOT activated here without scope-specific G-GPU owner approval. I04 uses completed E03/E06 colour work from 1.6.14/1.6.15; do not replace that engine. G-DATA/G-MIGRATE/G-MEDIA and capture/text/document gates remain separate. No new engine/process/security policy or automatic gate approval. Existing renderer remains operational indefinitely if no adoption decision exists.
One project, multiple nondestructive workspaces. Stable ids, explicit coordinate/time units, integer/rational conversions through existing timebase, premultiplied alpha and declared working/display/output colour spaces. Layer/effect ordering is explicit. All edits validated, previewable and one undo action; no source overwrite. Keep actual derived outputs plus recipes/provenance/licences (nondeterministic output cannot be recreated by recipe alone). PQ-2/EN-3 versioning, unknown-field retention, safe newer-format refusal, atomic verified writes/pre-migration backups and restore apply; no store migration disguised as a feature flag.
Protected originals AND masks/proxies/analysis/derivatives/presets/backups/metadata never persist plaintext or enter shared caches. Reuse existing private encrypted storage; if a backend cannot honor this, refuse that protected operation clearly, preserve data and track the blocker. S1 per-profile key domains/no cross-profile equality oracle; S2 retained actual output; S3 realistic large/protected/hidden/decoy/old/incomplete-recording kill/restore/rollback fixtures. Lock/profile switch cancels stale access and clears previews. Logs exclude keys, paths, names/media and Private Browsing history. D-005 requires path-specific evidence, not a waiver.
Video-only never starts audio service. RT audio never waits on IPC/disk/locks/renderer or allocates. Existing recording Stop remains immediate; switching views never disrupts recording/plugin state/export. CPU/integrated/no-GPU compatibility and explicit capability/fallback/cost/RoI/halo declarations; offline/cached RGBA paths where needed, encrypted for protected profiles. No 16K/32K or real-time capability claims without measurement.
UX-1/2/SP-2 shared components/tokens, gestures, shortcuts, undo names, selection and Inspector; written reason plus consistency QA for studio variants. Quick/Standard/Pro never changes content or hides modified data. Accessible keyboard/list alternatives, focus/typing and reduced motion; new strings use existing i18n and logical CSS. Each user-visible feature ships truthful docs/help/video/<feature>.md, F1/search link, COVERAGE entry and real app-harness screenshots inspected; newly possible journey stages ship tutorials with real fixtures. Support tasks supplement, never defer feature documentation until after a feature is called done.
Windows/macOS/Linux build/test acceptance; record tested/untested hardware honestly. Harness/native/GPU work through planning/hw.ps1 with isolated TEMP MONTAGE_USER_DATA/MM_DATA only. Visual changes compare same actual preview/export frame and affected ROI (not whole-frame mean alone), report pixel differences and operation-specific EN-8 tolerances with CPU/integrated/available GPU references. Preserve existing ARCH-3 mean<3 gate; no threshold weakening. Never quarantine safety, security, integrity, encryption, recovery, recording or parity tests. Licence-clean fixtures only; no installs/accounts/purchases; any codec/encoder/FFmpeg build change updates CODEC-LICENSING and notices, never switches defaults for licensing.
Commit rule: validated checkpoints on develop, message '<release> <area>: <Id> ... (<Agent>)'; update STATE before each commit and stopping, HANDOFF/CHECKLIST for completed stage steps, report Agent, actual counts/verbatim failures, screenshots, review findings and risks. Never leave verified finished product work uncommitted. No master/tags/stable checkout/data changes, hand push/tag/publish, runner edits or unrelated refactor. Runner performs R-release only. Planning drafts themselves are ignored and not committed.

## Preservation: original task copied verbatim
Release routing: 1.6.16; historical release/prep paths below are preserved evidence, not write authorization. Use current 4048 prep release notes. Original one-commit subjects acquire required release/Id/agent suffix. Original full-suite-twice acceptance is retained for X1-X5.

# Task

Status: queued
Model: sonnet
Id: X3-pip-presets

## Goal: Picture-in-picture presets (owner request 2026-11-03 16:17, for 1.6.35)
Quick PiP presets: corner inset (4 corners, size S/M/L, margin), side-by-side, top/bottom, with border/shadow from G3; applies to a selected panel or adds a new one.

- Commit: `Compositing: picture-in-picture presets`.
- Release note goes into planning/queue/1000-9gy-prep-1.6.35.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.
