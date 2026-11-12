# UIREVIEW-FIX-DAW-E3b-instruments-midi: second review of the instrument picker in "Plugins on <track>" (3530c1b)

Agent: claude-opus
Result: done
Verdict: **PASS** (0 high, 0 medium, 5 low). All four medium findings (M1-M4) and all four low findings (L1-L4) from the first review are fixed in the state the app can reach today. One known state is still **untested**: the crash notice + Re-enable state of an instrument slot, because the plugin host does not start in-app (`launch-failed`, queue/3530ca, outside the fix's scope). That is recorded as untested, not as FAIL (task "Known untested").
Review-loop cap: this is the second review of this screen. No fix task is queued. The low items are listed under "For queue-hold (visual polish v5)".

## Journey status
Music Studio "instrument track -> choose a hosted plugin instrument -> hear it" is still NOT complete in the app: the host does not start in-app (3530ca). No journey stage regressed. The dialog now tells the truth about that state: "(not running)", the track is silent, no "Playing", no raw code.

## What I reviewed (images read myself)
- planning/app/shots/daw-e3b-fix-dialog-mirage-1366x768.png
- planning/app/shots/daw-e3b-fix-dialog-studio-1366x768.png
- planning/app/shots/daw-e3b-fix-dialog-hardware-1366x768.png
- planning/app/shots/daw-e3b-fix-dialog-light-1366x768.png
- planning/app/shots/daw-e3b-fix-dialog-gray-1366x768.png
- planning/app/shots/daw-e3b-fix-dialog-pink-1366x768.png
- planning/app/shots/daw-e3b-fix-dialog-hc-1366x768.png
- Comparison: planning/app/shots/daw-e3a2-slot-ready-1366x768.png (same dialog, effect slot, ready state).
- Previous review planning/reports/UIREVIEW-DAW-E3b-instruments-midi.md and fix report planning/reports/FIX-UIREVIEW-DAW-E3b-instruments-midi.md.
- How the harness sets themes: planning/app/checks/daw-e3b-instrument.mjs:99-103 (data-skin / data-theme / data-contrast on the root). Studio and Hardware look almost the same as Mirage in their shots. That is expected: styles.css:92-106 shows those skins only remap surface tokens by a few shades (for example Studio --panel #16181d). The harness really did apply the themes; it is not a capture error.
- No new shots taken: all 7 required shots exist and are from the fix commit.

## Difference table
| # | Element | Expected | App (fix shots) | Difference | Severity / status |
|---|---|---|---|---|---|
| M1 | Instrument select value | Shows the real runtime state; never "Playing" while silent | "MirageStubInstrument (not running)" under the refusal note, in all 7 themes | none | **fixed** |
| M2 | Refusal note | Plain words, no internal code | "MirageStubInstrument could not start. The plugin host could not start. The track is silent." | Reads a little repetitive ("could not start" twice) but is honest and has no code. See P1 | **fixed** (wording polish = low P1) |
| M3 | Look-alike selects | The instrument and effect choices are clearly told apart | Separate "Instrument" and "Effects" sections, each with its own heading. The selects are labelled "Instrument" and "Add effect" (no "..."). Effects shows "No effects on this track yet." | none | **fixed** |
| M4 | All-themes evidence + crash state | 7 themes + crash/Re-enable | 7 themes present and readable: Mirage, Studio, Hardware, Light, Gray, Pink, High contrast. The crash/Re-enable state for an instrument slot has no shot (host does not start, 3530ca) | crash state not shown | **fixed** for themes; crash/Re-enable **untested** (known, not FAIL) |
| L1 | Level slider while not processing | Visibly not processing | Slider is dimmed: maroon track vs. bright pink in the E3a2 effect shot. Light: pale pink, label grey. Value 100 % kept | none | **fixed** |
| L2 | Level vs Dry/wet | Explained | Help paragraph added (fix report; docs/help/music/plugins.md). The UI keeps "Level", which is correct for an instrument | none | **fixed** |
| L3 | "Instrument" tag | Readable tag | Shared Badge with an accent outline. Readable in all 7 themes (in Light it is magenta on white) | none | **fixed** |
| L4 | Ctrl K description | Mentions instruments | music.insertPlugin description now mentions choosing a plugin instrument and its level (fix report; label unchanged) | none | **fixed** |
| P1 (new) | Refusal sentence | One clear sentence | "X could not start. The plugin host could not start. The track is silent." The same idea is stated twice | Redundant wording | low |
| P2 (new) | Initial focus | Focus visible and not confusing | Focus starts on the "Instrument" section toggle. Its pink ring is a full-width rounded box around the heading, which can read as a "selected" row rather than keyboard focus. Focus is visible in every theme | Could be mistaken for selection. The E3a2 dialog focused Close | low |
| P3 (new) | Word "Instrument" | No needless repetition | "Instrument" appears 3 times in about 150 px: section heading, Badge, select label | Visual noise only. The select label could be "Choose instrument", or the Badge could be dropped inside the Instrument section | low |
| P4 (new) | Divider after Effects | One rule above the footer | A Section rule at about y 547 sits directly above the footer rule at about y 560, so there are two lines close together | Double divider | low |
| P5 (new) | Light theme, disabled "Add effect" | Readable disabled text | "No scanned effects (open Plugins to scan)" is light grey on near-white. It is readable but faint. This comes from the shared disabled style, not from this fix | Low contrast of the disabled select text | low (shared style) |

Matches E3a2 / no finding: the dialog title "Plugins on Lead", × close, and the shared Dialog, Button, Slider, Select and Section components. The dialog fits inside 1366x768 (about x 404-962, y 160-608). The piano roll and mixer stay visible. The bypass dot is neutral grey on a refused slot. Close is the footer action. Audio-track/master layout is not shown in these shots; according to the fix report it is unchanged apart from the "Add effect" label.

## UX table (owner philosophy 2026-11-08)
| Check | Result |
|---|---|
| Duplicate controls | None. |
| Look-alike controls, different behaviour | Fixed (M3): separate sections and labels. |
| Priority tier | Secondary (plugins dialog from the strip). Correct. |
| Unclear labels / tooltips | Clear; minor redundancy P1, P3. |
| Ctrl K access | Via music.insertPlugin; description covers instruments (L4). No new command, as the manager decided. |
| 1366x768 usability | Fits with margin. OK. |
| Keyboard / focus | Initial focus on the Instrument section toggle. The ring is visible in all 7 themes (HC: pink ring on black). P2 is cosmetic. |
| Honest UI | OK: "(not running)", "The track is silent.", Level dimmed, no "Playing", no raw code. |
| All 7 themes readable | Yes: text, Badge, borders, select and focus ring are visible in every shot. P5 is a faint disabled-text note in Light. |
| Help text out of the way | One state sentence plus "No effects on this track yet." No paragraphs. OK. |

## For queue-hold (visual polish v5)
No high or medium items remain. Optional low polish, with the exact change wanted:
1. P1: change `slotStateText` (src/shared/plugins/slotPlan.ts) for a refusal to "<name> could not start: <reason sentence without 'could not start'> The track is silent." For launch-failed that gives "MirageStubInstrument could not start: the plugin host did not launch. The track is silent."
2. P2: make the Dialog's initial focus land on the Close button (or the Instrument select) instead of the Section toggle. Alternatively, give the Section toggle a focus-visible-only ring that hugs the heading text.
3. P3: rename the select label inside the Instrument section to "Choose instrument", or hide the "Instrument" Badge when the slot is already inside the Instrument section.
4. P4: remove the bottom rule of the last Section in PluginSlotsDialog (or the Section's trailing border when it is the last child before the dialog footer).
5. P5 (shared): raise the disabled Select text contrast in the Light theme (shared token for the disabled foreground), checked across all themes.
6. Untested: shoot the crash notice + Re-enable state of an instrument slot once 3530ca lands (the harness already has the step).

## Deviations
None. I did not touch product code, tests, baselines, SIGNOFF.md or planning/queue.

## Follow-ups
None queued (review-loop cap). The manager moves the queue-hold items above if wanted.
