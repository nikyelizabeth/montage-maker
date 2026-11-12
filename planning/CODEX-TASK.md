## STATE (updated 2026-11-12T11:40:00-08:00 by claude-opus)
Last commit: (this commit) 1.6.11 ux: FIX-mixer-fader-alignment-overflow-review D1-D5
Done: D1, D2, D3, D4, D5, report (6)
Next action: none; lows parked in planning/queue-hold/3554n1b1c-POLISH-mixer-review.md for the manager.
Failing: none (docs:map:check stale only because of untracked test/j2kProbe.scratch.test.ts, not mine)
Files in progress (uncommitted): none of mine

# Task
Status: done
Model: opus
Agents: claude-opus
Id: FIX-mixer-fader-alignment-overflow-review
Release: next private build
Lane: A
Size: medium
Depends: UIREVIEW-FIX-mixer-fader-alignment-overflow-c
Owns: src/renderer/src/components/music/Mixer.tsx, MixerPanel.tsx, MixerDrawer.tsx, ViewPanels.tsx, strip CSS in styles.css, tests, planning/app/checks, planning/reports; added by the reviewer for D2 only: src/shared/workspace.ts (PANEL_SIZE.mixer default size only)
Must-not-touch: audio engine, gain/pan math, automation data, track-header sliders, planning/reports/fidelity/SIGNOFF.md, any test/ui baseline
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/mixerFaderLayout.test.ts (+ any test you touch); full npm test before the last commit (CSS change, manager rule 2026-11-10 00:50); npm run build before the harness run.

# Goal
Fix the medium differences found by UIREVIEW-FIX-mixer-fader-alignment-overflow-c (planning/reports/UIREVIEW-FIX-mixer-fader-alignment-overflow-c.md). Reference: planning/designs/concept/MixerV2.png and the Music page Mix view (the Music Video song strips must look the same).
Review-loop cap (manager 2026-11-10 04:20): there is NO second UIREVIEW round for this task. Anything left after this task goes to planning/queue-hold/ as a polish file, not to queue/.

## Platform fit
- Reuses: music/Mixer strips, music/Strip Fader/Slider, MixerPanel, shared tokens and the shared "?" help popover pattern (no new control).
- Registers: nothing new.
- Specialised: none; the song strips are one component on every surface.
- New shared pattern: no.

## Checkpoints
1. **D1 strip names in the Music Video full mixer.** `.mixer-section h4` (styles.css ~7192: flex, uppercase, left) leaks onto the song strip names (`h4.mx-name`, music/Mixer.tsx ~138/323), so they read KICK/SNARE left-aligned while the Music page shows centred "Kick". Scope that rule to the section's own heading (e.g. `.mixer-section > h4`) or reset it under `.mixer .mx-name`. Done when: `mixc-sbs-1366x768-100.png` and `mixc-sbs-1920x1080-light.png` re-shot, both halves Read, strip names identical in case, alignment, weight and colour on both sides; a guard in test/mixerFaderLayout.test.ts that `.mixer-section h4` no longer matches descendants in strips.
2. **D2 pop-out Mixer window.** At the default 520x320 (`PANEL_SIZE.mixer`, src/shared/workspace.ts) the shot shows no strip names (row hidden under the sticky header) and faders cut mid-track; dB, M/S/R and output need scrolling. Make the strip name row visible at scroll 0 (header must not cover it) and give the mixer pop-out a default that fits one full strip height when the project has a song (e.g. 900x560, still clamped inside the display workArea per the taskbar-safe rule; existing saved sizes win). Done when: `mixc-popout-1366x768.png` re-shot and Read: names, fader tracks, dB, M/S/R and output of the first strips visible without scrolling; the rect check asserts the name row is not under the header.
3. **D3 Light-theme strip names contrast.** In Light the strip names use 70 % of the track colour (Hats green, Bass amber, Snare cyan) and are hard to read on the white strip card (Music page and Music Video). Raise the text share for light skins (or use `--text` with the colour only on the strip's top bar) so names reach >= 4.5:1. Done when: a Light shot of both surfaces is Read and every name is clearly readable; contrast measured by the check (computed colour vs card background) >= 4.5:1.
4. **D4 High contrast evidence.** The task asked for Mirage, Light and High contrast; no HC shot exists. Add HC (`data-contrast="more"` or the app's HC skin, whichever `appearance.ts` sets) to THEMES in planning/app/checks/mixer-fader-alignment-c.mjs (or a copy `-d.mjs`) for 1366x768 100 %: Music page, Music Video full mixer, drawer. Done when: the three HC shots are Read: names, faders, thumbs, meters, focus ring and red M visible; rect checks PASS.
5. **D5 explanation paragraphs in the full mixer panel** (owner rule 2026-11-08 02:29 "help text stays out of the way"): the panel shows paragraphs "Only how loud the preview plays on this computerâ€¦", "Normalization measures the loudnessâ€¦" and the header hint "Levels: clip â†’ panel â†’ all panels â†’ master; â€¦". Move each behind the shared small "?" popover (or the control's tooltip) next to its heading; keep the text unchanged in the popover and in the help page. Done when: 1366x768 and 1920x1080 Music Video full mixer shots Read with no explanation paragraph visible, each "?" opens its text (one harness assertion), keyboard reaches the "?".
6. Report planning/reports/FIX-mixer-fader-alignment-overflow-review.md with a table element | before | after | fixed, the shots Read, real test output; anything not fixed goes to `planning/queue-hold/3554n1b1c-POLISH-mixer-review.md` (no new UIREVIEW).

## Manager decisions (made by the reviewer)
- The drawer keeps the compact 56 px rows with the shared Fader (builder decision accepted; not a difference).
- `PANEL_SIZE.mixer` change is limited to the default; a size the user already saved is kept (keep data over overwrite).
- Low items from the review (Master strip gap on the Music page, panel overlapping the studio bar, drawer coalescing per gesture, muted Video audio fader inert, scroll at 125/150 % on 700/768 px, MixerV2 GR/width/phase/VCA rows) are NOT in this task; put them in the queue-hold polish file if still present.
