# UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui

Agent: claude-opus
Date: 2026-11-13
Screen: Settings > Audio & MIDI > Timecode sync (follow LTC/MTC, LTC leader, chase settings, status, Test loopback)
Board: planning/designs/concept/SettingsV2.png (Audio & MIDI pane pattern; the board has no Sync section)
Side-by-side: planning/reports/fidelity/UIREVIEW-ST6c-sync-mirage-1440x900.png

## Verdict: FAIL (2 medium, 0 high)
The function is wired and honest (varispeed labelled "video player only", MTC leader hidden until it really sends, Ctrl K commands registered, one Sync section). It fails on layout: the reader settings and the leader settings sit together in one ragged grid with no grouping. A user can't tell which settings belong to "Follow" and which belong to "Send". Fix task: planning/queue/3587cb1a-FIX-ST6c-review.md. Review 3587cb1b-UIREVIEW-ST6c-fix follows it.

## Evidence read (by this reviewer)
- Board: SettingsV2.png.
- App: st6c-sync-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png and the same 7 themes at 1440x900. All 14 were read.
- Code spot checks (read only): components/music/TimecodeSyncSetup.tsx (labels, Resolve options, InfoTips, Checkbox); shared/commands.ts:176-177 + App.tsx:2167-2168 + store/menuItems.ts:92 (Ctrl K); ui/Toggle.tsx (Switch exists); PrefsBooleanRow.tsx (settings booleans use Switch); AudioDeviceSetup.tsx:577 (the Audio pane already has a Checkbox).
- No new shots taken. The existing set covers every theme at both sizes. Missing states are listed under MISSING.

## Board vs app
| element | board | app | difference | severity |
|---|---|---|---|---|
| Sub-feature grouping | Latency test is its own bordered card inside the pane ("LATENCY TEST" eyebrow, actions on the right) | Follow (reader) controls, chase tuning and LTC leader (send) controls share one 3-column grid. "Send LTC (leader)", output channel, level, user bits, main-mix warning, status and Test loopback run straight on from the chase fields with no divider or sub-heading | Reader vs leader are not visually separated. The status line and Test loopback belong to both, but sit under the leader fields | **medium** |
| Grid alignment | Rows filled edge to edge; inputs full width of their column; aligned label/field pairs | Start offset and User bits each occupy 1 of 3 columns and leave 2 empty cells. Source offset / Freewheel / Jump threshold number fields are ~64 px wide in ~270 px columns. The Source offset (i) floats at the right edge of its column, ~200 px from its field (x 431 vs 628 at 1366). The Send LTC checkbox sits on the label line of the output-channel row, not on its control line | Ragged, gappy grid; the info icon is detached from the field it explains | **medium** |
| Section heading | Sentence-case bold sub-heading ("MIDI controllers") | Uppercase eyebrow "TIMECODE SYNC" + (i) | Matches the app's existing Audio pane headings (NOT BUILT YET, PLATFORM SUPPORT). Accept | low |
| Heading spacing | ~16 px under sub-heading | "Follow" label ~4 px under the heading | Cramped | low |
| Boolean control | Switch toggles for on/off settings | Native-style Checkbox "Send LTC (leader)" | The Audio pane already uses a Checkbox (low-latency buffer), and settings booleans elsewhere use Switch (PrefsBooleanRow). Inconsistent, but it uses a shared library control | low |
| Status | "Saved" chip with dot; status values in cards | Plain text line "Waiting for timecode · Leader ready (sends while playing)" | No state colour/dot. Acceptable as text, but a status chip would scan better | low |
| Help text | No explanation lines | No paragraphs: details are behind (i) InfoTips | Match (owner help-text rule met) | none |
| Warning | n/a | Amber Notice for "Channel 2 is part of the main mix" | Uses the shared Notice. Readable in all themes | none |
| Menu row | (board is a full page) | Menu row File…Help visible above the dialog in every shot | Meets the owner rule | none |
| Tokens/themes | — | All 7 themes at both sizes: text readable, field borders visible, warning visible, checkbox visible. HC has white borders on every field. Light is fine | Pass | none |

## MISSING
| item | reason |
|---|---|
| Keyboard/focus shot (focus ring on a field in this section) | Not shot by ST6c. The fix task adds one (Tab through the section, mirage + hc) |
| Follow = Off state and Follow = MTC state shots | Only the LTC + leader-on state was shot. The fix task adds Off (reader fields hidden or disabled?) and MTC (MIDI input select) |
| Locked/live status (chase locked, timecode shown) shot | The harness verified it (21/21) but took no shot. The fix task shoots it during the loopback |
| MIDI clock follow (ST6a) | Held in queue-hold. The code comment says it joins this section; no second Sync section exists. Correct |
| MTC leader | Intentionally hidden until native send exists (3587cc). Correct: honest UI |

## Usability
| check | result | note |
|---|---|---|
| Duplicate controls | pass | One section. Ctrl K commands call the same store/actions |
| Look-alike buttons | pass | Only "Test loopback" (secondary) + "Run setup wizard"; they look different and are far apart |
| Priority tier (Rare: settings + Ctrl K) | pass | Only in Settings > Audio & MIDI + Ctrl K "Timecode sync settings" / "Toggle timecode leader" (commands.ts:176-177, App.tsx:2167-2168, menuItems.ts:92). No toolbar clutter |
| Unclear labels | pass, one low | "Varispeed (video player only)" option + Resolve InfoTip states the audio engine has no varispeed. "Start offset (timeline 0)" is clear enough. NOT BUILT YET still lists "Clock-source selection: planned" directly under the new sync section, which a reader may confuse with timecode sync (low: say "Audio clock source (word clock)") |
| Honest UI | pass | MTC leader hidden; LTC output/level/user bits are disabled when Send is off (code: disabled={!s.leader}) |
| One Sync section | pass | |
| 1366x768 | pass with medium layout | Whole section fits in one scroll view in the dialog; no clipping; dialog sits inside the work area above the status bar |
| Keyboard/focus | untested | Native selects/inputs are focusable, but there is no shot (see MISSING) |
| All themes readable | pass | 7 themes x 2 sizes read |
| Reader vs leader understandable | **fail (medium)** | See grouping row |

## Recommended fix (in 3587cb1a)
1. Split the section into two shared `Card` groups (ui/Display.tsx Card, same as the board's latency card): "Follow" (Follow, input, frame rate, start offset, source offset, freewheel, jump threshold, resolve) and "Send LTC" (Switch or Checkbox in the card header, output channel, level, user bits, main-mix Notice). Put the status line + Test loopback in the section footer row (status left, button right, like the board's "Run again").
2. Fill the grid: number fields take their full column width (or a 4-column row: Source offset / Freewheel / Jump threshold / Start offset). Put the (i) InfoTip right next to its label, not at the column edge. No empty two-cell rows.
3. Leave 12-16 px under the section heading.
4. Low (optional in the same fix): rename the NOT BUILT YET item to "Audio clock source (word clock): planned"; status line as a small chip with a state dot (idle/locked/freewheel).

Agent: claude-opus
Result: done (review complete; FAIL -> fix task queued)
