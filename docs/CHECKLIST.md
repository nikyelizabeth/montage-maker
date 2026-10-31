# Checklist

Spec: [spec/2026-10-30-editing-release-and-library.md](spec/2026-10-30-editing-release-and-library.md). Status: `[ ]` open, `[~]` partly done (see HANDOFF), `[x]` done and verified.

## Phase A
- [x] A0 Spec, checklist, handoff; separate stable/dev identity and data folders
- [x] A1 Effect scopes (project, scene, panel in scene, clip) and stable randomization; project v4 migration
- [x] A2 Filters (9 + None as listed in the spec, strengths, single/stack/random/cycle, dynamic mode off by default, composition effects); their full controls are part of A5
- [x] A3 Transitions (10 kinds, pools, weights, every Nth, probability, boundary editing, clamping)
- [x] A4 Overlay presets (11 procedural), clip target, blend modes, pools, inheritance
- [x] A5 Effect UI (Quick/Advanced), multi-select, previews, help, performance, estimator terms
- [x] A6 Display titles
- [x] A7 Mixer, EQ, normalization/limiter, monitor volume
- [x] A8 Audio quality (export, Convert; Split / Trim reuses it in A11)
- [x] A9 Equal-part export
- [x] A10 Estimator completion and toolbar estimate
- [x] A11 Split / Trim workspace (fast and precise)

## Phase B
- [x] B1 Verification matrix (spec section 16), estimated vs actual
- [x] B2 Packaged 1.1.0 (NSIS + zip), tag, stable branch, dev worktree, release notes

## Phase C (planned only; not started until requested)
- [ ] C1 Protection/data model and migrations
- [ ] C2 Library organization/references/titles/views
- [ ] C3 Preparation/caches/duplicates
- [ ] C4 Shared-password encrypted folders and access layer
- [ ] C5 Independent folder passwords and locks
- [ ] C6 Individual project protection
- [ ] C7 Whole-Library encryption/migrations
- [ ] C8 Protected outputs/backups/restore/relocation
- [ ] C9 First-run setup
- [ ] C10 Tutorial button, contextual tours, help audit
- [ ] C11 Security review, performance, packaged testing, regressions
