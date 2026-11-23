# UIREVIEW-AU-mix-tools-fix (second and last round)

Agent: claude-opus
Result: done
Verdict: **PASS** (0 high, 0 medium, 4 low). All six first-round findings (M1, M2, L1–L4) are fixed in code and covered by tests. The low items left over are in ONE polish file, `planning/queue-hold/2200a12eb-POLISH-AU-mix-tools.md`. Under the review-loop cap this review queues no further fix round.

Screen: Music studio › Mixer › Tools › Mix assistant (`src/renderer/src/components/music/MixAssistant.tsx`). No board exists, so I judged it against docs/spec/ux-guidelines.md, the shared components and the Reference match box above it.

## Evidence used
- Read myself: fix report `planning/reports/FIX-AU-mix-tools-review.md`, first review `planning/reports/UIREVIEW-AU-mix-tools.md`, fix commits `b8aff6377` and `c5e402258` (file list), `MixAssistant.tsx` (whole, 183 lines), `MixAssistantData.ts` (whole), `store/testHooksFlag.ts` (whole), `test/mixAssistantDom.test.tsx` (whole), `docs/help/music/mix-assistant.md`, `Mixer.tsx:1095-1114` (Tools open event), `MasteringPanel.tsx:69-84` (sibling command pattern), grep of `music.mixAssistant` / `mm-open-mixer-tools` in `src/`.
- **Harness paused** (planning/NO-APP-HARNESS exists), so there are no app shots. Mirage / Light / High contrast at 1280x800 and 1366x768 were NOT shot. The "visible without scrolling" check rests on DOM order (test) plus `scrollIntoView({block:'nearest'})` on the status line. The real-pixel check stays owed in `planning/app/checks/mix-tools-ui.mjs` (`visibleAfterApply`) for when the harness is back. I did not run any tests myself. This task is review-only, and the builder's quoted run was `tests 124, pass 124, fail 0` plus `mixAssistantDom` `tests 5, pass 5, fail 0` after the boundaries fix.

## Re-check of round-1 findings
| # | Element | Expectation | App (code) | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Empty state | Heading, Target segment and one honest line. No buttons and no instruction to do something that does not exist. | `analysed === 0` renders only "Suggestions need track level analysis, which this build cannot run yet." The target hint, Apply and Undo are not rendered (`MixAssistant.tsx:120,132,137,143-147`). Tested by `no analysis: one honest line…`. | None. Undo can still appear here if the last music undo step is an Apply. That is a deliberate builder decision (an Apply can always be taken back) and I accept it. | fixed |
| M2 | Feedback after Apply | Confirmation and Undo visible where the user clicked | The status, Apply and Undo now come before the step list and the within-target line (`:126-141`). The status scrolls into view with `block:'nearest'` (`:64-67`). The test asserts the DOM order. | No pixel proof at 1280x800 / 1366x768 (harness paused). | fixed (pixels untested) |
| L1 | Ctrl K heading | Heading at the top of the pane | `.monitor-box-head` `scrollIntoView({block:'start'})` (`:50`), tested. | None | fixed |
| L2 | Shortcut text | `Ctrl+Z` | Status text: "Undo (or Ctrl+Z) takes it back." Tested. | None | fixed |
| L3 | Step label | "Level · Audio 1: 0.0 → −4.0 dB" | `mixStepLabel` uses a typographic minus and adds + for positive values. Tested (exact string). | None for tracks. The master step reads "Master · Master: …" (see P3). | fixed |
| L4 | Harness global | Only installed with test hooks on | `whenTestHooks` installs `__mmMixTools` only when `flags().testHooks === true`. The flag lookup moved into the store layer, so `lint:boundaries` passes. Tested. | None | fixed |

## New / remaining differences (all low → polish file)
| # | Element | Expectation | App | Difference | Severity |
|---|---|---|---|---|---|
| P1 | Status line lifetime | The confirmation matches the current state | `status` is cleared only by Apply or Undo. After a global Ctrl+Z, a Target change or new analysis, the box still says "Applied N suggestions as one step…" even though the Undo button has disappeared (`canUndo` false). | Stale confirmation | low |
| P2 | Action placement | Choices first, then the action that applies them (the usual pattern for a form or list) | Apply sits above the list of checkboxes it applies, because the M2 fix moved it there. The status and Undo being above the list is what M2 asked for; Apply could stay below the list, or be paired with Undo in one row. | Action comes before its choices | low |
| P3 | Master step label | No repeated words | `mixStepLabel('master','Master',…)` gives "Master · Master: −1.5 → +2.0 dB" | Word repeated | low |
| P4 | Help page order | The help page leads with what the user can do in this build | `docs/help/music/mix-assistant.md` describes the Target → suggestions → Apply steps first and only explains under "When there is nothing to suggest" that this build cannot produce the analysis. No screenshot (harness paused). There is no `docs/help/COVERAGE.md` row (the builder proposed one). | Limitation shown late; screenshot and coverage row owed | low |

## UX checks
| Check | Result |
|---|---|
| Honest empty state (one line, no buttons) | ok (M1) |
| Confirmation + Undo visible after Apply at 1280x800 / 1366x768 | DOM order ok; pixels **untested** (harness paused) |
| Ctrl K heading scroll | ok (`block:'start'`). Uses the same open-Tools event as Mastering and Meter scopes. |
| Step label format | ok (tracks); P3 for master |
| "Ctrl+Z" wording | ok |
| Harness global gated by test hooks | ok |
| Shared components only | ok: `Button`, `Checkbox`, `SegmentedControl`, `InfoTip`; no raw `<button>`/`<input>` |
| All themes | **untested** (harness paused). Uses only the same classes as Reference match (`monitor-speakers`, `mx-cap monitor-box-head`, `refmatch-move`) and `muted small`, so theme behaviour should follow that box. |
| Registry / held from automation | ok (`music.mixAssistant`, AI, secondary, scoped music+combined) |

## Follow-up
- `planning/queue-hold/2200a12eb-POLISH-AU-mix-tools.md` (visual polish v5): P1–P4, plus harness shots in every theme at 1280x800 and 1366x768 once the harness is back.
- The manager writes the SIGNOFF line.

Agent: claude-opus
