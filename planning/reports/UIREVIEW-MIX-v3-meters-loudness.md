# UIREVIEW-MIX-v3-meters-loudness

Agent: claude-opus
Result: done
Verdict: **FAIL (1 medium, 0 high)**. Fix task queued: planning/queue-hold/2160a09a-FIX-MIX-v3-meters-loudness-review.md

Independent review. I did not build this screen. I read the target boards planning/designs/concept/MixerV3.png and MixerV3-mastering.png as images.
App shots: **none exist**. The harness is paused (planning/NO-APP-HARNESS) and the builder's report lists no shots. This review is judged from code (Mixer.tsx `StripPkRms`/`MasterPkRms`, mixerViews.tsx `MixerLoudnessBlock`/`LoudnessSparkline`/`LoudnessHistoryCard`, mixerConsole.tsx mastering panel, mixer.css lines 114-123, styles.css strip widths), the builder's tests and the boards. No product code was changed.

## Difference table
| # | Element | Board | App (from code) | Difference | Severity |
| --- | --- | --- | --- | --- | --- |
| 1 | Strip Pk / RMS row width | "Pk" at left, "RMS -12.1" at right, readable on every strip | `.mx-pkrms` is `nowrap; overflow: hidden` with no ellipsis, 11 px text. "Pk -10.0" + "RMS -18.2" needs about 100-105 px. Mix-page strips are `flex: 1 1 120px` with `min-width: 84px` (about 72 px of content), so they shrink at 1366x768 with 14+ strips. Narrow (non-wide) strips are 60 px wide (about 56 px of content). The row is hidden only on `.docked`, not on `.narrow`, although the builder's report says "hidden on docked/narrow". | At 1366 and in the narrow view the RMS value (or all of "RMS") is cut off with no ellipsis: a clipped readout, which the all-themes gate forbids | **medium** |
| 2 | Measure button in the Mastering view | History card has no Measure button | `LoudnessHistoryCard` adds Measure, and the LUFS card beside Master also has Measure (`music.masteringScopes`). Both are on screen at once in the Mastering console | Duplicate on-screen control for one command (rule: "several access points fine, duplicate on-screen controls not") | low |
| 3 | Pk value | "Pk" label only | "Pk -5.6" (peak hold value) | App shows more information than the board, which is reasonable | low (accept) |
| 4 | Master RMS | "RMS -8.1" | "RMS —" (the engine reports no master RMS) | Truthful gap. The tooltip explains it | low / MISSING (engine) |
| 5 | Mastering layout | 3 columns: Master chain / Loudness history / Reference comparison | Stacked in the one Mastering console panel | Flexible tier, recorded in DESIGN-DECISIONS | low |
| 6 | Reference comparison card (Ref A, Match LUFS, Width, Tone) | shown | not built (only the existing Mix / Reference button) | MISSING: belongs to Phase 2 MIX-v3.1-master-loud | MISSING (out of scope) |
| 7 | Mon-bar "-14.6 LUFS · TP -1.2" and VCA-row "Mix loudness" | shown | LUFS card beside Master only | MISSING: monitor-bar/VCA tasks | MISSING (out of scope) |
| 8 | Loudness history sparkline | green line on a dark well, about 2 min | `--ok` polyline on a `--bg` well with a `--border` outline, 120 points at 1/s, 28 px (compact 18 px) | match (tokens, so it follows the theme) | — |
| 9 | Integrated / Short / TP fields | 3 boxed fields | 3 boxed fields; TP turns `--danger` over the target ceiling | match | — |
| 10 | Empty history | n/a | Empty outlined box; "No loudness readings yet: turn on Measure" appears only in the SVG `<title>` tooltip | No visible empty-state hint (the hint is in a tooltip, which is allowed) | low |
| 11 | Clear history | n/a | ghost Button, disabled when empty, held command `music.loudnessHistoryClear` registered (Ctrl K) | ok (shared Button, registry) | — |

## UX check
- Duplicate controls: item 2 (low).
- Priority tier: Pk/RMS are Primary on wide strips. History is Secondary (Mastering console and LUFS card). Clear history is Advanced. All correct.
- Labels: "Pk", "RMS", "Integrated", "Short", "TP" match the board. Tooltips explain the units.
- Command registry: Clear is registered and held, and Measure reuses `music.masteringScopes`. OK.
- Clutter: low. The sparkline adds 18 px to the LUFS card.
- 1366x768: item 1 (medium). Not verified by screenshot because the harness is paused.
- Keyboard/focus: the Pk/RMS row is aria-hidden, and spoken readouts exist in StripMeters. The sparkline has role=img with a live aria-label. Measure and Clear are shared Buttons and focusable. OK.
- Themes: tokens only (`--muted`, `--ok`, `--bg`, `--border`, `--danger`), no raw colours. Not verified by screenshot.
- Clip-content rule: not affected (mixer only, no clips).

## Fix requested (medium only; lows optional)
1. The Pk / RMS row must never clip a value. Either hide `.mx-pkrms` on `.mixer.narrow` (as the report already claims), or let it wrap to two lines or drop the "RMS" word when the strip is under about 104 px. Also check the 92 px master width.
2. Optional (low): remove the second Measure button from `LoudnessHistoryCard` (keep Clear history), or hide the LUFS-card Measure while the Mastering console is shown.

## Fidelity side-by-side
Not composed: there are no app shots (harness paused).

## Manager
Needs SIGNOFF after the fix round. Review-loop cap: this UIREVIEW → one FIX (2160a09a) → one re-review (2160a09b).
