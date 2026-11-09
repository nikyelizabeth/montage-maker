## STATE (updated 2026-11-08T19:40Z by claude-opus)
Last commit: (this commit) 1.6.9 FIX music review2 CP1+CP2
Done: CP1 (N1 solo width), CP2 (N2 lower-panel overflow), low L1 (scrub tooltip; OUT title already present)
Next action: CP3 - refresh music-light/hc 1366 qa:ui baselines (stray Media Player popup in committed rows), npm test, report, final commit.
Failing: none (qa:ui 1366x768@100 compare: 36 fail on non-music pages + music/combined light/hc popup baselines; not caused by this change, see report)
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-UX-music-docked-mixer-and-meter-strip-review2
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip
Owns: Music Arrange docked mixer component + CSS, Mix view strip layout CSS, the transport meter strip (music/TransportBar.tsx strip part), the insert-effects compatibility notice placement in MusicWorkspace.tsx (render via the shared notice/banner component only), tests
Must-not-touch: native/, mixer data model, transport timing, project format, playback/export support logic for inserts, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the two medium findings of planning/reports/UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip.md (read it first, plus planning/designs/concept/MixerV2.png and MainV3.png). Reading rule: Grep plus offset/limit; never Read styles.css whole. Use tokens and shared components only. The export/estimate chip is NOT in scope (3451yi2).

## Platform fit
- Reuses: Mix view strip card (wide and narrow), shared toggle-button styles, design tokens.
- Registers: nothing new.
- Specialised: strip M/S/R row only; Arrange layout container at small sizes.
- New shared pattern? No.

## Differences to fix (board region to match)
1. N1 (medium) Solo-on button: in MixerV2 an active S is lit amber and is the same size as M and R. In the app, solo-on renders "S âœ“". The button gets wider, the Vox M/S/R/lock row moves left, and the lock button reaches or crosses the card edge (Mix view, every theme, 1440x900 and 1366x768). Make the active S the same width as the inactive S: no width-changing glyph. Keep a non-colour cue that does not change width (for example aria-pressed plus a fill or inset ring), so HC still reads. The M/S/R/lock row must keep the same x positions in every strip whatever the state. Check the docked strips too.
2. N2 (medium) Arrange at 1366x768: a second full-height vertical scrollbar at xâ‰ˆ932 sits next to the track-lane scrollbar (xâ‰ˆ917), between the track area and the dock, in every theme. Find which container overflows (the arrange column or the dock wrapper) and remove the overflow so only the track-lane scrollbar (and, if needed, the dock's own scroll) remain, without nested scrollbars side by side. Nothing may be clipped: the MIDI editor panel, the Add group / Add return buttons and the Tools row stay reachable.
3. Low (optional, only if cheap): the transport scrub line gets a tooltip and aria-label ("Playhead position"), and truncated docked OUT labels get a title with the full bus name.

## Checkpoints
1. N1. Done when: typecheck is clean, the relevant tests pass, and `ux-music-mix-shot.mjs` (via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-mix-shot.mjs`, and the `-1366` variant) asserts that with a soloed strip every strip's M/S/R/lock buttons stay inside the card and the soloed strip's M x-offset equals the others' (Â±1 px).
2. N2. Done when: the 1366 mix-shot check asserts that the Arrange column (the element between the lanes and the dock) has scrollHeight <= clientHeight (no overflow), and the 1366 Arrange shot shows one vertical scrollbar for the lanes.
3. Re-shoot Arrange + Mix (mirage/light/hc, 1440x900 + 1366x768) into planning/reports/fidelity/, run `npm run fidelity:compose` against MainV3.png / MixerV2.png, Read the boards AND the new shots yourself, and update the difference table in planning/reports/FIX-UX-music-docked-mixer-and-meter-strip-review2.md. qa:ui 1366x768@100: refresh only the music rows, with the stated cause, then run `node planning/app/restore-baselines.mjs`. Run `npm test` + `npm run build` before the last commit. `git add -f` the report and fidelity images.
4. The re-review planning/queue/3451yg1d-UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip-review2.md already exists and runs after this task. Do not delete it.

## Manager decisions (from the reviewers)
- Docked name at the top and the ascending meter ramp are accepted Flexible deviations; do not change them.
- LUFS/TP, GR/WIDTH/PHASE, Snapshot A/B, VCAs and Master M/S stay MISSING (no backing data/feature).
- The export/estimate chip in the Music bar is handled by 3451yi2, not here.
- The insert-effects Notice (shared, dismissable) is accepted as is.
- Safest option for N1: change only how the active solo state is drawn, never what solo does.
