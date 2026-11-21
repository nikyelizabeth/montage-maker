# PLAN-1.8.7 REPORT (Music expansion) - coverage, slices A-D

Agent: claude (Haiku 5.5). Source: planning/roadmap/drafts/1.8.7 (00-overview.md "Proposed split"); task planning/CODEX-TASK.md (PLAN-1.8.7b).

## Slice A (queue/ unless noted)
| File | Id | Model | Covers (feature-inventory rows) |
|---|---|---|---|
| queue/5082-PQ8-A-dependency-refresh.md | M87-PQ8-A | sonnet | hygiene (PQ-8) |
| queue/5083-contract-audit.md | M87-contract-audit | haiku | MS-1, MS-6, MS-7 audit |
| queue/5084-delay-reverb.md | M87-delay-reverb | sonnet | MS-1 (tempo-sync, ping-pong) |
| queue/5085-chorus-flanger.md | M87-chorus-flanger | sonnet | MS-1 |
| queue/5086-phaser-autofilter.md | M87-phaser-autofilter | sonnet | MS-1 |
| queue/5087-transient-imager-lofi.md | M87-transient-imager-lofi | sonnet | MS-1 |
| queue/5088-racks-model.md | M87-racks-model | sonnet | MS-6 |
| queue/5089-racks-runtime.md | M87-racks-runtime | sonnet | MS-6 |
| queue/5090-midi-fx.md | M87-midi-fx | sonnet | MS-7 (arpeggiator reused) |
| queue/5091-fx-rack-ui.md | M87-fx-rack-ui | haiku | MS-1, MS-6, MS-7 UI |
| queue/50911-UIREVIEW-fx-rack-ui.md | M87-UIREVIEW-fx-rack-ui | sonnet | UI review step |
| queue/5092-debt-A.md | M87-debt-A | haiku | MT-1 (D-007) |
| queue/5093-help-demo-A.md | M87-help-demo-A | haiku | HD-1, HD-2 |
| queue/5094-T03-A.md | M87-T03-A | sonnet | T03 |
| queue/5095-REVIEW-A.md | M87-REVIEW-A | sonnet | REVIEW |
| queue/5096-QA-A.md | M87-QA-A | sonnet | QA |
| queue-hold/5097-prep-A.md | M87-prep-A | sonnet | prep (held until QA done) |
| queue-hold/5098-R-release-A.md | M87-R-release-A | sonnet | release (runner only, held) |

## Slice B (written by PLAN-1.8.7b; source drafts 508018-508035)
Numbering: 5099a-5099r (letter suffixes, sorts after 5098 and before 5100).
| File | Id | Model | Depends | Covers |
|---|---|---|---|---|
| queue/5099a-PQ8-B-dependency-refresh.md | M87-PQ8-B | sonnet | M87-R-release-A | PQ-8 |
| queue/5099b-wavetable.md | M87-wavetable | sonnet | PQ8-B | MS-3 |
| queue/5099c-fm.md | M87-fm | sonnet | wavetable | MS-3 |
| queue/5099d-granular.md | M87-granular | sonnet | fm | MS-3, MS-12 |
| queue/5099e-ep-organ-strings.md | M87-ep-organ-strings | sonnet | granular | MS-3 |
| queue/5099f-instrument-browser.md | M87-instrument-browser | haiku | ep-organ-strings | MS-3 UI |
| queue/5099g-launcher-model.md | M87-launcher-model | sonnet | instrument-browser | MS-2 |
| queue/5099h-launcher-schedule.md | M87-launcher-schedule | sonnet | launcher-model | MS-2 |
| queue/5099i-launcher-record.md | M87-launcher-record | sonnet | launcher-schedule | MS-2 |
| queue/5099j-launcher-arrangement.md | M87-launcher-arrangement | sonnet | launcher-record | MS-2 |
| queue/5099k-launcher-ui.md | M87-launcher-ui | haiku | launcher-arrangement | MS-2 UI |
| queue/5099l-debt-B.md | M87-debt-B | sonnet | launcher-ui | MT-1, MT-3 |
| queue/5099m-help-demo-B.md | M87-help-demo-B | haiku | debt-B | PQ-3, PQ-4, PQ-7, HD-1, HD-2 |
| queue/5099n-T03-B.md | M87-T03-B | sonnet | help-demo-B | T03 |
| queue-hold/5099o-REVIEW-B.md | M87-REVIEW-B | sonnet | T03-B | MT-5, RH-2 (gate) |
| queue-hold/5099p-QA-B.md | M87-QA-B | sonnet | REVIEW-B | RH-1, RH-2, RH-3, PQ, WJ, QB, UX (gate) |
| queue-hold/5099q-prep-B.md | M87-prep-B | sonnet | QA-B | PQ, CL, RH (gate) |
| queue-hold/5099r-R-release-B.md | M87-R-release-B | sonnet | prep-B | release (Version placeholder; runner only) |

