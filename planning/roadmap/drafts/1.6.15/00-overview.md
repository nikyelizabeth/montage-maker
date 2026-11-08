# DRAFT 1.6.15 - Shared effects and motion library

Agent: Codex
Status: draft; Lane A refresh/activation required.
Base: lane-b 676c17e. Planning date: 2026-11-06.
No queue promotion, product changes or release performed.

## Journey status first
No product stage implemented/tested by this planning task. Targets: J4 titles/motion, J2/J7 tutorial recording/editing, J6 animatic titles and future J5 brand variants/Image/Live graphics. All previously passing stages must remain passing. Image/Live cores are later1.7.2/1.7.0: reusable providers now do not make those journeys available.

## Scope and precedence
Draft ownership: this directory plus explicitly requested report/status/log bookkeeping. No tracked/source/native/test/queue/map mutation. Current3900 PLAN override fixes feature slots3905..3940, REVIEW3945, QA3947, prep3948 and runner release3949. Support3942..3944 fits before review. Draft implementation is Lane A; Lane B does planning only. Haiku for bounded UI/pure logic/docs; sonnet for protected storage/imports, recording, renderers and release gates per applicable source rules.

All applicable source text is preserved verbatim in source-acceptance.txt, SHA-256 provenance in source-manifest.json. Original M1/M2/W1 bodies embedded unchanged in3915/3920/3925; companion tasks carry final acceptance. Stronger original npm test TWICE retained. Historical versions/release-note destinations/subjects route to current release/commit rules. Future/deferred features stay unscheduled.

## Current-code audit (existence evidence, not tested completion)
- shared/montage/keyframes.ts already supplies K1 {t,v,e}, linear/in/out/inOut/hold/bezier, bezierEase, finite/range/key limits, item-relative seconds, static defaults. kfExpr.ts flattens Bezier for FFmpeg with expression-depth limits. Reuse keyframes/kfExport/kfExprDepth tests.
- components/KeyframeControls.tsx has easing presets and a two-handle Bezier popover; store/keyframeEdits.ts routes operations. This is not full multi-property value/speed graph editing.
- shared/vor/{types,registry,plan}.ts is Stage A descriptive metadata for current looks/blends/transitions/transform/crop/text. Registry explicitly says nothing reads it at render time. Do not assume it is an executor.
- text.render references Chromium drawTextBlock and main/textRender.ts raster image overlays. docs/benchmarks/text-decision.md not found in this checkout; E06/PLAN3899y0/TextSpec recheck required. Keep current Chromium absent adoption evidence.
- CHECKLIST records A4 eleven procedural overlays; shared/montage/overlayPresets.ts and overlays.test.ts are particle reuse points. A2-A4 existing filters/overlays/transitions ground MO-FX, not a completed unified browser.
- shared/brand.ts is app branding, not SF-8 brand-kit storage. Scoped symbol search found no TextSpec/typewriter/particle/brandKit/stylePreset implementation; bounded search evidence, not exhaustive absence claim.
- Inventory marks M1/M2/W1/SF-2/8/18/CX-4/CP-1 planned; MO-FX partial on A2-A4. Refresh audit at activation because earlier unreleased work progresses.

