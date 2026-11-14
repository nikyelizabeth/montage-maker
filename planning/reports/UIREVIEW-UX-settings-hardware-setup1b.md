# UIREVIEW-UX-settings-hardware-setup1b

Agent: claude-opus
Result: done
Verdict: **FAIL (0 high, 2 medium, 4 low)**. Functional fix items verified; the remaining visual defects go to queue-hold polish (review-loop cap: one review + one fix round already used, so no new fix task is queued).

Journey status: Settings > Audio & MIDI > Cameras hardware wizard can be walked end to end (Audio -> MIDI -> Cameras -> Done) with consistent rail, section and Next/Back in the shots. Nothing regressed. Physical device behaviour was not tested here.

## Images read (all opened by this reviewer)
- Board: planning/designs/concept/SettingsV1.png
- planning/app/shots/ux-settings-hardware-setup/settings-audio-midi-wizard-1440.png, settings-audio-midi-wizard-1366.png
- settings-midi-1440.png, settings-midi-1366.png
- settings-cameras-1440.png, settings-cameras-1366.png
- Theme variants at 1440: settings-midi-1440-studio.png, -hardware.png, -pink.png, -gray.png, -light.png, -hc.png
- Theme variant at 1366: settings-midi-1366-light.png
- Side-by-side: planning/reports/UX-settings-hardware-setup-fidelity.png

Not opened (the same screen in themes I already checked at another size): settings-midi-1440-mirage.png, -system.png, and settings-midi-1366-{mirage,studio,hardware,gray,pink,hc,system}.png.
Untested states: Done step content, Finish, physical camera preview, statistics disclosure expanded, failed/empty enumeration, keyboard focus, 125/150/200% scale, the System theme following an OS theme change. No shot exists for these. I counted them as untested and did not fall back on the builder's harness claims.

## Checkpoint 2: functional items (evidence = images)
| Item | Evidence | Result |
|---|---|---|
| Active rail = section = Next | wizard-1440/1366: Audio active, "Next: MIDI", Close wizard. midi-1440/1366: MIDI active, Audio checked, "Back" + "Next: cameras". cameras-1440/1366: Cameras active, Audio+MIDI checked, nav "Cameras & capture" selected, "Next: done" | PASS |
| MIDI visibility | midi-1440 and midi-1366: MIDI INPUTS list + Connect/Disconnect/Refresh at the top of the content viewport without clipping | PASS |
| Advanced statistics closed | wizard-1440/1366: single "Advanced: latency & dropouts" bar collapsed; no statistics rows visible | PASS (expanded state not shown) |
| Real enumeration status | wizard shots: "Open: 48000 Hz, 480 frames", real device names (Odyssey G95SC, Komplete Kontrol), honest buffer warning; cameras: "3 cameras found" from real list (Lovense OBS Virtual Camera) | PASS (empty/failed states not shown) |
| Labelled camera preview | cameras-1440/1366: "Press Preview to start the camera" above the empty preview area | PASS |
| DMX hidden, Done numbered 4 | all rail shots | PASS (manager decision) |

## Visual differences vs SettingsV1.png
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Rail step badges | 28px numbered circles in one fixed left column; completed = green check circle | Tiny (~10px) pink dot badges; badge x position and title x position vary per step (Audio title at 1052, MIDI 1082, Cameras 1052, Done 1084 at 1440); numbers for inactive steps float unaligned | Step column visibly ragged; badges barely readable | **medium** |
| Rail badges, Light theme | n/a (dark board) | settings-midi-1440-light / 1366-light: completed check and active "2" are dark marks on a dark-pink dot; very low contrast | Completed state nearly invisible in Light | **medium** |
| Rail step cards | Each step a rounded card; active has accent outline | Plain rows; active = filled tinted row, no outline; inactive have no card | Styling | low |
| Dialog size | Fixed full-page settings | Dialog height changes per section (1440: Audio 38-862 px, Cameras 152-748 px); the rail and Back/Next jump between steps | Layout shift while stepping through the wizard | low |
| Chrome | Full-page with Reset section, Saved chip, global search | Shared Settings modal; no Reset (deferred, see below) | Accepted (existing shared dialog) | low |
| MIDI rows | Device cards with Mapped / Learn mapping | Port checkboxes + Connect/Disconnect buttons | Accepted (manager: learn polish -> queue-hold) | low |

## UX concerns (separate from board)
| Concern | Evidence | Severity |
|---|---|---|
| Wizard step progress hard to read (badges tiny, misaligned): the step you're on is clear only from the row tint | all rail shots | medium (same root cause as visual row 1) |
| "Run setup wizard" stays a secondary button even while the wizard is open; the rail says "Close wizard" on step 1, so there are two wizard-related controls | wizard-1440 | low |
| Theme evidence: studio, hardware, gray and pink shots differ only slightly from Mirage in this dialog. They are legible and nothing is clipped, but the shots alone can't prove theme-specific tokens are applied | 1440 theme shots | low (evidence gap, not a product defect) |
| Below MIDI, "Not built yet" + platform table keeps the Audio & MIDI page long at 1366 | midi-1366 | low (accepted by builder: honest planned-feature info, no controls removed) |

No clipping, overlap or hidden Back/Next controls at 1440x900 or 1366x768 in any shot I opened. The menu row (File Edit View Media AI Tools Window Help) is present.

## Missing items with accepted reasons
- Reset section: deferred. There is no shared reset contract across the separate settings APIs, so a generic reset could hit unrelated settings. I accept this; it is safer than an inert button.
- MIDI Mapped/Learn mapping cards: no MIDI learn backend yet; manager decision puts it in queue-hold.
- DMX step: hidden until the Lighting studio exists (manager decision).
- Accent theme-driven (pink instead of the board's violet): manager decision.

## Follow-up
Review-loop cap reached (one review + one fix round), so I did not queue a fix task. The two medium items and the low polish rows are in planning/queue-hold/UX-settings-hardware-setup1c-POLISH-settings-hardware-rail.md (visual polish v5 backlog). SIGNOFF.md is untouched; the manager owns sign-off.

## Checks
Review only: no product, test or baseline changes, and no commands run beyond git. Evidence is the images listed above.
