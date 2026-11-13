# UIREVIEW-DAW-E6-3 (independent UI review of DAW-E6-3 latency / CPU readouts)
Agent: claude-opus
Result: done
Verdict: **FAIL** (4 medium, 5 low; no high). Fix task: planning/queue/3560c1a-FIX-DAW-E6-3-review.md.
Date: 2026-11-12 · Release 1.6.11 · Lane A

## What I looked at (all Read as images)
- Boards: planning/designs/concept/MixerV2.png (Mix view), MainV3.png (docked mixer).
- App shots (1366x768): daw-e6-mix-page-mirage, daw-e6-master-menu-mirage, daw-e6-slot-details, daw-e6-mixer-{mirage,studio,hardware,light,gray,pink,hc}.
- Code checked for labels only (no product change): src/renderer/src/components/music/Mixer.tsx `StripPerfLine` (l.300-310), master PDC row (l.595-603); styles.css l.954-957 (`.mx-perf`, narrow/docked hide rule).
- No shot exists for the recording-latency toast or the overload badge (the existing harness `planning/app/checks/daw-e6-latency.mjs` cannot reach either with the stubs; both are jsdom-tested only), so no new shot was taken.

## Differences
| element | board | app | difference | severity |
|---|---|---|---|---|
| Master card with Master options (⋯) open (master-menu shot) | n/a (board master card has no options panel) | the options panel grows inside the card: the fader dB readout is overlapped/clipped ("0.0 dB" cut under the pink "⋯"), the Pan law select is clipped ("-3 dB (a"), the "PDC 30.7 ms" value is pushed out of view, only "PDC ⓘ" remains | clipped text + readout disappears in an ordinary state (all-states rule) | medium |
| Docked master readout (all 7 mixer shots) | MainV3 docked master shows dB + M S + "Master" only | "30.7 ms" with no label, identical to Audio 1's "30.7 ms" right next to it | the user cannot tell the master figure is the PDC total (vs a track latency); unclear label | medium |
| Mix-page strip CPU figure | board has only app-wide "CPU 14%" in the status bar | "30.7 ms <1 %": a bare "%" with no "CPU" word or icon | unclear unit/meaning ("% of what?"); task UX check names "% of budget" explicitly | medium |
| Screen reader names of readouts | n/a | strip: `aria-label` on a `<p>` (ARIA 1.2 prohibits naming role paragraph; axe `aria-prohibited-attr`, serious, and many readers ignore it); master: `<p>` with only `title`, and in docked/narrow the "PDC" word is `display:none`, so a reader announces just "30.7 ms" | readouts lack a reliable accessible name | medium |
| Keyboard access to the detail tooltip | n/a | samples, CPU (narrow/docked), memory, underruns are in `title` on a non-focusable row | keyboard-only users can't read them on the strip (they can in the Plugins dialog, so not a dead end) | low |
| "?" for the explanation | owner rule: "?" popover | shared InfoTip renders an "ⓘ" glyph next to "PDC" in Master options | glyph differs from "?" but it is the shared component everywhere; consistent | low |
| Plugins dialog latency text | n/a | "30.7 ms · 1472 smp" | "smp" is jargon; "samples" fits in the row | low |
| Recording-latency toast / overload badge | n/a | no screenshot (jsdom tests only) | not visually verified | low |
| Board-only mixer items (GR/width/phase meters, VCAs, Snapshot A/B, loudness, status-bar CPU text) | on MixerV2 | not present | out of this task's scope (other mixer tasks); not counted | — |

## Passes
- Priority tier: the readouts are one small muted line under the strip controls, below M/S/R and above the output label; they do not crowd names, faders or meters (Mix page and docked).
- Row alignment: strip and master rows sit on the same baseline in both views; empty strips keep a blank row so faders line up.
- No explanation paragraphs in the working UI: the text is behind the InfoTip in Master options.
- All 7 themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast): "30.7 ms" readable on every card; no clipping in the closed state; HC shows white text on black.
- Slot details dialog: "30.7 ms · 1472 smp" + "CPU <1 % peak <1 % 4 MB 0 underruns" readable, single line, no clipping at 1366x768.
- No duplicate controls or look-alike buttons introduced (the readouts are not interactive). No protected names: only track names that the strip header already shows.

## MISSING (with stated reason)
- GR / width / phase meters, VCA row, Snapshot A/B, mix loudness: out of DAW-E6-3 scope (other mixer tasks; DAW-E6-3 report).
- Overload badge and recording toast shots: unreachable with the stub plugins in the existing harness.

## Follow-ups
- planning/queue/3560c1a-FIX-DAW-E6-3-review.md (the 4 mediums + cheap lows). Per the review-loop cap there is no second review round; anything left goes to queue-hold.
- SIGNOFF: manager.
