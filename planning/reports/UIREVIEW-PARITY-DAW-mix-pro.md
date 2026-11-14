# UIREVIEW-PARITY-DAW-mix-pro

Agent: claude-opus
Result: done
Verdict: **FAIL** (3 medium, 3 low; no high)

Reviewed: lane B's PARITY-DAW-mix-pro (3613g, Cursor): solo-safe on returns, AutomationModeMenu, Memory locations panel. I did not build it.

## Evidence I produced
- Re-ran `planning/hw.ps1 check planning/app/checks/parity-daw-mix-pro.mjs` (desktop mode): `"ok": true, "pass": 5, "fail": 0` (panel opens, Add present, Add creates row, Recall, Write selectable on strip).
- Fresh shots (overwrote the stale ones): `planning/app/shots/parity-mix-pro-memory-1366.png`, `planning/app/shots/parity-mix-pro-write-1366.png`. I Read both, plus the help images `docs/help/music/images/memory-locations.png` and `automation-write-mode.png`.
- Unit tests: `node --import ./test/ts-hooks.mjs --test test/automationControl.test.ts test/automationModes.test.ts test/memoryLocations.test.ts test/musicMixer.test.ts test/monitorSection.test.ts` → `tests 30, pass 30, fail 0`. Includes "write records the live value only while the transport runs", "touch returns to read on release", "latch holds the last value after release until the transport stops", "cp2: touch, latch and write fader gestures are one undo step each", "add / rename / remove memory location commands (one undo label each)", "solo-safe returns stay audible when another strip is soloed; opt-out mutes them".

## Claim check against the code
| Claim | Verified | Where |
|---|---|---|
| Automation Touch/Latch/Write capture unit test exists and passes | yes | test/automationModes.test.ts, test/automationControl.test.ts (13 pass) |
| AutomationModeMenu extracted, shared by strip + track header | yes | src/renderer/src/components/music/AutomationModeMenu.tsx uses shared `Menu` (ui/Controls.tsx) |
| Solo-safe on returns, Ctrl+click S, persisted, graph solo | yes | Mixer.tsx `SoloButton` (l.470-497), model.ts `soloSafe` validate/setTrack, mixer.ts `isTrackSoloSafe`, audioPlayback.ts l.175 |
| Memory locations add/rename/recall/filter + command | yes | MemoryLocationsPanel.tsx; commands.ts `music.memoryLocations` (Mod+Shift+M, registry + commandOrganisation 'secondary', Mixer › Tools) |
| One undo step per action | yes | tests above; solo-safe toggle is one `setTrack` command |
| Help pages: no third-party product names | yes | grep of docs/help/music for Pro Tools/Logic/Ableton/Cubase/Reaper/Studio One/Bitwig: only the word "logic" in unrelated pages (controllers.md, processing-threads.md) |

## Owner-rule checks
| Rule | Result |
|---|---|
| Menu row File Edit View Media AI Tools Window Help | present in both shots |
| "Music Video" naming | tab reads "Music Video" |
| AI button + estimate chip | "Est. —" chip before Export mix, AI button present |
| Shared components only | yes: Dialog, SegmentedControl, ListRow, Button, TextField, Menu |
| Menus fully visible (3600fx1) | automation menu uses shared `usePopoverPlace` (position fixed, clamped to the visible area). No open-menu shot exists, so verified by code only (low, L1) |
| Approved Mixer mockup intent kept (MixerV2) | yes: no new strip controls; the panel is a dialog from Mixer › Tools; mode chip reuses the existing Read/Write slot |

## Difference table (element | expected | app | difference | severity)
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Memory locations dialog layout | spacing tokens between filter, list, action row and Name field; gap between buttons (ux-guidelines) | list row, button row and "Name" label touch each other; Add / Recall / Remove buttons abut with no gap. There is no `.mem-loc*` CSS at all | cramped, reads unfinished | medium |
| M2 | Help images | real, current harness shots of the feature | `memory-locations.png` is a stale pre-polish shot (bullet "•", "Memory 1Memory" without separator, row not full width) that no longer matches the app; `automation-write-mode.png` is dominated by the still-open Memory locations dialog because the check's close step (`/close/i` on textContent) misses the "×" button | help shows UI that does not exist / wrong subject | medium |
| M3 | Solo-safe state on return S button | a user can see which returns are solo safe (familiar DAW convention: visible solo-safe indicator) and reach the toggle without a hidden gesture | state only in tooltip, aria-label and `data-solo-safe`; the S button looks identical on/off; toggle only via Ctrl+click | invisible state, hidden gesture (usability) | medium |
| L1 | Automation mode menu open | shot with menu open at 1366x768, incl. lowest strip | no open-menu shot | evidence gap (code uses shared placement) | low |
| L2 | Return strip | shot showing a return with solo safe on/off | no return in any shot | evidence gap | low |
| L3 | Check coverage | Mix view as well as docked mixer | docked Arrange mixer only | evidence gap | low |

## UX table
| Finding | Severity |
|---|---|
| Solo safe is a hidden Ctrl+click gesture with no visible state and no menu/Ctrl K access (M3) | medium |
| Memory locations reachable via Ctrl K, Ctrl+Shift+M and Mixer › Tools: good; one registry command | ok |
| Recall also on Enter/double-click on a row: good | ok |
| Dialog at 1366x768 fits; no clipping | ok |

## MISSING with reason
- daw.md row 41 "Show automation lane": partial, out of the parent's scope (stated in its report). Not a failure.

## Follow-up
FIX task queued: `planning/queue-b/3613g1a-FIX-PARITY-DAW-mix-pro-review.md` (M1-M3 + L1/L2 evidence). Per the review-loop cap, no second UIREVIEW is queued; the fix self-reviews with shots.

Shots: planning/app/shots/parity-mix-pro-memory-1366.png, planning/app/shots/parity-mix-pro-write-1366.png
