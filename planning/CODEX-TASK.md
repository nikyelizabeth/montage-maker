## STATE (updated 2026-11-08 by claude-opus)
Last commit: (this commit) CP2+CP3 docked mixer whole strips/fill/row labels + Mix Master alignment
Done: CP1 (H1, H3, U1; 3849d449), CP2 (H2, M1, M2, M7, M6), CP3 (M3, M4, M5)
Next action: CP4 fidelity composes + report difference table, qa:ui 1366x768@100 music rows refresh + restore-baselines, npm test + build, final commit; 3451yg1b re-review exists.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-UX-music-docked-mixer-and-meter-strip-review
Release: 1.6.9
Lane: A
Size: medium
Depends: UIREVIEW-UX-music-docked-mixer-and-meter-strip
Owns: Music Arrange docked mixer component + CSS, Mix view strip layout CSS, the transport meter strip (music/TransportBar.tsx strip part), the insert-effects compatibility notice placement in MusicWorkspace.tsx (render via the shared notice/banner component only), tests
Must-not-touch: native/, mixer data model, transport timing, project format, playback/export support logic for inserts (only where/how the notice is shown changes, never its condition or text meaning), planning/reports/fidelity/SIGNOFF.md

# Goal
Fix every high/medium finding of planning/reports/UIREVIEW-UX-music-docked-mixer-and-meter-strip.md (read it first, plus the boards planning/designs/concept/MainV3.png and MixerV2.png). Reading rule: Grep plus offset/limit; never Read styles.css whole. Tokens and shared components only. The export/estimate chip in the Music bar is NOT in scope (queued separately as 3451yi2).

## Platform fit
- Reuses: shared notice/banner component (H1), Mix view strip card (narrow variant), design tokens.
- Registers: nothing new (no new commands); any new icon button gets tooltip + aria-label.
- Specialised: docked narrow layout only.
- New shared pattern? No (if a row-label column needs a shared piece, keep it inside the mixer component).

## Differences to fix (board region to match)
1. H1 (high) Insert-effects notice: the raw full-width sentence between the transport and TRACKS/Mix toolbar. Render it with the shared notice/banner component (icon, warning tone, dismiss remembered per project/session, tokens, padding) â€” or inside the mixer/insert area where it applies. Same condition and meaning; never plain text at x=0.
2. H2 (high) Docked mixer right edge: no sliced strip. Either fit whole narrow strips (width = n Ã— card + gaps, scroll in whole-strip steps / overflow hidden at a strip boundary with a clear scroll affordance) â€” MainV3 right panel. Check 1440x900 and 1366x768.
3. H3 (high) Meter strip row: remove/merge the empty full-width bordered bar (with pink marker) under the meter so the meter strip is one compact row under the transport (MainV3 yâ‰ˆ115-150). If that bar is the song overview/position control, give it its real content or move it where it belongs (Tracks Overview); never an empty full-width box. Meter bars larger to match the board's proportion (~28 px tall, wider bars).
4. M1 (medium) Docked faders fill the available dock height (MainV3 right panel faders reach the bottom), Add group / Add return / Tools stay reachable below or in the â‹¯ menu.
5. M2 (medium) Docked and Mix meters when idle show the unlit gradient/scale (like the transport strip's dim bars), not an empty dark track with "--".
6. M3 (medium) Mix Master card: meter styled like the strips (no white-outlined box), dB row on the same y as the strips' dB row, M/S under it as on the board (only if Master mute/solo exist in the model; otherwise keep "â€¦" and record MISSING with reason).
7. M4 (medium) Mix view at 1366x768: dB, M/S and routing visible without vertical scrolling (shrink fader height to fit the viewport, min fader height token).
8. M5 (medium) Mix view bottom: "Add group / Add return" not clipped by the "Start your song" bar at 1440x900.
9. M7 (medium) Docked row-label column (INPUT/EFFECTS, SENDS, PAN, OUT) at the left of the docked strips, as in MainV3; labels only, aligned with the existing rows.
10. U1 (medium) Two output meters on one screen (transport meter strip + status-bar "Output" meter): keep one; if the status-bar meter is removed or reworded, keep its feature reachable (record in planning/design/DESIGN-DECISIONS.md) and update planning/reports/UI-FEATURE-INVENTORY.md if an entry changes.
11. M6/low: â–¶ icon in the dock header has a tooltip + aria-label.

## Checkpoints
1. H1 + H3 (transport area) + tests where pure logic changes. Done when: typecheck clean, the relevant test files pass, and the Arrange shot shows no raw sentence and no empty bar.
2. H2, M1, M2, M7, M6 (docked mixer). Done when: `ux-music-mix-shot.mjs` and `-1366` (via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>`) pass with a new assertion "no docked strip crosses the dock's right edge".
3. M3, M4, M5, U1 (Mix view). Done when: the mix-shot checks assert Master dB y == strip dB y and the M/S row is inside the viewport at 1366x768.
4. Re-shoot Arrange + Mix (mirage/light/hc, 1440x900 + 1366x768) into planning/reports/fidelity/, `npm run fidelity:compose` vs MainV3.png / MixerV2.png into music-arrange.png / music-mix.png, Read the boards AND the new shots yourself, write the difference table (element | board | app | fixed/MISSING-with-reason) in planning/reports/FIX-UX-music-docked-mixer-and-meter-strip-review.md. qa:ui 1366x768@100: refresh only the music rows with this stated cause, then `node planning/app/restore-baselines.mjs`. `npm test` + `npm run build` before the last commit. `git add -f` the report and fidelity images.
5. A new independent review planning/queue/3451yg1b-UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip.md already exists and must run after this task (do not delete it; if it was removed, recreate it from this task's parent review file structure).

## Manager decisions (from the reviewer)
- Docked name at the top (not bottom chip) and ascending meter ramp are accepted Flexible deviations; do not change them.
- LUFS/TP, GR/WIDTH/PHASE, Snapshot A/B, VCAs stay MISSING (no backing data/feature).
- Export/estimate chip in the Music bar is handled by 3451yi2, not here.
- Safest option for the insert notice: keep its condition and text meaning; only its presentation/placement changes.
