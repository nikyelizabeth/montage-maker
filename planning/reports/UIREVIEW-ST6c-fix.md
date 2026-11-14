# UIREVIEW-ST6c-fix — Settings > Audio & MIDI > Timecode sync (after FIX-ST6c-review)

Agent: claude-opus
Result: done
Release: 1.6.11

## Verdict: PASS (0 high, 0 medium, 5 low)

Both previous medium rows are fixed:
- **Grouping of reader and leader controls (was medium): fixed.** Each now has its own bordered card with an eyebrow title. FOLLOW holds the reader and chase controls. SEND LTC holds the leader controls, with its on/off switch at the right of the header. This matches the board's latency-test card pattern: bordered card, eyebrow title on the left, action on the right.
- **Uneven grid, narrow number fields, empty cells, (i) icon away from its field (was medium): fixed.** The FOLLOW card has four aligned columns and both rows are full while following. SEND LTC has three equal columns. The number fields are as wide as the dropdowns. Each (i) sits right beside its own field (Source offset, Resolve) in every shot.

The remaining differences are low only. Per the review-loop cap, they go to `planning/queue-hold/3587cb1c-POLISH-ST6c-timecode-sync.md`. I did not queue a fix task.

## Evidence I read myself
- Board: `planning/designs/concept/SettingsV2.png`. The target region is the LATENCY TEST card at the bottom of the Audio & MIDI pane.
- Shots (`planning/app/shots/`):
  - `st6c-sync-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`
  - `st6c-sync-mirage-1440x900.png`
  - `st6c-sync-locked-mirage-1366x768.png`
  - `st6c-sync-follow-off-mirage-1366x768.png`
  - `st6c-sync-follow-mtc-mirage-1366x768.png`
  - `st6c-sync-focus-mirage-1366x768.png`
  - `st6c-sync-focus-hc-1366x768.png`
- The 1440x900 shots for the other themes exist. I only spot-checked mirage at 1440; its layout matches 1366 with more room.
- Builder report: `planning/reports/FIX-ST6c-review.md`. Previous review: `planning/reports/UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui.md`.
- I took no new shots; every shot the task needed was there.

## Board vs app
| element | board (SettingsV2 latency card) | app | difference | severity |
|---|---|---|---|---|
| Sub-feature grouping | Bordered card, eyebrow "LATENCY TEST" | FOLLOW and SEND LTC shared Cards, accent eyebrow | none (accent is the theme's pink, which is correct per theme) | resolved |
| Action on the right of the card | "Run again" in the card header row | SEND LTC switch at the right of the header. Test loopback sits right in a footer row *below* the cards | Status + action sit outside the cards. On the board they are inside the card header. Readable, and it reads as belonging to the whole section | low |
| Status text | Inline result text next to the eyebrow ("Round trip 11.2 ms …") | Badge chip ("Waiting for timecode" / "Locked") + detail text in the footer | The chip text is visibly smaller than the detail text beside it (chip uses the xs font). It looks cramped next to 14 px body text | low |
| Grid alignment | Fields full width, rows filled | 4 columns (FOLLOW), 3 columns (SEND LTC), number fields = select width | none | resolved |
| (i) placement | n/a | 4 px right of its field | none | resolved |
| Warning notice in SEND LTC | n/a (board has no inline notice) | The amber Notice starts about 12 px to the right of the field column and stops about 12 px short of the right edge | The notice's left/right edges do not line up with the field grid above it | low |
| Leader switch label | Board switches sit beside a visible row label | Switch has only a hidden label; the visible cue is the card eyebrow "SEND LTC" | Acceptable: the eyebrow names it and the accessible name is "Send LTC (leader)". Note only | low (note) |
| Section heading | Sentence-case sub-heading | Uppercase "TIMECODE SYNC" like the other Audio pane headings | Kept by manager decision | accepted |
| Menu row | — | File Edit View Media AI Tools Window Help shown in every shot | none | pass |
| Help text behind (i) | — | No explanation paragraphs; (i) next to heading, Source offset, Resolve | none | pass |

## States
| state | shot | finding |
|---|---|---|
| Following LTC, leader on | mirage/all themes | Both cards full. Main-mix warning shown for Channel 2 |
| Locked (live loopback) | locked-mirage-1366 | Green "Locked" chip + `01:00:02:20 · drift 108.5 ppm · Leader sending 01:00:02:21`. Button becomes "Stop loopback test". Clear |
| Follow = MTC | follow-mtc-mirage-1366 | Second column becomes "MTC input / Choose a MIDI input". Leader card disabled (switch off). Chip "Waiting for timecode" with no detail text. Fine |
| Follow = Off | follow-off-mirage-1366 | FOLLOW row: Follow, Frame rate, Start offset + one empty 4th cell. **Acceptable**: Frame rate and Start offset also drive the leader, the empty cell is at the row end (no hole in the middle), and the card still reads as one row. But: the footer then shows **only a disabled Test loopback** with no chip and no reason. A user can't tell why it is disabled (it needs Follow LTC + Send LTC). | low |
| Keyboard focus | focus-mirage / focus-hc | 2 px accent ring around the focused number field, visible in both | pass |

## All themes (1366x768)
| theme | readable text | borders/cards | switch, chip, warning | verdict |
|---|---|---|---|---|
| mirage | yes | yes | yes | pass |
| studio | yes | yes | yes | pass (looks nearly the same as mirage in this dialog; shell-level, not this screen) |
| hardware | yes | yes | yes | pass (same remark) |
| light | yes | yes; cards clearly outlined | warning amber on cream readable | pass |
| gray | yes | yes | yes | pass |
| pink | yes | yes | yes | pass |
| hc | yes | white borders on cards and fields | yes; focus ring visible | pass |

## Usability (ADDENDUM-UX-DESIGN-PHILOSOPHY)
| check | result | note |
|---|---|---|
| Duplicate controls | pass | One Send LTC control (switch), one Test loopback |
| Look-alike buttons | pass | Test loopback is the only button in the section |
| Priority tier | pass | Follow/Send LTC primary; offsets/freewheel/jump secondary in the same card; (i) for explanations |
| Unclear labels/icons/tooltips | low | "Resolve" is a terse label, but it has an (i). The Test loopback disabled state has no reason (see States) |
| Ctrl K access | pass (unchanged) | Settings sections are reachable through Command Search as before; no new command added |
| Next step obvious | pass | The status chip says what is happening; Test loopback is on the right |
| Clutter | pass | Two cards and one footer row; NOT BUILT YET list below is short |
| 1366x768 usability | pass | Both cards + footer fit in one view, nothing clipped |
| Keyboard / focus | pass | Visible ring in mirage and hc |
| All themes readable | pass | see table |
| Reader vs leader understandable | **pass** (was medium fail) | Separate FOLLOW (reader) and SEND LTC (leader) cards |

## Items the task asked me to check
- **Help step 4** (`docs/help/music/timecode-sync.md:15`) still says "tick **Send LTC (leader)**". The control is now a switch in the SEND LTC card header. This is **not fixed**, so it is carried into the polish note ("turn on **Send LTC**").
- **Follow = Off empty cell:** acceptable (see States). The real gap in that state is the disabled Test loopback with no reason; that is in the polish note.

## Missing items
None. The uppercase section heading is kept by an earlier manager decision.

## Follow-ups
- `planning/queue-hold/3587cb1c-POLISH-ST6c-timecode-sync.md` (visual polish v5, low items + help wording).
- No fix task and no new review (review-loop cap).
- The manager writes the SIGNOFF line.
