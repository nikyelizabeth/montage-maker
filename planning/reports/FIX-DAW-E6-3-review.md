# FIX-DAW-E6-3-review (fixes from UIREVIEW-DAW-E6-3)
Agent: claude-opus
Result: done
Date: 2026-11-12 · Release 1.6.11 · Lane A

Journey status: Music Studio mixing with plug-ins: no regression; latency/CPU/PDC readouts readable and unclipped in the Mix page, the docked mixer (7 themes) and with Master options open.

## What / why
All 4 medium findings and the 2 cheap lows from planning/reports/UIREVIEW-DAW-E6-3.md.
Touched modules: `src/shared/music/pdcDisplay.ts` (formatters), `src/renderer/src/components/music/Mixer.tsx` (StripPerfLine, new StripPerfDetail, MasterStrip), `src/renderer/src/styles.css` (mixer rules only), `test/pdcDisplay.test.tsx`, `test/audioPdc.test.ts`, `planning/app/checks/daw-e6-latency.mjs`, `docs/help/music/plugins.md` + its 2 images, `planning/reports/UI-FEATURE-INVENTORY.md`, `docs/MAP.md` (regenerated, 1 line). No main/native/IPC change.

1. **Master options no longer cover the card** (cp1). The options (Pan law + PDC "?") are wrapped in `.mx-master-pop` and open as a popover LEFT of the master card, bottom-aligned with ⋯ (the card's `overflow: hidden` is lifted only while the menu is open via `:has(> .mx-master-menu[open])`). Same `DetailsMenu` (shared dismiss rules) as before. Harness: "0.0 dB" not covered and not moved, "PDC 30.7 ms" not covered and unclipped, Pan law select 170 px wide showing "-3 dB (as before)", popover inside the window (1074..1254 x 481..558 at 1366x768).
2. **Docked/narrow master label** (cp2). Where the inline "PDC" label is hidden (narrow/docked), the master's previously blank output row shows a muted "PDC" caption under the figure (same style as the strips' "Master" output label). Wide cards keep the inline label and the caption invisible (`visibility: hidden`), so rows still line up. Harness: caption visible, 23/23 px fits, 3 px below the figure; rows aligned (554/554).
3. **CPU word** (cp3). Wide strips read "30.7 ms · CPU <1 %"; the overload badge reads "! CPU 95 %" (the "CPU " word hides in narrow/docked to fit). Harness: row 107/107 px fits, strip and master rows dy 0.
4. **Accessible names** (cp4). No `aria-label` on `<p>` any more: each readout holds one shared `.sr-only` span ("Audio 1 plugin latency 30.7 ms, CPU under 1 %", "+ , overloaded"; master "Plugin delay compensation total 30.7 ms", "+ , more latency than can be compensated") and the visible figures are `aria-hidden`; the docked "PDC" caption is `aria-hidden` (not the only label). New pure helpers `stripPerfSpoken` / `pdcTotalSpoken`. axe (serious/critical) on the Mix page mixer: no violation on any readout/PDC/popover node.
5. **Lows** (cp5): "smp" -> "samples" everywhere (`latencySamplesText`: Plugins dialog "30.7 ms · 1472 samples", tooltips); fits the slot row at 1366x768 (harness 519/519). Keyboard: the strip ⋯ menu now lists the same figures as the tooltip (`mixer-perf-detail`), so keyboard users can read samples / CPU / memory / underruns.

## Tests (real output)
- `npm run typecheck`: ok (no output from tsc).
- `node --import ./test/ts-hooks.mjs --test test/pdcDisplay.test.tsx test/audioPdc.test.ts`: tests 16, pass 16, fail 0 (2 new: accessible names; keyboard strip-menu figures).
- `npm run build`: ok (electron-vite, renderer built in 804 ms).
- `npm run harness:pdc`: `daw-e6-latency: 30/30 passed` (10 new checks: samples fit, docked caption, a11y names, CPU word + alignment, strip menu figures, axe, Master options open x4).
- `npm test` (full, CSS change): tests 4088, pass 4085, fail 0, skipped 3.
- `npm run docs:map:check` was stale -> `npm run docs:map` (1 line changed).

axe NOTE (pre-existing, not readouts, not changed here): `label-content-name-mismatch` (plugin chip list `ul[aria-label="Plugins on Audio 1"]`, meter clip buttons `.mx-clip`) and `listitem` (`li[data-testid="mixer-chip"]`). Left for the A11Y lane (queue-b 3600sr screen reader work); listed under Follow-ups.

## Shots (1366x768, all Read)
planning/app/shots/daw-e6-master-menu-mirage-1366x768.png (options open), daw-e6-mix-page-mirage-1366x768.png, daw-e6-slot-details-1366x768.png, daw-e6-mixer-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (docked, all 7 themes; Read: mirage, hc, light). Help images refreshed: docs/help/music/images/plugins-latency-mix.png, plugins-latency-slot.png.

## Differences (board MixerV2.png / MainV3.png vs app)
| element | board | app | fixed / left-with-reason |
|---|---|---|---|
| Master card with Master options open | no options panel | popover left of the card; dB, Pan law value, "PDC 30.7 ms" all visible | fixed |
| Docked master figure label | dB + M S + "Master" only | "30.7 ms" with "PDC" caption under it | fixed |
| Wide strip CPU figure | app-wide "CPU 14%" in status bar only | "30.7 ms · CPU <1 %" | fixed |
| Readout screen-reader names | n/a | sr-only full sentence; visible bits aria-hidden | fixed |
| Plugins dialog "smp" | n/a | "1472 samples" | fixed |
| Keyboard access to strip detail | n/a | figures in strip ⋯ menu | fixed |
| Docked "PDC" caption sits in the OUT row | n/a | master's OUT row shows "PDC" (master has no output label) | left: Codex decision, it is the only free row in a 58 px card; caption is muted like the strips' output names; wide cards unchanged |
| InfoTip "ⓘ" vs "?" glyph | "?" | shared InfoTip glyph | left: shared component (manager decision: out of scope) |
| Overload badge / recording toast shots | n/a | jsdom-tested only | left: unreachable with stubs (manager decision) |
| GR/width/phase, VCAs, Snapshot A/B, loudness | on MixerV2 | absent | left: other mixer tasks |

## Codex decisions
- Popover opens to the LEFT of the master card (the master is always the rightmost card, so there is room; above would cover dB). Kept the shared `DetailsMenu` rather than the portal `Popup` so dismiss rules/focus return stay identical.
- "samples" applied to every `latencySamplesText` use (tooltips too), for one wording.

## Follow-ups
- Pre-existing mixer axe findings (`label-content-name-mismatch` on chip list/clip buttons, `listitem` on chip) -> A11Y lane (3600sr). Not queued here (review-loop cap; not part of this fix).
- SIGNOFF: manager.

Commits: see CODEX-LOG line (this commit).