## Coverage ledger
| Requirement | Tasks | Acceptance |
|---|---|---|
| M1 |3915/3916| all text in/out/directions/durations/easing/hover/letter-word reveal/blur/title/lower third; verbatim original3915 |
| M2 |3920/3921| slide/zoom/fade/stagger, scene/project defaults, rectangle morph/easing, stacking/borders; original3920 |
| W1 |3925/3926| named text/effect/transition/look presets, import/export, chosen profile sharing; original3925 |
| MO-FX/CX-4 |3926| ONE categorized searchable tagged/favourite preview browser, all studio type registrations, clip/scene/panel/background drops |
| SF-2 |3910/3911| value/speed, Bezier handles/easing/multi-select, shared Video/Image/Live |
| SF-8 |3930/3931| logos/fonts/licences/colours/intros/outros/lower thirds/watermark, one click/per profile/exportable |
| SF-18 |3935/3936| snow/sparks/confetti/dust/rain, extruded/bevelled text/lights, available GPU plus CPU/offline |
| CP-1 |3938/3939/3940| real opted-in click/keystroke/cursor capture, editable smooth zoom/pan/easing/intensity/segment off, parity; hook dependency unresolved |
| ARCH-7/EN-8/I04 |all visuals/3947| FFmpeg preserved, no compositor replacement, real tolerances/goldens/shared colour |
| E06 |3906/3915/3936| consume earlier multilingual TextSpec evaluation, no duplicate new text engine |
| T03 |3947| cross-studio/restore/rollback/journeys/soaks |
| PQ-8/MT-6 |3905| dependency refresh FIRST; current majors/support/advisories, separate upgrade plan if justified |
| MT-1/3/D-005 |3906/security tasks/3945| relevant unresolved debt and actual flag lifecycle, no recovery fallback removal |
| PQ-4/HD |every visible task/3942| local feature help/screenshots/coverage/onboarding/tutorials |
| PQ-3 |3943| changed-area extraction/pseudo-locale/logical CSS |
| PQ-7 |3944| licence-clean small demo copied from Help > What's new |
| PQ-5/PQ-9/RH/UX/QB/WJ |all/3947| three-platform artifacts, budgets/security/restore/health/journeys/bench ratchets |

## Dependencies and readiness check
Earlier1.6.7..1.6.14 are unreleased prerequisites, not completed facts. Verify QA-1.6.14 plus current K1/G2/G3/A2-A4, common timing/ARCH-2, PQ-2 versioning/backups, PQ-3 i18n, PQ-4 offline help, UX-2 components, EN-3 compatibility,1.6.12 chain presets and1.6.14 colour acceptance. E06 depends D05; I04 depends E03 AND E06, so colour milestone numbering alone is insufficient. T03 consumes each implemented slice.

CP-1 scheduling inversion: capture prototype/G-CAPTURE4099y0 and core1.6.17 follow this release.3938 may instrument an already-safe existing hook without backend replacement; adoption waits for its real gate.3939 pure curves can proceed from lawful fixtures independently.3940 and full CP-1 completion wait for actual recording if no safe current hook. Refresh must reconcile before publishing full milestone; fixture-only output never counts as capture and CP-1 is never silently dropped.

Readiness: shared ids/units/time/colour/alpha, capabilities/resources/RoI/halo keep future Image/Live/tiled executors possible. Explicit whole-frame text limits, no realtime32K claim. Protected derivatives keep durable output plus recipe with keyed profile storage. CPU/offline required, GPU only approved existing backend. G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-TEXT/G-CAPTURE never self-approved. Extension points recorded here because living architecture docs are outside Lane B ownership.

## Size and split proposal (not enacted)
17 implementation/audit tasks plus support/gates is above normal eight-feature limit and includes protected persistence/recording. Proposed useful slices: A graph plus text/panel motion3910..3921; B unified presets/brand3925..3931; C particles/3D/autozoom3935..3940, CP-1 schedule reconciled. Each split needs its own PQ-8/review/full QA/help/demo/release gates and retained acceptance. Actual versions/queue/map changes belong to authoritative Lane A PLAN refresh. No release/task-group creation or renumbering here. Full milestone and required gate slots retained while that proposal is evaluated.

MT debt budget is flexible: current D-001..004 target earlier layers, D-006 earlier music; do not fabricate cleanup.3906 rechecks unresolved relevant debt at activation; D-005 protected-path conflict is explicitly enforced in changed media/storage tasks and QA, never waived. No extra speculative architecture programme.

