# UIREVIEW-R12b-G4-VCA-macros — mixer VCA / macro strips, Spill, VCA menu, Fold to faders

Agent: claude-opus
Result: done (verdict FAIL, fix task queued)
Reviewed commits: 4705dc97a (cp3a), 5cfe6e7d6 (cp3b), 5242253b3 (Mixer Button fix)

## Verdict: FAIL (2 high, 3 medium)

The VCA strip itself reads well in the docked mixer at 1440x900 (dashed control strip, name + "VCA", fader, dB, M/S, Spill + ⋯). But the **open VCA settings menu has no panel**: it draws transparent on top of the strips and labels in every theme and both sizes. At **1366x768** the VCA strip's M/S, Spill and ⋯ are **cut off** below the docked mixer, so you can't reach them without resizing.

## Evidence read (images opened and inspected by the reviewer)
- Board: planning/designs/concept/MixerV2.png
- App: planning/app/shots/mixer-vca-strip-mirage-1440x900.png, mixer-vca-strip-hc-1366x768.png, mixer-vca-menu-mirage-1440x900.png, mixer-vca-menu-mirage-1366x768.png, mixer-vca-menu-hc-1440x900.png, mixer-vca-menu-light-1366x768.png, mixer-vca-spill-mirage-1440x900.png
- Code (root-cause only, no change): src/renderer/src/components/music/mixerVca.tsx:65-88 (DetailsMenu `mx-menu mx-vca-menu`, body `.mx-vca-tools`); src/renderer/src/styles.css:883-884 and :931 give the panel surface (background, border, radius, width) only to `.mx-tools` / `.mm-details-menu-panel > .mx-tools`; src/renderer/src/components/music/mixer.css:18 styles `.mx-vca-tools` with layout only. So the VCA panel has no surface.

The builder's report said the menu was not captured. That is only partly true: the menu shots do show the open panel (mirage/hc), and they show it broken. In light 1366x768 the shot caught only the ⋯ tooltip, not the panel.

