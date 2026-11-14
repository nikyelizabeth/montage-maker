# UIREVIEW-DAW-G2 — Outputs section of a multi-output instrument (plugin dialog) + linked mixer channel

Agent: claude-opus (independent reviewer; did not build DAW-G2)
Result: done
Verdict: **FAIL** (2 medium findings, 0 high) — fix task `planning/queue/35791a-FIX-DAW-G2-review.md`, followed by review `35791b-UIREVIEW-DAW-G2-fix` (review-loop cap: one fix round).

## Journey status
Music Studio multi-output instrument journey works end to end per the builder's in-app check (14/14, re-read in DAW-G2.md); no journey regressed. The review findings are discoverability/layout, not data or function.

## Images read (checkpoint 1)
All read by me with the Read tool:
- planning/app/shots/daw-g2-outputs-mirage-1366x768.png
- planning/app/shots/daw-g2-outputs-studio-1366x768.png
- planning/app/shots/daw-g2-outputs-hardware-1366x768.png
- planning/app/shots/daw-g2-outputs-light-1366x768.png
- planning/app/shots/daw-g2-outputs-gray-1366x768.png
- planning/app/shots/daw-g2-outputs-pink-1366x768.png
- planning/app/shots/daw-g2-outputs-hc-1366x768.png
- docs/help/music/images/multi-output-instruments.png (identical content to the mirage shot)
- Reference (UIREVIEW-DAW-E3b): planning/app/shots/daw-e3b-fix-dialog-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (all 7)

Not run: `npm run harness:outputs` (the existing shots come from the DAW-G2 commit a7e8ea90; later commits 022144ab/0930edc0 add MIDI-control wiring and a protocol layer, not plugin-dialog UI; the fix task re-shoots anyway). Shots that do not exist and are needed: mixer with "Lead Output 2" in view, keyboard focus on an Output checkbox, the "silent" notice, 1440x900, 150 % scale — requested in the fix task.

## Standing owner rules
| Rule | Status |
|---|---|
| Menu row File Edit View Media AI Tools Window Help present | ok (all shots) |
| Brand mark + wordmark | ok |
| Shared components/tokens (Section, Checkbox, Notice) | ok — Outputs uses the same Section header/divider look as Instrument/Effects; checkbox is the shared one (accent fill when ticked in every theme) |
| Help text out of the way | ok — only the short secondary "Mixer channel: …" hint; no paragraphs |
| Honest UI | see finding 5 (transient "silent" notice) |
| Taskbar-safe | ok — dialog 403–962 x 107–661 at 1366x768, fully inside the window |
| All 7 themes readable | ok, one low contrast note (finding 4) |

## Difference table (vs the E3b plugin dialog + ux-guidelines)
| # | Element | Reference (E3b dialog) | App (G2 shots) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Linked mixer channel "Lead Output 2" | n/a (new) — user must be able to find the result of the tick | Mixer pane shows only Audio 1–4 + Master in all 7 shots; neither "Lead" nor "Lead Output 2" is in view; the in-dialog hint "Mixer channel: Lead Output 2" is plain text, no way to jump/scroll to it | New channel is not discoverable at 1366x768 without a horizontal scroll of the mixer, and there is no shot proving it renders at all | **medium** |
| 2 | Slot header row (name) | Full name "MirageStubInstrument" + badge + "480 smp" + Remove on one row | Name truncated to "Mira…" because the row now holds badge + "10.0 ms · 480 samples" + Editor + ··· + Remove | Instrument identity unreadable in its own slot card (only recoverable from the "Current:" select below); real plugin names (e.g. "Superior Drummer 3") would be cut the same way. Caused by the combined E4a/E5a/E6 additions, visible in this screen | **medium** |
| 3 | Output labels | n/a | "Output 1 (this track)", "Output 2", "Output 3" | Generic numbers; the plugin's own bus names (e.g. Kick/Snare) are not shown even when a plugin reports them. The stub may only report numbers, so not judged as a defect of this shot | low |
| 4 | Disabled "Output 1 (this track)" checkbox, Light theme | — | Very pale grey box + tick on white | Ticked state of the fixed output barely visible in Light (disabled controls are exempt from WCAG contrast, but the tick carries meaning here) | low |
| 5 | "Turned on N outputs; … silent" notice | — | Not in any shot | Builder notes it can flash with a stale count while the instrument restarts after a tick. A warning that is briefly untrue is not honest UI; acceptable only if suppressed while the slot is restarting | low |
| 6 | Dialog width | ~474 px | ~560 px | Wider to fit the new header buttons; still fits 1366x768 with margin. Fine | none |
| 7 | Section order / look | Instrument, Effects | Instrument, Outputs, Effects | Outputs sits directly under the instrument it belongs to, same Section style and divider. Matches | none |

## Usability table (owner UX philosophy 2026-11-08)
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | None: one Outputs control set; mixer channel itself is the only other place the output is edited (by design) | ok |
| Look-alike controls, different behaviour | Output 1 is a disabled ticked checkbox among live ones; label "(this track)" explains it. ok | ok |
| Priority tier | Secondary (inside the plugin dialog, only when the instrument offers >1 bus). Correct | ok |
| Label clarity | "Output 2" vs plugin bus names: see #3 | low |
| Discoverability of the result | The new channel is off-screen in the mixer; the hint text names it but does not lead to it (#1) | medium |
| Keyboard / focus | No focus shot exists; cannot verify a visible focus ring on the Output checkboxes or tab order Instrument → Outputs → Effects. Untested → requested in the fix task | untested |
| Themes | All 7 readable; accent tick visible in every theme; hint text secondary but readable (Light/Gray checked) | ok (#4 low) |
| Transient notice | #5 — recommend hiding it while the slot status is restarting | low |
| Undo | Builder's check: one Edit > Undo removes "Lead Output 2", Lead stays. ok | ok |

## Recommendations (ranked)
1. (#1) After ticking an output, make the new channel findable: the hint becomes a small link/button "Show in mixer" (shared Button, link variant) that scrolls the docked mixer to the strip and focuses/highlights it; or scroll the mixer to it automatically on add. Add a harness shot of the mixer with "Lead Output 2" visible.
2. (#2) Keep the instrument name readable: move the latency/samples text to the stats line (CPU/peak/MB/underruns) or let the name take priority (min-width, ellipsis only after ~16 chars, full name in a tooltip/title).
3. (#5) Suppress the "silent outputs" notice while the slot is restarting/awaiting the host's report.
4. (#4) Use the token for disabled-checked state that keeps the tick visible in Light (no raw colours).
5. (#3) Show the plugin's bus name next to the number when the host reports one ("Output 2 · Snare"); otherwise unchanged.

## Not done / handed on
- No product code changed (task rule). Fix task written: planning/queue/35791a-FIX-DAW-G2-review.md. Review after it: 35791b-UIREVIEW-DAW-G2-fix (to be queued by the fix task).
- Manager: SIGNOFF line not written (manager only).