## Slice C (written by PLAN-1.8.7b; source drafts 508036-508050)
Numbering: 5100a-5100o.
| File | Id | Model | Depends | Covers |
|---|---|---|---|---|
| queue/5100a-PQ8-C-dependency-refresh.md | M87-PQ8-C | sonnet | M87-R-release-B | PQ-8 |
| queue/5100b-doubler.md | M87-doubler | sonnet | PQ8-C | MS-8 |
| queue/5100c-harmonizer.md | M87-harmonizer | sonnet | doubler | MS-8 |
| queue/5100d-vocoder.md | M87-vocoder | sonnet | harmonizer | MS-8 |
| queue/5100e-tempo-ramps.md | M87-tempo-ramps | sonnet | vocoder | MS-11 |
| queue/5100f-scoring-hitpoints.md | M87-scoring-hitpoints | sonnet | tempo-ramps | MS-9 |
| queue/5100g-scoring-display.md | M87-scoring-display | haiku | scoring-hitpoints | MS-9, I04 |
| queue/5100h-sound-design-sendto.md | M87-sound-design-sendto | sonnet | scoring-display | MS-12 |
| queue/5100i-vocal-ui.md | M87-vocal-ui | haiku | sound-design-sendto | MS-8 UI |
| queue/5100j-help-demo-C.md | M87-help-demo-C | haiku | vocal-ui | PQ-3, PQ-4, PQ-7, HD-1, HD-2 |
| queue/5100k-T03-C.md | M87-T03-C | sonnet | help-demo-C | T03 |
| queue-hold/5100l-REVIEW-C.md | M87-REVIEW-C | sonnet | T03-C | MT-5, RH-2 (gate) |
| queue-hold/5100m-QA-C.md | M87-QA-C | sonnet | REVIEW-C | RH, PQ, WJ, QB, UX (gate) |
| queue-hold/5100n-prep-C.md | M87-prep-C | sonnet | QA-C | PQ, CL, RH (gate) |
| queue-hold/5100o-R-release-C.md | M87-R-release-C | sonnet | prep-C | release (Version placeholder; runner only) |

## Slice D (written by PLAN-1.8.7b; source drafts 508051-508064)
Numbering: 5101a-5101n, with AE-2 split as 5101e, f, g, g1, g2, g3.
| File | Id | Model | Depends | Covers |
|---|---|---|---|---|
| queue/5101a-PQ8-D-dependency-refresh.md | M87-PQ8-D | sonnet | M87-R-release-C | PQ-8 |
| queue/5101b-daw-parse.md | M87-daw-parse | sonnet | PQ8-D | SW-5 |
| queue/5101c-daw-apply.md | M87-daw-apply | sonnet | daw-parse | SW-5 |
| queue/5101d-daw-ui.md | M87-daw-ui | haiku | daw-apply | SW-5 UI |
| queue/5101e-AE2-decision.md | M87-AE2-decision | sonnet | daw-ui | AE-2 (GO decision record, default-on row) |
| queue/5101f-AE2-classify.md | M87-AE2-classify | sonnet | AE2-decision | AE-2 item 2 (rules, hysteresis, override) |
| queue/5101g-AE2-preprocess.md | M87-AE2-preprocess | sonnet | AE2-classify | AE-2 items 1-2 (worker pool, RtEngine lanes, switch), flag off |
| queue/5101g1-AE2-plugin-host.md | M87-AE2-plugin-host | sonnet | AE2-preprocess | AE-2 item 3 (AE-1 host IPC, rtOnly, demotion) |
| queue/5101g2-AE2-ui.md | M87-AE2-ui | sonnet | AE2-plugin-host | AE-2 item 4 (per-track control, counters) |
| queue/5101g3-AE2-soak.md | M87-AE2-soak | sonnet | AE2-ui | AE-2 item 5 (QUIET soak, default recommendation) |
| queue/5101h-debt-D.md | M87-debt-D | sonnet | AE2-soak | MT-1, D-007 |
| queue/5101i-help-demo-D.md | M87-help-demo-D | haiku | debt-D | PQ-3, PQ-4, PQ-7, HD-1, HD-2 |
| queue/5101j-T03-D.md | M87-T03-D | sonnet | help-demo-D | T03 |
| queue-hold/5101k-REVIEW-D.md | M87-REVIEW-D | sonnet | T03-D | MT-5, RH-2 (gate; untrusted import review) |
| queue-hold/5101l-QA-D.md | M87-QA-D | sonnet | REVIEW-D | RH, PQ, WJ, QB, UX (gate) |
| queue-hold/5101m-prep-D.md | M87-prep-D | sonnet | QA-D | PQ, CL, RH (gate) |
| queue-hold/5101n-R-release-D.md | M87-R-release-D | sonnet | prep-D | release (Version placeholder; runner only) |