## Difference table
| # | Element | Board (MixerV2) | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | VCA settings panel (⋯ open) | n/a (no panel on board); house style = opaque popover like other strip ⋯ menus | Members / Controlled by / Passes on / Fold to faders / Remove VCA drawn **without background or border**, over Left/Right strips; "Members" collides with a fader cap, "Passes on" with "Read", Level/Mute/Solo checkboxes over M/S buttons; select spills outside the mixer to the window edge (menu-mirage-1440x900, menu-mirage-1366x768, menu-hc-1440x900) | Unreadable, overlapping; looks broken | **high** |
| 2 | VCA strip at 1366x768 (docked, Activity open) | n/a | VCA dB readout cut ("-13.9" then the clipped "dB"), M/S, Spill, ⋯ fall below the visible mixer area; track strips lose dB/Read/M/S too (strip-hc-1366x768) | Primary VCA controls unreachable at the small table size | **high** |
| 3 | Fold to faders (disabled) | n/a | Greyed text overlaps the Mute/Solo checkboxes; no visible disabled-reason next to it in the shot | Disabled reason only via title; the label sits on other controls | medium (fixed with #1 layout) |
| 4 | Evidence: light 1366x768 menu shot | — | Shows the ⋯ tooltip only, panel not open | Menu in light not proven; no shots of studio/hardware/gray/pink panel read | medium |
| 5 | Keyboard: Tab to VCA fader / M / S / Spill / ⋯, arrows on fader, Esc ends Spill, Esc closes panel | — | Not shown by any shot or check | Not verified | medium (untested) |
| 6 | VCA area placement | Board: VCAs as a bottom row ("VCAS  Drums ▬  Vocals ▬  Music ▬") + a "VCAs" filter tab | App: VCA as a dashed strip after the track strips, before Master | Flexible-tier deviation, recorded in manager decisions ("VCA strips also show in the docked mixer; dashed edge marks a control strip") | low (accepted) |
| 7 | Spill state | n/a | Spill button selected (accent outline) + strip outlined, header "Spill: VCA 1  Show all" right-aligned; Right strip hidden (spill-mirage-1440x900) | Clear; banner uses "⋯ Spill: VCA 1" with a stray ⋯ glyph before it (that's the mixer's ⋯ menu button sitting next to the banner) | low |
| 8 | VCA dB readout | Board strips: one line `-5.6` | App: "-13.9 / dB" wraps to two lines | Already queued in 3712ca cp3 | low (queued) |
| 9 | HC ⋯ button border | — | ⋯ has no visible border in HC until focused | Already queued in 3712ca cp3 | low (queued) |
| 10 | Add VCA / Add macro buttons | — | Shared Button, same row as Add group / Add return; tooltip strings OK | Matches | — |
| 11 | Toast covering mixer area | — | "Saved C:\Users\…\vca.montage.json" / "Rendering the mix…" toasts sit over the lower panel during the shot | Harness artefact (export step), not the VCA feature | low |

## UX table
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | none (Add VCA once, in the Add row; also Ctrl K command music.addVca) | — |
| Look-alike buttons | Spill and Read have the same size/style in the same row; Spill toggles a view filter, Read is the automation mode. Acceptable because Spill shows a selected state | low |
| Priority tier | Fader/M/S/Spill primary on the strip, members/parent/attributes/fold/remove in ⋯ (advanced): correct | — |
| Labels | "VCA 1 / VCA", tooltip "VCA 1: members, parent, attributes, fold" is clear; "Controlled by: No VCA (top level)" clear | — |
| Registry / Ctrl K | Add VCA / Add macro are registry commands; Spill / Fold are strip-local (acceptable, per-strip context) | — |
| Small window | broken at 1366x768 (#2) | high |
| Keyboard/focus | not verified (#5) | medium |
| Honest UI | Fold to faders disabled with a reason; nothing fake seen | — |

## Themes / sizes covered
Read: mirage (1440, 1366), hc (1440, 1366), light (1366). Studio / hardware / gray / pink shots exist but weren't opened. The panel bug comes from CSS shared by every theme (no theme override exists for `.mx-vca-tools`), so it applies to all 7 themes. The fix task must re-shoot and read all 7.

## Fix task
planning/queue/3712c1a-FIX-R12b-G4-VCA-macros-review.md (runs before 3712ca). Review cap: this is the one fix round. A follow-up UIREVIEW runs only if the fix is real-defect level (it is: high), and its file is planning/queue/3712c1b-UIREVIEW-R12b-G4-VCA-macros-fix.md. Any further polish goes to queue-hold.

## Checks run
None. This was a review of the committed shots only, with no product code changed. I didn't write a new harness check (planning/app/checks/uireview-mixer-vca.mjs). The keyboard walk and the missing panel shots are part of the fix task's done-when, so the builder proves them with the existing planning/app/checks/mixer-vca.mjs.

## Deviations
- The keyboard walk (#5) was not run in this review. It's moved into the fix task's done-when instead of a separate harness file here, to keep this review small.

## Re-promotion note (2026-11-20, Agent: claude-opus)
The runner promoted this task again after it was finished. Nothing new to review:
- Review ce39415ca (FAIL, 2 high / 3 medium), fix b93fc0efb (FIX-R12b-G4-VCA-macros-review) and final review 5e9882b3d (UIREVIEW-R12b-G4-VCA-macros-fix, PASS; review cap reached, Spill-at-1366 medium parked in queue-hold/3712c1bc) are all on HEAD (`git merge-base --is-ancestor` exit 0 for b93fc0efb and 5e9882b3d).
- Fix confirmed in source: src/renderer/src/components/music/mixer.css:51-57 gives `.mm-details-menu-panel > .mx-vca-tools` the opaque bordered surface (220px, `--surface-mixer`), which addresses findings #1 and #3.
- `node --import ./test/ts-hooks.mjs --test test/vca.test.ts`: tests 11, pass 11, fail 0.
- No new fix task (review-loop cap) and no code change.
- Manager: delete these stale queue files. Their work is already done: planning/queue/3712c1a-FIX-R12b-G4-VCA-macros-review.md, planning/queue/3712c1b-UIREVIEW-R12b-G4-VCA-macros-fix.md, planning/queue/3712c1bb-UIREVIEW-R12b-G4-VCA-macros-fix.md, planning/queue-hold/3712c1bb-UIREVIEW-R12b-G4-VCA-macros-fix.md.

Result: done
