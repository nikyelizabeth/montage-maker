## STATE (updated 2026-11-09T02:50Z by claude-opus)
Last commit: d8c87fac 1.6.9 UX: menu-open shots for Media and File (this task's commit follows; sha in CODEX-LOG)
Done: 1, 2, 3 (except music-hc 1366x768@100 baseline: update run stalled -> 3451yga)
Next action: none in this task; 3451yg1 UI review, then 3451yga music-hc baseline
Failing: qa:ui 1366x768@100 music-hc row (meter strip, baseline not refreshed) + 32 menu-row drift rows owned by 3451yz
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UX-music-docked-mixer-and-meter-strip
Release: 1.6.9
Lane: A
Size: small
Depends: UX-music-studio-bar-qa-baselines
Owns: Music Arrange docked mixer component + CSS, Mix view strip layout CSS, the transport meter strip (music/TransportBar.tsx strip part), tests
Must-not-touch: native/, mixer data model, transport timing, project format

# Goal
Manager review 15:50 PT of ux-music-bar-music-1440x900.png and music-mix-mirage-1440x900.png vs MainV3.png / MixerV2.png:
- Studio bar + transport: PASS (pill, segmented tabs, green Saved, Search, AI, five square keys, one LCD panel).
- Remaining:
1. The mixer DOCKED in the Arrange view (right panel) is still the old style: bare pink fader caps, tiny "Audiâ€¦" name chips at the bottom, no cards. MainV3 shows the docked mixer with the same strip style as the Mix view in narrow form. Reuse the Mix view strip card component in its narrow variant inside the dock: coloured top bar + name at the top, pan knob, fader + meter, dB, M/S, routing; Master card at the end of the row (same as Mix view).
2. Mix view: strips with sends (Vox, Pads) are taller than the others, so the bottom rows don't line up; give every strip the same section heights (inserts area fixed for N slots with "+n", sends area always reserved) so faders, dB and M/S/R rows align across the row as in MixerV2. Master card directly after the last strip (same gap), pinned right only when the row overflows.
3. Meter strip under the transport: still a thin "OUT |  âˆ’âˆž dB" line. Make it the MainV3 look: a compact multi-bar level meter (â‰ˆ 12 bars, colours tealâ†’amberâ†’purple tokens, ~28 px tall) on the left fed by the existing output meter values (all bars dim when silent), dB readout to its right. LUFS readouts stay MISSING (no data).
Reading rule: Grep plus offset/limit; never Read styles.css whole. Tokens only.

## Checkpoints
1. Docked mixer cards + tests. 2. Aligned rows + Master placement + meter strip + tests. 3. Shots Arrange + Mix (mirage/light/hc, 1440x900 + 1366x768), `npm run fidelity:compose` vs MainV3.png (arrange) and MixerV2.png (mix) into planning/reports/fidelity/music-arrange.png / music-mix.png, `git add -f`, `npm run qa:ui -- --matrix=pr --only=1366x768@100` (refresh only music rows, stated cause, restore-baselines), `npm test`, `npm run build`, commit, report planning/reports/UX-music-docked-mixer-and-meter-strip.md.
