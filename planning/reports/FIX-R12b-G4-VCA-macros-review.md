# FIX-R12b-G4-VCA-macros-review: VCA settings panel surface, VCA strip at 1366x768, harness evidence + keyboard walk

Agent: claude-opus
Result: done

Re-promotion note (2026-11-21, claude-opus): the runner promoted this task again after it was finished. Checked: b93fc0efb is an ancestor of HEAD; the `.mm-details-menu-panel > .mx-vca-tools` surface rules are in components/music/mixer.css:51-62; final review 5e9882b3d PASS; leftover polish sits in queue-hold/3712c1bc (review cap reached). Re-ran `node --import ./test/ts-hooks.mjs --test test/vca.test.ts test/vcaMacros.test.ts test/vcaLaneMacroRange.test.ts`: tests 18, pass 18, fail 0. No code change, no new queue file.

Journey status: Music → mixer → VCA (add, members, fader, Spill, Fold, export) passes in the real app at 1366x768 and 1440x900 (harness mixer-vca passAll at both sizes). No passing journey stage regressed: full suite 5412 tests, 5404 pass, 0 fail, 8 skipped.

## What and why
Fixes for the high and medium findings in planning/reports/UIREVIEW-R12b-G4-VCA-macros.md (#1 to #5).

Touched modules: `components/music/mixerVca.tsx`, `components/music/mixer.css` (mixer UI, renderer only). `styles.css` was not touched. No shared/automation/model change.

1. **Panel surface (#1, #3).** Root cause: when the menu is open, DetailsMenu portals the panel to `<body>`. That puts it outside `.mixer`, so the panel got no surface and none of its `.mixer .mx-vca-tools` layout. The fix is a new rule, `.mm-details-menu-panel > .mx-vca-tools` (plus the docked in-tree `[open]` case), in mixer.css. It gives the panel the same surface as the other strip ⋯ panels: `--surface-mixer` background, 1px `--border`, 6px radius, 6px padding. It is a 220px column, left-aligned, with `max-width` kept inside the window. The "Controlled by" select is full panel width. Fold to faders sits in its own row (`.mx-vca-fold`). When it is disabled, the short visible reason "Nothing to fold" sits next to it, and the title still has the full reason.
2. **VCA strip at 1366x768 with Activity open (#2).** The docked board is a size container (`container: mx-board / size`, only under `.music-dock > .mixer.docked`). VCA and macro strips take the visible board height (`100cqh - --mx-sb`, the scrollbar room the mixer already measures), and their fader shrinks (min 36px). When the board is under 220px, the small "VCA" caption is hidden. The dashed edge, the name and the aria label still say VCA. The VCA dB readout stays on one line (xs) in the docked mixer. At 1440x900 the strip fills the board as before.
3. **Evidence + keyboard (#4, #5).** In `planning/app/checks/mixer-vca.mjs`, `openMenu` now waits until the details is open and the portaled panel is placed (visibility visible) before each theme shot. New checks cover the panel (opaque background, 1px border, inside the window, Fold in its own row, in all 7 themes) and the strip fit (dB/M/S/Spill/⋯ inside the visible board with Activity open). A keyboard walk uses real DevTools key presses: Tab moves fader → M → S → Spill → ⋯ with a focus ring, ArrowUp/Down move the fader, Enter on ⋯ opens the panel and Esc closes it with focus back on ⋯, and Enter on Spill then Esc ends Spill.
4. Help: docs/help/music/mixer-vca.md now covers "Nothing to fold", Enter/Esc on ⋯ and the short-dock behaviour. Offline help is regenerated (`npm run help:offline:gen`: 111 pages).

## Commits
See the CODEX-LOG line (one commit for this task).

## Tests (real output)
- `npm run typecheck`: clean (no output from tsc).
- `node --import ./test/ts-hooks.mjs --test test/vca.test.ts test/vcaMacros.test.ts`: `tests 15, pass 15, fail 0`.
- `npm test` (full, CSS rule): `tests 5412, pass 5404, fail 0, cancelled 0, skipped 8`.
- `npm run build`: ok (electron-vite, renderer built in 8.85s).
- Harness `planning/hw.ps1 check planning/app/checks/mixer-vca.mjs 1366x768`: `passAll`. Key lines:
  - `PASS menu panel open for the shot in every theme {"mirage":true,"studio":true,"hardware":true,"light":true,"gray":true,"pink":true,"hc":true}`
  - `PASS menu panel opaque, bordered, inside the window, Fold on its own row (every theme)` (mirage rgb(23,26,33), light rgb(255,255,255), width 220)
  - `PASS VCA dB, M, S, Spill, ⋯ inside the visible docked board (Activity open) {"board":147,"fader":36,...,"all":true}` (before the fix: `spill:false, menu:false`)
  - `PASS Tab reaches VCA fader / M / S / Spill / ⋯ with a visible focus ring` (5 lines)
  - `PASS ArrowUp / ArrowDown move the VCA fader {"v0":0.75,"v1":0.7583,"v2":0.7362}`
  - `PASS Enter on ⋯ opens the VCA panel`, `PASS Esc closes the panel and focus returns to ⋯ {"closed":true,"focusOnMenu":true}`, `PASS Enter on Spill spills, Esc ends Spill`
- Same check at `1440x900`: `passAll`, and every step above passes (`board 279, fader 144`).

## Shots read (planning/app/shots/)
Board: planning/designs/concept/MixerV2.png. App: mixer-vca-menu-mirage-1366x768, mixer-vca-menu-light-1366x768, mixer-vca-menu-hc-1440x900, mixer-vca-menu-pink-1440x900, mixer-vca-strip-mirage-1366x768, mixer-vca-strip-hc-1366x768, mixer-vca-strip-mirage-1440x900. All 7 themes x 2 sizes were re-shot (28 menu/strip PNGs + spill). The rest were checked by the harness's per-theme panel probe, not opened.

## Difference table
| Element | Board (MixerV2) | App before | App now | Status |
|---|---|---|---|---|
| VCA settings panel (⋯ open) | n/a; house style = opaque strip ⋯ popover | transparent, text over Left/Right strips, select out to window edge | opaque `--surface-mixer` panel, 1px border, 220px, left-aligned, select at panel width; light/pink/hc/mirage readable | fixed |
| Fold to faders (disabled) | n/a | greyed text over Mute/Solo checkboxes | its own row under Passes on, with "Nothing to fold" beside it | fixed |
| VCA dB / M / S / Spill / ⋯ at 1366x768, Activity open | n/a | M/S/Spill/⋯ cut below the board | all visible (fader 36px, board 147px) | fixed |
| Light 1366 menu evidence | — | only the tooltip | panel open in every theme (probe true x7) | fixed |
| Keyboard walk | — | untested | Tab/arrows/Enter/Esc all pass at both sizes | fixed |
| VCA dB readout | `-5.6` one line | "-13.9 / dB" on two lines | one line in the docked mixer ("-13.9 dB", xs) | fixed (docked); full-mixer wrap stays in 3712ca cp3 |
| "VCA" caption under the name | board has no caption (bottom VCA row) | shown | hidden only when the board is under 220px | intentional (space) |
| VCA placement | bottom VCA row + VCAs tab | dashed strip before Master | unchanged | accepted Flexible deviation (manager decision) |
| Panel position at 1366x768 | n/a | — | opens above ⋯ and covers the Activity edge, because there is no room below. Inside the window; placement comes from the shared DetailsMenu | remaining (low): shared placement, out of Owns |
| Track strips' dB/Read/M/S at 1366x768, Activity open | n/a | below the board (scroll) | unchanged (inserts, sends and pan don't fit in 147px; the board still scrolls) | remaining (low): not in done-when |
| ⋯ focus tooltip in 1440 menu shots | — | — | the ⋯ title tooltip shows under the panel (focus stays on ⋯) | harness artefact |

## Deviations / decisions
- Codex decision (safest): track strips at 1366 keep the scrolling board. Squeezing their inserts, sends and pan into 147px would hide data. The done-when covers the VCA controls only.
- Codex decision: the "VCA" caption is hidden only when the board is shorter than 220px. That keeps the strip's primary controls in view without a fader shorter than 36px.
- The follow-up review was parked by its own task as `planning/queue-hold/3712c1bb-UIREVIEW-R12b-G4-VCA-macros-fix.md`. **Manager: move it back to planning/queue** now that this fix has its report and commit. This is the last review round.

## Dirty on entry (not mine, not committed)
docs/MAP.md and many planning/ files (AGENT-PROMPT, CODEX-LOG-C, CODEX-TASK-C, CURRENT-RULES, MANAGER-DECISIONS, other checks and shots) were dirty on entry and left uncommitted.
