# UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip-review2 (1.6.9, queue 3451yg1d)

Agent: claude-opus
Result: done (review complete). **Verdict: PASS** (0 high, 0 medium, 7 low). N1 and N2 from the previous review are fixed in every theme and at both sizes. Every earlier H/M item still holds (no regression). No fix task is queued. The manager writes the SIGNOFF line.

Entry note: `git status` was not clean on entry (planning/CODEX-TASK.md, planning/CURRENT-RULES.md, planning/app/checks/*, many planning/app/shots/*.png, all changed by other sessions or the runner). None of them are committed here. No product code, test or baseline was changed. No new shots were taken because the builder's set covers every view this review needs.

## Images read (by this reviewer)
- Boards: planning/designs/concept/MainV3.png, planning/designs/concept/MixerV2.png
- App (re-shot after 3451yg1c): planning/reports/fidelity/music-mix-mirage-1440x900.png, music-mix-mirage-1366x768.png, music-mix-light-1440x900.png, music-mix-hc-1366x768.png, music-arrange-mirage-1440x900.png, music-arrange-mirage-1366x768.png, music-arrange-light-1366x768.png, music-arrange-hc-1366x768.png. These are the shots where N1 (Mix view) and N2 (Arrange at 1366) appear, in all three themes.

## Standing owner rules
| rule | app | ok? |
|---|---|---|
| Menu row File Edit View Media AI Tools Window Help | present in every shot | ok |
| "Music Video" naming | the tab says "Music Video" | ok |
| AI button in brand gradient | "AI" at the top right | ok |
| Export estimate chip before Export | no Export button or chip in the Music bar | not ok, but already queued as 3451yi2 (not duplicated) |
| Honest UI | LUFS, GR, VCAs and snapshots are left out, not faked | ok |
| No long hint lines | the "Start your song" line above the status bar is a long sentence (see L7) | low |
| Tokens / typography | shared Notice, strip cards and Button; same fonts in all themes | ok |

## Previous findings: verification
| # | previous finding | now (from the shots) | status |
|---|---|---|---|
| N1 | Solo-on "S ✓" widened the button and reflowed the M/S/R/lock row | Vox S is lit amber with an inset ring and has the same width as the other S buttons. M/S/R/lock sit at the same x-offsets as in Kick, Snare, Bass and Pads, and the lock stays inside the card. Checked in mirage 1440 + 1366, light 1440 and hc 1366 | fixed |
| N2 | second vertical scrollbar beside the lane scrollbar at 1366x768 Arrange | only the lane scrollbar (x≈932) is left. The divider to the dock is plain, and the MIDI Editor tabs, New MIDI clip, Add group / Add return and Tools are visible. Checked in mirage, light and hc | fixed |
| L1 | scrub line without a label | builder added a tooltip ("Playhead position: …") and the aria-label already existed. I cannot see a tooltip in a still image; I accept the commit and the report | fixed (by report) |
| L3 | truncated docked OUT | still "→ Drum…" on screen, with a full-name title (builder report) | ok |
| H1 | raw insert-effects sentence | still the shared, dismissable warning Notice | no regression |
| H2 | sliced docked strip | whole strips only, with a horizontal scrollbar, then Master | no regression |
| H3 | empty bar under the meter | meter and scrub line share one row | no regression |
| M1 | short docked faders | they fill the dock at 1440 (y≈410–635); about 90 px at 1366 because the dock is shorter | no regression |
| M2 | empty idle meters | the dim unlit gradient shows in all themes | no regression |
| M3 | Mix Master meter / dB row | Master dB sits on the strips' dB row (y 656 at 1440, 547 at 1366) | no regression |
| M4 | Mix M/S below the fold at 1366 | dB, M/S/R/lock and routing are visible at 1366x768 | no regression |
| M5 | Add group / return clipped | visible and not clipped at both sizes | no regression |
| M7 | docked row labels | EFFECTS / SENDS / PAN / OUT | no regression |
| U1 | two output meters | one transport meter only | no regression |
| M6 | bare ▶ in the dock header | only ⋯ | no regression |

## Visual differences (board vs app), this round
| # | element | board | app | difference | severity |
|---|---|---|---|---|---|
| L2 | docked strip details | MainV3: INPUT row and send knobs | "…" row under M/S; SENDS row blank when a strip has no sends | expected with the missing data; looks sparse | low (unchanged) |
| L4 | Mix width at 1440 | 14 channels fill the width | 9 channels fill about 60 % of the width | fixture project; not a layout defect | low (unchanged) |
| L5 | light-theme knob rings | — | pale rings on pale cards | unchanged | low (unchanged) |
| L6 | Mix at 1366 | — | the page scrolls a little: Tools is below the fold. All Primary controls are visible | recorded earlier as low | low (unchanged) |
| L8 | lit S colour, Arrange track header vs mixer strip | MainV3: header S not lit | at 1440 Arrange, the soloed Vox header S is pink (accent). In the Mix strip the same state is amber (warn) | the same state uses two colours on one screen family. The board's MixerV2 uses amber | low (new) |
| L9 | Arrange lower panel at 1366 | MainV3: MIDI editor with piano keys and notes | tabs and a PIANO ROLL row with an empty body (no clip selected) | empty state for the fixture; it now takes its content minimum height by design (the N2 fix) | low (new, expected) |
| A1 | docked name at top / ascending meter ramp | — | — | Flexible deviations the manager accepted earlier | accepted |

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
| Solo state no longer changes button size; the M/S row can be scanned across strips | Mix + dock | ok |
| One vertical scrollbar for the lanes at 1366; no doubt about what scrolls | Arrange | ok |
| L8: lit S is pink in the track header and amber in the mixer strip | Arrange vs Mix | low |
| L7: "Start your song — This project has 6 empty audio tracks …" is a long hint line in the working UI. The owner rule (2026-11-08 02:29) allows only a short first-use hint. It is outside this task's region (empty-project hint, not the mixer or meter strip) | both views | low; for the manager to queue separately if wanted |
| Duplicate controls: none. One output meter; Add group / Add return once per view | both | ok |
| Priority tiers: M/S/fader/dB Primary and visible; Tools Secondary and collapsed; fader height under ⋯ (Advanced) | both | ok |
| Small window 1366x768: every Primary control is visible in both views | both | ok |
| Keyboard/focus, Ctrl K reachability of Narrow/wide and Add group/return | cannot be seen in the images | low (untested from images) |

## Verdict
PASS: there are no high or medium differences. N1 and N2 are fixed, and nothing from the earlier rounds has regressed. The remaining items are low or MISSING with an accepted reason. No fix task and no new review are queued. The export estimate chip remains with 3451yi2, and L7/L8 are noted for the manager. No product code was changed in this task.
