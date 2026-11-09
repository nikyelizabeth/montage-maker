# UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip (1.6.9, queue 3451yg1b)

Agent: claude-opus
Result: done (review complete). **Verdict: FAIL** (0 high, 2 medium). Every high and medium item from the previous review is fixed. The two medium items below are new. Fix task: planning/queue/3451yg1c-FIX-UX-music-docked-mixer-and-meter-strip-review2.md. Re-review: planning/queue/3451yg1d-UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip-review2.md.

Entry note: `git status` was not clean when this session started (planning/CODEX-TASK.md, planning/CURRENT-RULES.md, planning/app/checks/*, many planning/app/shots/*.png and others were modified by other sessions or the runner). None of those were committed here.

## Images read (by this reviewer)
- Boards: planning/designs/concept/MainV3.png, planning/designs/concept/MixerV2.png
- App: planning/reports/fidelity/music-arrange-{mirage,light,hc}-{1440x900,1366x768}.png, music-mix-{mirage,light,hc}-{1440x900,1366x768}.png (all 12), plus the side-by-sides music-arrange.png and music-mix.png.
- No new shots were taken because the builder's set covers every needed view. No product code was changed.

## Standing owner rules
| rule | app | ok? |
|---|---|---|
| Menu row File Edit View Media AI Tools Window Help | present in all 12 shots | ok |
| "Music Video" naming | the tab says "Music Video" | ok |
| AI button in brand gradient | "AI" at top right | ok |
| Export estimate chip before Export | no Export or estimate chip in the Music bar | not ok. Already queued as planning/queue/3451yi2-FIX-music-bar-export-estimate-chip.md, so it is not duplicated here |
| Honest UI | LUFS/GR/VCAs are left out rather than faked; empty send rows are blank | ok |
| No long hint lines | the insert notice is now the shared, dismissable warning Notice (a warning, not a hint). The "Start your song" line sits outside this screen region | ok / low |
| Tokens / typography | shared Notice and strip cards; same fonts as the rest of the studio | ok |

## Previous findings: verification
| # | previous finding | now (from the shots) | status |
|---|---|---|---|
| H1 | raw insert-effects sentence | shared Notice with warn icon, tinted border, padding and ✕, in all themes and both sizes | fixed |
| H2 | sliced docked strip | whole strips only: 4 strips with a scrollbar, then Master, at 1440 and 1366. Nothing is cut at the dock edge | fixed |
| H3 | empty full-width bar under the meter | meter and scrub line share one row; no extra boxed row | fixed |
| M1 | short docked faders | at 1440x900 the faders run from y≈410 to y≈635 and fill the dock above dB/M/S/out. At 1366 they are about 95 px tall, limited by the dock height | fixed |
| M2 | idle meters empty with "--" | the dim green→red unlit gradient shows in all three themes | fixed |
| M3 | Mix Master meter / dB row | the Master meter matches the strips and its dB sits on the strips' dB row (y 656 at 1440, y 547 at 1366) | fixed. Master M/S MISSING, accepted reason: the model has no master mute/solo |
| M4 | Mix M/S below the fold at 1366 | dB, M/S and routing are all visible at 1366x768 | fixed |
| M5 | Add group / return clipped | visible and not clipped at both sizes | fixed |
| M7 | docked row labels | EFFECTS / SENDS / PAN / OUT, aligned with the rows | fixed |
| U1 | two output meters | the status-bar Output meter is gone; only the transport meter remains | fixed |
| M6 | bare ▶ in the dock header | removed; only ⋯ remains | fixed |

## Visual differences (board vs app), this round
| # | element | board | app | difference | severity |
|---|---|---|---|---|---|
| N1 | Solo-on button in a strip (Mix view, Vox) | MixerV2: an active S is lit amber and is the same size as M and R. The row stays aligned with the other strips | "S ✓" is a wide amber button. The Vox M/S/R/lock row moves left (M at x≈408 inside a card that starts at x≈400, while other strips have M about 15 px in), and the lock button reaches or crosses the card's right edge (x≈483–492 against an edge at ≈490). Seen in mirage, light and hc at 1440x900 and 1366x768 | a control row reflows when its state changes and pushes a button to or past the card edge. The rows no longer line up across strips | medium |
| N2 | Arrange at 1366x768: left column next to the dock | MainV3: one track-area scroll, then the dock | a second full-height vertical scrollbar (arrows at y≈228 and y≈690, thumb nearly full height) at x≈932, right next to the track-lane scrollbar at x≈917. Seen in mirage, light and hc at 1366x768. At 1440x900 only the plain resize divider is there | some container (the arrange column or the dock wrapper) overflows by a few pixels at the small window size, so two scrollbars sit side by side | medium |
| L1 | Transport scrub line | MainV3: no scrub, LUFS readouts on the right | a thin full-width line with a pink handle at x≈219 and no label | its purpose is not visible. A tooltip and aria-label could not be checked from the images | low |
| L2 | Docked strip details | MainV3: INPUT row and send knobs | a "…" row under M/S, and the SENDS row is blank on strips without sends | expected given the missing data; the blank rows look sparse | low |
| L3 | Docked OUT labels | full bus names | "→ Drum..." is truncated | a tooltip would help | low |
| L4 | Mix view width at 1440 | 14 channels fill the width | 9 channels fill about 60 % of the width and the rest is empty | expected for this project; not a layout defect | low |
| L5 | Light theme knob rings | — | pale rings on pale cards | unchanged from the previous round | low |
| L6 | Mix Tools row at 1366 | — | below the fold (short scroll) | the builder recorded it as low | low |
| A1 | Docked name at top / ascending meter ramp | — | — | Flexible deviations the manager accepted | accepted |

## MISSING (stated reason; not failures)
| element | reason | accepted? |
|---|---|---|
| LUFS SHORT / INTEGRATED / TP, Mix loudness | the engine sends no loudness data | yes |
| GR / WIDTH / PHASE rows | no data | yes |
| Snapshot A/B | no snapshot feature | yes |
| FX returns / VCAs tabs, VCA row | no VCA feature | yes |
| Master M/S | no master mute/solo in the model | yes |
| Docked INPUT / EQ / DYN labels | the narrow strip has no such rows | yes |
| Bounce / Export mix + estimate chip | queued as 3451yi2 | yes (separate task) |

## UX check (philosophy addendum)
| finding | where | severity |
|---|---|---|
| Solo-on reflow (N1): a look-alike control changes size with state, so the eye cannot scan the M/S row across strips | Mix | medium |
| Two vertical scrollbars side by side at 1366x768 (N2): unclear which one scrolls what | Arrange | medium |
| Scrub line has no label (L1) | both views | low |
| Duplicate controls: none. There is now one output meter, and Add group/Add return appear once per view | both | ok |
| Priority tiers: M/S/fader/dB are Primary and visible; Tools is Secondary and collapsed; fader height is in ⋯ (Advanced) | both | ok |
| Next step: "Start your song" line + Add audio | both | ok |
| Keyboard/focus | not visible in the shots | low (untested from images) |
| Ctrl K reachability of Narrow/wide, Add group/return | not verifiable from images | low (untested) |

## Verdict
FAIL: N1 and N2 are medium; there are no high items. One fix task (3451yg1c) and its re-review (3451yg1d) are queued. No product code was changed in this task.
