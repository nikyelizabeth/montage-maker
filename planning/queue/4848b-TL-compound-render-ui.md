Status: ready
Id: 4848b-TL-compound-render-ui
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: opus
Size: medium
Depends: 4848-TL-compound-ops-followup; 4845-TL-frame-consumers; 4847-TL-sequence-tabs
Owns: src/main/render.ts and compound segment-cache integration, src/shared/ compound render-plan resolution, src/renderer/src/preview/, src/renderer/src/components/timeline/, src/renderer/src/store/ compound selection state, src/shared/commands.ts, docs/automation/exposed-commands.json, docs/help/, docs/MAP.md, test/ compound render and UI fixtures
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, src/shared/oplayer compound op semantics (change only with a stated reason)
Tests: npm run typecheck; test/compound.test.ts plus new compound render tests; final full npm test and npm run build
Patent: none known
Output: validated checkpoint SHA(s), actual test output, screenshots, Preview-vs-export pixel difference, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Finish compound clips (parent: 4848-TL-compound-ops, cp3 remainder). The ops and graph validation exist and are tested. Today a compound clip renders as a black filler.

## Numbered checkpoints
1. Export: resolve child sequences in the existing Preview/FFmpeg and shared colour pipeline. Prerender only when required, with cache identity covering child dependencies, timing, effects and active profile. Protected media and anything derived from it never touches disk unencrypted nor the shared cache. Done when equivalent grouped and ungrouped exports match frame for frame, a cyclic or missing reference fails safely, child edits invalidate cached parents, and cancel/crash/relock cannot serve stale output.
2. Preview: resolve the same sequence through the same pipeline. Done when nested transforms, effects and audio meet ARCH-3 parity thresholds with measured Preview/export evidence, and low-end proxy playback is checked.
3. UI: Group / Ungroup commands through the shared registry (Ctrl K), Edit and timeline right-click menus, and a breadcrumb to open and edit inside. Respect track locks and preserve scene/panel interactions. Report any additions to docs/automation/exposed-commands.json. Done when the harness groups clips, edits a child, returns to the parent, trims, undoes/redoes, and ungroups, with keyboard, dock/pop-out, and save-close-reopen checks.
4. Whole-block trim: preserve the child sequence timing and apply the host's trim window in Preview and export. Done when a trimmed compound agrees between Preview and export, the child sequence is unchanged, and the behavior is documented.
5. Docs: help page, COVERAGE entry, tutorial for the new journey stage, real harness screenshots looked at by eye, and `npm run docs:map`. Done when the final full npm test and build outputs are quoted and work is committed.

## Manager decisions
- Preserve the visible-window trim behavior verified by `test/compound.test.ts`.
- This combined task covers the outstanding compound-render and compound-UI work described in `4850-TL-compound-render.md` and `4849-TL-compound-ui.md`. Manager: reconcile the older overlapping queue entries.
- Unfinished UI ships dark behind a feature flag.
