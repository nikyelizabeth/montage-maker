# UIREVIEW-R14-fit-to-length-ui

Agent: claude-opus (independent reviewer; I did not build this)
Result: done
Verdict: **FAIL** (0 high, 3 medium, 6 low). Fix task: `planning/queue/0200a6b1a-FIX-R14-fit-to-length-ui-review.md`.

## Scope and evidence
- Builder: R14-fit-to-length-ui (commits 2295d4b61, 14d9185d9, 4d4c19656); report `planning/reports/R14-fit-to-length-ui.md`.
- Target: no board. I judged against docs/spec/ux-guidelines.md, the neighbouring dialogs, the "help text stays out of the way" rule, and PATENT-CHECKLIST section E.
- I read all 24 builder shots myself in `planning/app/shots/`:
  - `fit-to-length-{menu-,video-,}<theme>-1366x768.png` for mirage, studio, hardware, light, gray, pink and hc.
  - The same three at mirage 150 %.
- Every theme and 150 % were already shot, so I did not re-run the harness. The harness does not shoot the busy, error, disabled-entry, kept-part or Play/Stop states (finding M3).
- I read the code only where the shots could not answer a question: `components/music/FitToLengthDialog.tsx` lines 228-353 and `store/fitToLength.ts` `fitEndingText`.

## Standing owner rules
| rule | result |
|---|---|
| Menu row File Edit View Media AI Tools Window Help | present in all 24 shots |
| Taskbar-safe / inside window | dialog is inside the window at 1366x768 and 150 %; the menu and tooltip are inside |
| No explanation paragraphs | ok. The rules are behind the "i" InfoTip and the help page. The menu tooltip is one sentence. |
| Honest UI (no control that does nothing) | ok in the shots; nudge buttons are disabled when impossible (code) |
| Tokens / typography | shared Dialog, Button, ChoiceCards, SegmentedControl and TextField are used; the type matches neighbouring dialogs |
| All-themes gate | all 7 themes are readable. The selected card, focus ring and pink join mark are visible in each, including light and hc. |
| PATENT E: name "Fit to length" | ok (Video entry "Fit music to video…" opens the dialog titled "Fit to length") |
| PATENT E: no clip edge-drag to set target | ok. The target is typed m:ss or "End of the video". |
| PATENT E: no segment/timbre/harmony sliders | ok, none |

## Difference table
| # | element | expected | app | difference | severity |
|---|---|---|---|---|---|
| M1 | Variation card length | The card says how long the result is and how it ends at the target | `fit-to-length-video-*`: target 0:32, cards "0:40 · Fades out" and "0:48 · Fades out". `fitEndingText` shows the edited song length, not the result. | A user reading "0:40" on a 0:32 video cannot tell that the song is faded at 0:32. The card number disagrees with the target the user asked for. | medium |
| M2 | "Keep this part" strip | A usable control: the user can see which bars are which and what the join removes, and can reach it by keyboard | 23 identical empty cells and one pink line (`fit-seam-mark` at `seam.out` only). No bar numbers or times, no waveform/phrase shading, no marking of the removed range. Pointer-only (`role="group"` with pointer handlers; no keyboard path to add a kept part). | The user cannot tell which bars to keep or what is cut, and keyboard users cannot use the control at all (ux-guidelines keyboard rule). | medium |
| M3 | Evidence for the listed states | Shots of the busy, error, disabled-entry-with-reason, kept-part (pin), nudge-disabled and Play→Stop states | Only "variations shown" and "menu" states are shot | These states, required by the review scope, have not been seen in the real app, so they cannot be signed off | medium |
| L1 | Target row alignment | Segmented control and field share a baseline | The SegmentedControl has no visible label while TextField has "Target length" above it, so the control sits about 9 px higher than the field (`fit-to-length-mirage`) | The row looks slightly misaligned | low |
| L2 | "Target 0:40" next to Play | not repeated | Repeats the value already in the target field (Music path) or "Video length 0:32" (Video path) | duplicate text | low |
| L3 | "◀ beat" / "beat ▶" | Reads as buttons | Ghost buttons look like plain text next to "Join 1: …" in every theme | Weak affordance; their tooltips explain them | low |
| L4 | Video path default variation | The first (selected) variation covers the video | Video 0:32: the selected card is "0:24 · 8.0 s silence", so the last 8 s of the video are silent, while "0:40 · Fades out" covers the whole video | The order comes from the planner (R14-music-remix-to-length rules), not the dialog. Record it, don't change the ranking in a UI fix (PATENT E: no scoring weights). M1's clearer wording makes the choice obvious. | low |
| L5 | Variation cards width | Cards use the row | 3 cards use about 437 of 584 px; the right quarter is empty | wasted space | low |
| L6 | Music Studio clip context menu | Normal clip actions | The menu holds only "Fit to length…". The builder's decision: the menu used to open only with Labs flags. | Acceptable now; note for the clip-menu owner | low |

## UX table
| check | result |
|---|---|
| Discoverability | ok. Music: clip right-click "Fit to length…" + Ctrl K. Video: Ctrl K + soundtrack menu "Fit music to video…". |
| Label clarity | **M1** (length on the cards). "1 cut" / "Unchanged" / "Ends exactly" are clear. |
| Priority tier | ok: Secondary (context menu + Ctrl K), no toolbar button |
| Keyboard / focus order | Initial focus is on the target field (Music) or Find (Video). Enter runs Find. Cards, Play, nudges, Cancel and Apply are buttons. **M2**: the kept-part strip is pointer-only. |
| Preview/cancel leaves the project unchanged | Store test only (builder: same object + deep-equal). Play was not exercised in the app. |
| One undo | Harness Ctrl+Z (1 clip → 2 → 1) plus a store test, per the builder's results |
| Every theme readable | yes (7 themes + 150 %) |

## Not done / follow-ups
- Fix task `0200a6b1a` covers M1-M3 and L1-L3 and L5. Under the review-loop cap, no second UIREVIEW follows.
- L4 is planner ranking; it is recorded here, with no task.
- L6 is a note for the clip context-menu owner.
