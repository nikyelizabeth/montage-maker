## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) FIX-DAW-E7d-review cp1-cp4
Done: cp1, cp2, cp3, cp4
Next action: none; manager SIGNOFF from planning/app/shots/fix-daw-e7d-*.png
Failing: none
Files in progress (uncommitted): none of mine (pre-existing dirty planning files left as found)

# Task

Status: done
Output: see git log (FIX-DAW-E7d-review)
Model: opus
Agents: claude-opus
Id: FIX-DAW-E7d-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E7d
Owns: src/renderer/src/components/music/Mixer.tsx (strip automation mode button only), the track header automation button in src/renderer/src/components/music/Arrangement.tsx, src/renderer/src/components/music/AutomationLane.tsx, src/renderer/src/store (automation mode + recorder wiring), src/shared/music/automation*.ts, src/shared/commands.ts (registry entries), the DAW-E7d block in src/renderer/src/styles.css, docs/help/music (automation page + images), planning/app/checks/daw-e7d-automation.mjs, test/automation*.test.ts, planning/reports/UI-FEATURE-INVENTORY.md (rows); added by the review: `MenuList` in src/renderer/src/ui/Controls.tsx + its CSS rule (checked state / initial focus only), the automation lane rows in Arrangement.tsx (lane header + notice placement), planning/reports/FIX-DAW-E7d-review.md
Must-not-touch: stable 1.2.0, native/, project format version, baselines, planning/reports/fidelity/SIGNOFF.md

## Goal
Fix the differences found by UIREVIEW-DAW-E7d (planning/reports/UIREVIEW-DAW-E7d.md, read it first). Review-loop cap: no second UIREVIEW round; the manager signs off from this task's shots.

## Differences to fix
1. **HIGH: missing-plugin / slot-gone lane notice is off screen.** `AutomationLane.tsx` puts the notice at `right: 8` of a lane as wide as the whole timeline (x=2190 in a 1366 px window). The lane also keeps the full accent line, so an unapplied lane looks exactly like a playing one.
2. **MEDIUM: mode menu shows no current state.** `MenuList` (src/renderer/src/ui/Controls.tsx) sets `aria-checked` but draws no check mark, background or weight, and always puts focus on the first enabled item ("Off"), so the menu looks like Off is selected.
3. low (if cheap): lane line in the track colour (MainV3 draws "Vox volume automation" in the track's amber); keep diamonds/selection visible in all themes.
4. low (if cheap): lane header linked to its track (track-colour edge or indent like MainV3's sub-row).
5. low (if cheap): lanes of a strip in Off drawn muted (they are ignored for playback and Mix as WAV).
6. low (if cheap): slot menu "Automate dry/wet" shows the lane already exists (checked state, or "Show dry/wet lane" that scrolls to it) instead of a silent no-op.
7. low (if cheap): Ctrl K group of `music.automationMode` is "Edit"; a mixer/track group fits better if the organisation map has one (update the shortcut/inventory fixtures if the group changes).
Lows not done go to planning/queue-hold as one file `3570c1a2-POLISH-DAW-E7d-lows.md` (Status: queued) â€” not a new UIREVIEW.

## Checkpoints
1. Notice visible. Show the unapplied state where the user looks: in the lane header (short "Not played" text or warning icon with the full notice as tooltip/`title`, role=note) and/or pinned to the left of the visible lane area (sticky, inside the scroll viewport); draw the unapplied lane's line muted/dashed (token colour, not a raw one). Done when: `planning/app/checks/uireview-daw-e7d.mjs` (copy it into the daw-e7d check or extend daw-e7d-automation.mjs) shows the notice inside the window after Remove (`elementFromPoint` hits it or the header note is visible, `x < innerWidth`), and a shot of it is Read.
2. Menu checked state. `MenuList`: a check glyph (or equivalent shape, not colour alone) for `aria-checked="true"` items, and initial focus on the checked item when there is one (else the first enabled item). Library change, so every checkable menu benefits; existing menu tests stay green. Done when: the harness reports a visible check on the current mode and initial focus on it; `test/` for Controls/menus (grep MenuList) pass; shot of the open mode menu Read.
3. Lows 3-7 as far as cheap; record each as done or moved to queue-hold.
4. Evidence: re-shoot the mixer + lane (Touch) in all 7 themes at 1366x768 and the open mode menu + notice at 1366x768 and 150 %; Read the boards (MixerV2.png, MainV3.png) and every new shot; difference table in planning/reports/FIX-DAW-E7d-review.md (element | board | app | fixed / moved-with-reason). axe on mixer + arrangement: no new serious/critical. Done when: typecheck, the touched test files, full `npm test` (CSS/library change: manager rule 2026-11-10) and `npm run build` pass; help page docs/help/music/automation.md updated if the notice/menu look changes (real images via `npm run help:shot`).

## Manager decisions (made by UIREVIEW-DAW-E7d, claude-opus)
- The notice must be visible without scrolling the timeline; the exact form (header note vs sticky lane note) is the builder's choice, recorded in DESIGN-DECISIONS.
- The menu fix belongs in the shared `MenuList`, not a one-off in the automation button.
- Pre-existing mixer axe issues (label-content-name-mismatch on plugin chips / clip indicator, listitem) are not part of this task.
- One fix round only; remaining lows go to queue-hold.

## Commit rule
One commit per checkpoint on develop, subject ending `(claude-opus)`; report planning/reports/FIX-DAW-E7d-review.md + CODEX-LOG line; `git add -f` for new planning files.