## Coverage of the feature inventory
| Row | Tasks |
|---|---|
| MS-1 | 5084, 5085, 5086, 5087, 5091 (slice A) |
| MS-2 | 5099g, h, i, j, k (plus T03 5099n, help 5099m) |
| MS-3 | 5099b, c, d, e, f (plus help 5099m, T03 5099n) |
| MS-6 | 5088, 5089, 5091 (slice A) |
| MS-7 | 5090, 5091 (slice A) |
| MS-8 | 5100b, c, d, i (plus help 5100j, T03 5100k) |
| MS-9 | 5100f, g (plus T03 5100k) |
| MS-11 | 5100e (plus T03 5100k) |
| MS-12 | 5099d, 5100h (plus T03 5100k) |
| SW-5 | 5101b, c, d (import), 5101i, j, k (help, T03, review) |
| AE-2 | 5101e, f, g, g1, g2, g3 (GO, shipped dark behind a flag, default off until soak) |
| I04 | 5100g (approved colour transforms only) |
| T03 | 5094 (slice A), 5099n, 5100k, 5101j |
| MS-4, MS-10 | Not scheduled: future Advanced AI per the overview (no task, no approval implied). |

Every MS row (1-3, 6-9, 11, 12) and SW-5 has at least one task. Check: `planning/queue*/5099*`, `5100*`, `5101*` only; see the numbering check in the report.

## Decisions (Agent: claude, PLAN-1.8.7b)
- Numbering: slice B 5099a-r, slice C 5100a-o, slice D 5101a-n with AE-2 split into 5101g1-g3. All inside the PLAN range 5082-5110. The release gates 5113 (REVIEW), 5115 (QA), 5116 (prep), 5117 (R-release) are NOT used here; the planner reserves them for the release-level gate.
- Gates: REVIEW, QA, prep and R-release of slices B, C and D are in queue-hold/ (the literal rule "gate files for slice B go to queue-hold"). Slice A kept REVIEW and QA in queue/. The planner may move them.
- Versions: R-release-B/C/D carry "Version: PLANNER-ASSIGN"; they cannot run until the planner sets a collision-checked version.
- AE-2: the draft said the prototype report was absent. It is present (commit da9ec60ff): Result done, recommendation GO, conditional (ships dark behind a flag; default off until QUIET soak). The AE-2 files implement the 5 items of the AE-2 section in planning/queue/5080-PLAN-1.8.7.md, which is in HEAD (commit da9ec60ff) but not in this working tree. Worker-pool work inside the existing engine is treated as compatible scheduling (no owner gate); any new process or engine is "needs owner" and not written.
- Models: the drafts' models were kept; no opus. Native/RT, security, import parsing, encryption and gates are sonnet; docs, help and UI-text tasks are haiku.
- Planning is not product work: no product code, no tests, no release-map edit.

## Numbering check (checkpoint 5)
Command run: Glob `planning/queue*/5{099,10[0-9],11[0-9]}*.md`. Result: 50 files, all in slices B-D: 5099a-r (18), 5100a-o (15), 5101a-n with g1-g3 (17). No file with prefix 5110-5119 exists; no duplicate prefix against queue/ or queue-hold/. Slice A files (5082-5098, 50911) are unchanged.

## Not yet done (follow-up)
- The 1.8.7 release-level gates 5113/5115/5116/5117 are not written (planner activation).
- The RELEASE-MAP and version assignment for slices B-D are the planner's.
- docs/help and tutorial pages are the feature tasks' work, not this planning task's.
