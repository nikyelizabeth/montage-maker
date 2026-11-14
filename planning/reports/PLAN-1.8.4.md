# Report: PLAN-1.8.4

Agent: Claude
Lane: A (planning only, no product code, no queue mutation)
Result: done

## What
Wrote the 1.8.4 "Linked variations + project branching" task set into `planning/replan/proposed-tasks/1.8.4/` (the manager places them; current rule: planning tasks propose build tasks there, not in queue). 4990 is taken by PLAN-3d-compositing, so nothing uses it. No RELEASE-MAP edit (outside the task's safe scope; split proposal below).

## Files and scope coverage
| File | Covers |
|---|---|
| 00-overview.md | scope, code audit table, decisions, binding block (source acceptance carry-forward) |
| 4962-PQ8-refresh | PQ-8 dependency refresh, MT-6 support-status check |
| 4964-VAR-design-model | PF2-7 design + senior-engineer review (overlay, resolver, storage, hooks) |
| 4966-BRANCH-design-merge-model | owner 2026-11-11 branching: design + senior-engineer review of merge model |
| 4968-VAR-core-resolver | PF2-7 shared sources + selected edits, inheritance flags, clean version |
| 4970-VAR-store-encrypted | PF2-7 encryption/profile isolation, originals preserved, additive format |
| 4972-VAR-propagate-conflicts | PF2-7 propagation, preserved overrides, conflict view model (shared with branching) |
| 4974-VAR-UI-manager (+4975 UIREVIEW) | PF2-7 variation UI, per-item override flags, conflict view |
| 4976-VAR-export-presets | PF2-7 variation-specific export presets, export all |
| 4978-VAR-templates-reframe-hooks | YouTube 16:9, TikTok/Reels 9:16, lyric video, 1:1 teaser, clean; hooks for smart reframe, short-form (1.8.13), language versions PF2-4 (1.8.11) |
| 4980-BRANCH-core-store | branch create/switch/history, no media duplication, encrypted |
| 4982-BRANCH-merge | per track/clip/mix-setting merge, conflicts, undo |
| 4984-BRANCH-UI-compare-merge (+4985 UIREVIEW) | A/B compare, history, merge UI |
| 4986-DEBT-flags | MT-1/MT-3 |
| 4987-HELP-tutorials | HD-1/HD-2, J1 stage 7 tutorial |
| 4989-HEALTH-review | MT-7/8, DR drill, QB summary |
| gates/4993 REVIEW, 4995 QA, 4996 prep, 4997 R-release | gates (qa-engineer + senior-engineer, journeys, UI nightly all themes, RH-1, parity, two profiles, DPI, old projects) |

100% of PF2-7 and the 2026-11-11 branching addendum is mapped. Model split: haiku 4962/4986/4987; opus 4974/4984/4975/4985 (UI, per owner model rules); sonnet the rest.

## Readiness check
Reuses (never rebuilds): snapshots/rolling backups (`src/main/storage.ts`), history/undo (`src/shared/history.ts`), project model, export goals/formats, command registry, opsAudit. New extension points recorded in the overview/specs: `src/shared/conflicts/` (shared conflict model), `ReframeProvider`, `HighlightSelector`, `VariationSlots`. Not present in code today (grep): variation model, branch/merge, smart reframe, short-form tools (those arrive in 1.8.13, so variations ship manual reframe only and are honest about it).

## Size and split proposal
Too big for one release (about 11 feature tasks incl. 2 design tasks and 2 large UI tasks). Proposed split, not applied (RELEASE-MAP untouched):
- Part 1 "1.8.4 Linked variations": 4962, 4964, 4968, 4970, 4972, 4974, 4975, 4976, 4978, 4986, 4987, 4989 + gates.
- Part 2 "Project branching": 4966, 4980, 4982, 4984, 4985 (+ own help page) with prefixes 4997za-4997zv and gates 4997zw REVIEW, 4997zx QA, 4997zy prep, 4997zz R-release; add the RELEASE-MAP row. Variations part is a hard dependency (shared conflict model in 4972). The manager decides.

## Deviations / notes
- Task text says "queue files 4962-4990 in planning/queue" and "commit nothing"; current CURRENT-RULES (SPEED direction) says propose into planning/replan/proposed-tasks and prior PLAN tasks committed with `git add -f`, so I did that.
- No tests were run (planning only).
- Gate R-release must stay in queue-hold until prep is done (rule 2026-11-11 16:00).
- Open owner-visible questions: none blocking. Patent line: none known; check PATENT-CHECKLIST at activation.