## Tasks (Depends establishes execution order)
| File | Id | Dependencies |
|---|---|---|
| 3905-MO-PQ8.md | MO-PQ8 | QA-1.6.14 (unreleased; verify done at activation) |
| 3906-MO-contract-audit.md | MO-contract-audit | MO-PQ8; E06 text evaluation PLAN3899y0; 1.6.14 shared-colour acceptance |
| 3910-MO-SF2-curves.md | MO-SF2-curves | MO-contract-audit; K1 verified; ARCH-2 automation contract |
| 3911-MO-SF2-editor.md | MO-SF2-editor | MO-SF2-curves; UX-2/PQ-3 foundations 1.6.12 |
| 3915-MO-M1-motion.md | MO-M1-motion | MO-SF2-curves; E06/TextSpec; MO-contract-audit |
| 3916-MO-M1-picker.md | MO-M1-picker | MO-M1-motion; MO-SF2-editor |
| 3920-MO-M2-panel.md | MO-M2-panel | MO-contract-audit; MO-SF2-curves; K1/G2/G3 verified |
| 3921-MO-M2-layout.md | MO-M2-layout | MO-M2-panel; MO-SF2-editor |
| 3925-MO-W1-store.md | MO-W1-store | MO-contract-audit; MO-M1-picker; MO-M2-layout; PQ-2/EN-3 persistence acceptance |
| 3926-MO-preset-browser.md | MO-preset-browser | MO-W1-store; MO-M1-picker; MO-M2-layout; 1.6.12 music presets; 1.6.14 colour presets |
| 3930-MO-SF8-store.md | MO-SF8-store | MO-W1-store; 1.6.14 colour contracts |
| 3931-MO-SF8-apply.md | MO-SF8-apply | MO-SF8-store; MO-preset-browser; MO-M1-picker |
| 3935-MO-SF18-particles.md | MO-SF18-particles | MO-preset-browser; MO-contract-audit; 1.6.14 colour acceptance |
| 3936-MO-SF18-3d-titles.md | MO-SF18-3d-titles | MO-M1-picker; MO-preset-browser; E06 outcome/TextSpec; MO-SF18-particles |
| 3938-MO-CP1-metadata.md | MO-CP1-metadata | MO-contract-audit; existing capture writer acceptance; G-CAPTURE decision IF backend adoption needed (future4099y0, not presumed) |
| 3939-MO-CP1-keyframes.md | MO-CP1-keyframes | MO-SF2-curves; MO-contract-audit; MO-CP1-metadata schema only (real capture integration not needed) |
| 3940-MO-CP1-ui.md | MO-CP1-ui | MO-CP1-metadata real hook verified; MO-CP1-keyframes; MO-SF2-editor |
| 3942-MO-PQ4-help.md | MO-PQ4-help | all visible feature tasks completed; PQ-4/HD-3 foundation1.6.12 |
| 3943-MO-PQ3-i18n.md | MO-PQ3-i18n | all release UI tasks; PQ-3 foundation |
| 3944-MO-PQ7-demo.md | MO-PQ7-demo | all shipped feature tasks; MO-PQ4-help; MO-PQ3-i18n |
| 3945-REVIEW-1.6.15.md | REVIEW-1.6.15 | MO-PQ8; MO-contract-audit; MO-SF2-curves; MO-SF2-editor; MO-M1-motion; MO-M1-picker; MO-M2-panel; MO-M2-layout; MO-W1-store; MO-preset-browser; MO-SF8-store; MO-SF8-apply; MO-SF18-particles; MO-SF18-3d-titles; MO-CP1-metadata; MO-CP1-keyframes; MO-CP1-ui; MO-PQ4-help; MO-PQ3-i18n; MO-PQ7-demo |
| 3947-QA-1.6.15.md | QA-1.6.15 | REVIEW-1.6.15 done; all features/support done OR explicit scope split in refreshed PLAN |
| 3948-prep-1.6.15.md | prep-1.6.15 | QA-1.6.15 Result done; no critical/high open |
| 3949-R-release-1.6.15.md | R-release-1.6.15 | prep-1.6.15 done; latest QA Result done; no critical/high open |
