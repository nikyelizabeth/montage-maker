## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) 1.6.11 plugins: FIX-DAW-E6-3-review
Done: 1, 2, 3, 4, 5, 6
Next action: none (task done; manager SIGNOFF)
Failing: none
Files in progress (uncommitted): none of this task (pre-existing dirty planning/* and package-lock.json left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-DAW-E6-3-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E6-3
Owns: src/main (audio session: getPdc polling), src/shared, src/renderer (mixer strip latency/CPU readout, plugin slot details), docs/help, test/, planning/app/checks, planning/reports
Must-not-touch: native/, stable 1.2.0 checkout and data, planning/reports/fidelity/SIGNOFF.md, any qa:ui baseline

## Goal
Fix the medium differences from planning/reports/UIREVIEW-DAW-E6-3.md in the Music Studio mixer latency / CPU readouts (Mix page and docked mixer), plus the cheap lows. Targets: planning/designs/concept/MixerV2.png, MainV3.png. Review-loop cap: there is NO second UI review round; anything not fixed goes to queue-hold with a reason in the report.

## Checkpoints
1. Master card with Master options (â‹¯) open (shot daw-e6-master-menu-mirage-1366x768.png): the options panel must not clip the fader dB readout, the Pan law select or the PDC value. Region: master card, Mix page. Options: let the options open as a popover (shared popover component, inside the work area) or let the card grow/scroll; the "PDC <ms>" value stays visible. Done when: harness shot with options open shows "0.0 dB", the full Pan law value and "PDC 30.7 ms" unclipped (Read the shot and compare with the closed state).
2. Docked/narrow master label: the master figure must be distinguishable from a track's latency. Region: docked master card (MainV3 right panel). Keep a short visible label (e.g. "PDC" in the same muted style, smaller row, or a second line) without overflowing the ~58 px card. Done when: docked shot shows the label in all 7 themes and the harness fit check (scrollWidth <= clientWidth) still passes.
3. Wide-strip CPU label: "30.7 ms <1 %" becomes self-explaining (e.g. "30.7 ms Â· CPU <1 %"). Region: Mix page strip row. Done when: Mix page shot shows the CPU word, the row still fits and the strip/master rows stay on the same y (harness).
4. Accessible names: strip and master readouts get a reliable accessible name ("Audio 1 plugin latency 30.7 ms, CPU under 1 %"; "Plugin delay compensation total 30.7 ms") using an allowed pattern (e.g. `role="group"`/`role="status"` with aria-label, or visually hidden text via the shared sr-only class); no `aria-label` on a plain `<p>`; the hidden "PDC" word must not be the only label. Done when: jsdom test asserts the accessible names (pdcDisplay test) and the axe check reports no new violation on the Mix page.
5. Cheap lows (do if small, else note in the report): "smp" -> "samples" in the Plugins dialog latency text if it fits at 1366x768; keyboard users can reach the strip detail (e.g. the row is focusable with the tooltip on focus, or the same figures are in the strip's â‹¯ menu).
6. Re-shoot with `npm run harness:pdc` (via planning/hw.ps1 check if required) in all 7 themes at 1366x768 + the Master-options-open shot; Read the board PNGs and each new shot; write the difference table (element | board | app | fixed / left-with-reason) in planning/reports/FIX-DAW-E6-3-review.md. Update docs/help/music/plugins.md text/images if the wording changes. CSS change => full npm test before the last commit (manager rule 2026-11-10). Status: done.

## Platform fit
Reuses: mixer strip components, shared Badge/InfoTip/popover, design tokens, sr-only class. Registers: nothing new. Specialised: Music Studio mixer only. Tests: renderer jsdom + harness:pdc. New shared pattern: no.

## Manager decisions (claude-opus reviewer, 2026-11-12)
- Readouts stay secondary tier: one small muted row, never larger than the dB readout; no new always-visible explanation text.
- Not in scope: overload badge / recording toast shots (unreachable with the stubs; jsdom-tested), the InfoTip "â“˜" glyph (shared component), board-only mixer items (GR/width/phase, VCAs, snapshots, loudness).

## Tests
`npm run typecheck` + test/pdcDisplay.test.tsx + touched tests; full npm test + build before the last commit (CSS change).
