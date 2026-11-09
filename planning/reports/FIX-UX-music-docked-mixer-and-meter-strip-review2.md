# FIX-UX-music-docked-mixer-and-meter-strip-review2 (1.6.9, queue 3451yg1c)

Agent: claude-opus
Result: done
Journey status: Music Studio Arrange and Mix journey stages unchanged (no regression). The mixer and arrange checks pass at both window sizes.

## What / why
Fixes the two medium findings of planning/reports/UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip.md.
- **N1, solo-on reflow.** The shared `Button` draws a ✓ tick (`::after`) on a selected toned button (`.ui-btn.is-selected[class*='ui-tone-']`). Solo uses `tone="warn"`, so a lit S got wider and pushed the M/S/R/lock row sideways. In the mixer strip cards (`.mixer .mx-strip .mu-toggle`), a lit toggle now has no glyph. Its non-colour cue is a 2 px inset ring in `--accent-fg`, and `aria-pressed` (already set by `Button`) carries the state. Only how the state is drawn changed. What solo does is unchanged. This applies to the Mix view and the docked strips.
- **N2, second scrollbar at 1366x768 Arrange.** I measured it. `.music-main` (the arrange column) had scrollHeight 499 against clientHeight 478. Its child `.lower-panel` was squeezed to 146 px while its content (tabs plus `.lower-body` min 120 px) needs 167 px, because it had `min-height: 0`. The 21 px of spill made `.music-main` scroll. The fix is `.music-main > .lower-panel { min-height: auto }`: the panel keeps its content minimum and the arrangement above shrinks instead (326 → 305 px; its own min of 150 px stays). Nothing is clipped. The MIDI editor, Add group / Add return and Tools stay visible.
- **Low L1.** The transport scrub line gets a tooltip ("Playhead position: drag or use the arrow keys to move it"). The `aria-label="Playhead position"` already existed. **L3:** the docked OUT label already had `title="Output: <full name>"`, so it needed no change.

Touched modules: renderer styles (`src/renderer/src/styles.css`, mixer strip + music workspace rules), `components/music/TransportBar.tsx` (title only), and the check `planning/app/checks/ux-music-mix-shot.mjs`. No mixer data model, transport timing, project format, native or export change. MAP: no module or contract change, so no regeneration was needed.

## Commits
- 0ac6161f 1.6.9 FIX music review2 CP1+CP2 (CSS + tooltip + check asserts)
- final commit: report, fidelity shots and side-by-sides, music-hc 1366 baseline

## Tests (real output)
- `npm run typecheck`: clean (no output from `tsc --noEmit`).
- `npm run design:check`: `design:check: OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)`.
- `ux-music-mix-shot-1366.mjs` (via hw.ps1): 26/26 PASS. New asserts:
  - `PASS soloed strip keeps its M/S/R/lock row (inside the card, same M offset and S width)`: the 6 track strips (soloed Vox included) have M offset 6 and S width 18, with 0 buttons outside the card. Bus/return strips have no R, so their 3-button row is centred differently by design and is compared separately.
  - `PASS Arrange column does not overflow (one vertical scrollbar for the lanes) {"sh":478,"ch":478,...}`. Before the fix this assert FAILED with `{"sh":499,"ch":478,... lower-panel h 146 sh 167}`.
  - `PASS docked M buttons at the same x-offset in every strip (solo state does not reflow) [13,13,13,13,13,13,13,13]`
- `ux-music-mix-shot.mjs` (1440x900): 26/26 PASS (the same asserts, `sh 610 / ch 610`).
- `npm test`: `tests 2965, pass 2964, fail 0, cancelled 0, skipped 1`.
- `npm run build`: ok (electron-vite build, all three bundles built).

## qa:ui 1366x768@100
- Compare run against the committed baselines (after the fix): `harness: 203 results, 36 fail, 5 untested`.
  - The **music-light / music-hc** rows (and combined-light / combined-hc) fail at 7–9 % in region x908-1365 y555-767. The cause is in the *committed baseline*, not the app: the baseline from f1734b12 contains a stray **Media Player popup** in the bottom-right corner (it leaked from an earlier harness step). Today's shot shows the correct empty music screen ("No music yet") without it. I read both images. The qa:ui music page is an empty project, so this task's CSS (strip cards, lower panel) is not visible on it at all.
  - Update run (`--update-baselines --port=9480`): `harness: 203 results, 0 fail, 5 untested`. I read the rewritten music rows.
  - **Refreshed: music-hc-1366x768@100 only.** Stated cause: it removes the stray Media Player popup that was captured into the previous baseline; the new image is the correct empty music screen.
  - **Not refreshed: music-light-1366x768@100.** The update run caught another flaky state ("Audio: unavailable. engine stopped", no transport meter), so that image is not a valid baseline either. The committed row (with the popup) stays and is flagged for the manager/QA: it needs a re-shoot once the harness's popup and engine-start timing are stable. music-mirage already passed and was not refreshed.
  - **Not refreshed (manager):** combined-light/hc have the same popup cause, but they are not music rows in this task's scope. The other ~30 failing rows are non-music pages (library 5.01 %, browser 2.25 %, home 1.23 %, convert/split/jobs ~0.6 %, dialog-command-search 0.74 %, …, regions spanning the whole page). This task's selectors (`.mixer .mx-strip …`, `.music-main > .lower-panel`) cannot apply on those pages, so these differences come from elsewhere: other sessions' uncommitted harness changes (`planning/app/checks/lib/fresh.mjs` and `qa-ui-harness.mjs` were dirty on entry) or earlier commits. They are flagged for the next REVIEW/QA rather than hidden by a baseline refresh.
- All other rewritten baselines were restored with `node planning/app/restore-baselines.mjs`.

## In-app shots (all re-shot after the fix)
planning/reports/fidelity/music-mix-{mirage,light,hc}-{1440x900,1366x768}.png, music-arrange-{mirage,light,hc}-{1440x900,1366x768}.png. Side-by-sides (`npm run fidelity:compose`): planning/reports/fidelity/music-mix.png (MixerV2 vs mirage 1440x900) and music-arrange.png (MainV3 vs mirage 1366x768).

## Difference table (boards MixerV2.png / MainV3.png vs new shots, read by me)
| element | board | app (now) | status |
|---|---|---|---|
| N1 Solo-on S in a strip | lit amber, same size as M/R, row aligned | Vox S lit amber with an inset ring, 18 px like every other S. M/S/R/lock at the same x as the other track strips; lock inside the card (mirage, light, hc; 1440 + 1366) | fixed |
| N1 docked strips | M/S aligned | docked M offset 13 px in all 8 strips | fixed |
| N2 Arrange 1366 scrollbars | one track-area scroll, then the dock | one vertical scrollbar for the lanes (x≈932). No second scrollbar; the MIDI editor tabs, New MIDI clip, Add group/return and Tools are visible | fixed |
| L1 scrub line | (no scrub on board) | tooltip + aria-label "Playhead position" | fixed |
| L3 truncated docked OUT | full names | title shows the full output name (already present) | ok |
| L2 docked INPUT row / blank sends | INPUT row, send knobs | "…" row, blank sends when there are none | MISSING (no data), accepted earlier |
| L4 Mix width at 1440 | 14 channels | 9 channels (fixture) | expected |
| L5 light knob rings | — | pale rings | low, unchanged |
| L6 Mix Tools row at 1366 | — | below the fold (short scroll) | low, unchanged |
| LUFS/TP, GR/WIDTH/PHASE, Snapshot A/B, VCAs, Master M/S | shown | absent | MISSING (no backing data), accepted |
| Export/estimate chip | — | absent in Music bar | 3451yi2 (separate task) |
| Docked name at top, ascending meter ramp | — | — | accepted Flexible deviations |

## Decisions
- Codex decision (N1): the tick is removed only inside mixer strip cards (`.mixer .mx-strip`). The shared Button keeps its tick elsewhere (e.g. the Arrange track headers and the insert bypass), because there width changes do not misalign a column of strips. The ring uses `--accent-fg`, which contrasts with the warn/ok/danger fills in every theme (the label text already uses it).
- Codex decision (assert): the solo-row offset check compares strips with the same button set, because bus/return strips have no R button.

## Follow-ups / deviations
- Re-review: planning/queue/3451yg1d-UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip-review2.md (already queued; not modified).
- For the manager/QA: music-light and combined-light/hc 1366 baselines have the same stray Media Player popup. The ~30 non-music 1366x768@100 visual differences need an owner of the harness/baseline set; the cause was not investigated here because it is out of this task's scope.
