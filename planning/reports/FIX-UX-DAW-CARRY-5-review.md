# FIX-UX-DAW-CARRY-5-review — Music mixer / Piano roll pop-outs and docked placeholders

Agent: claude-opus
Date: 2026-11-09
Result: done
Commits: 7fa48bc9 (CP1-6), final commit (CP7-8: scale fix, evidence, help, report)

Journey status: Music journey (pop-out stage) still complete and now better: open from Window menu → edit in the pop-out → **undo/redo in the pop-out itself** (new) or in the editor → Dock back from either window. No regression in the docked mixer/piano roll; the timeline pop-out keeps Undo/Redo/Dock back.

## What and why (touched modules)
- `src/renderer/src/ViewApp.tsx` (shared pop-out header): one title `<Panel> — <project>` plus the studio bar's `• Unsaved` mark (F1/U1); the title takes the free width so Undo/Redo/Dock back sit flush right; Undo/Redo now also in the Music mixer and Piano roll pop-outs (U3). They call the existing `viewUndo`/`viewRedo` (intent `undo`/`redo`, already allowed for music panels by `shared/viewIntentPolicy`; no IPC/allowlist change).
- `src/renderer/src/styles.css`: header title style (sentence case, token sizes); mixer pop-out strips widen (`flex: 1 1 92px`, cap 132 px) with Master pinned right (F2); board takes the height so faders grow (F3); active M = solid accent like the track header M (F5, docked mixer too); piano pop-out = flex column, grid takes the leftover height (F7), toolbar's second "Piano roll" label visually hidden but kept for screen readers (U2); slim 168 px docked placeholder (F10); **`.view-window` height `100%` instead of `100vh`** — found while taking the 125/150 % shots: the UI scale is a root `zoom` that multiplies `vh`, so every pop-out (timeline too) overflowed its window at 125-200 %.
- `components/music/Mixer.tsx`: shared `InfoTip` "i" in the pop-out's view row: "Record arm, the recorder, metronome and tuner are in the main window's mixer." (U4, help-text rule); MIDI pending strip says "in the piano roll" (no "below") in the pop-out.
- `components/music/PianoRoll.tsx`: "1 note selected · 1 note total" plural (U7).
- `components/music/MusicWorkspace.tsx`: while the mixer is detached the dock is a slim placeholder without resize handle; the saved dock width is untouched and returns with Dock back (F10).
- Not touched: src/main, viewIntentPolicy, IPC, baselines, SIGNOFF.

## Checks (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- Focused tests: 11 files (musicAvailability, detachedParity, a11yKeyboard, typographyScale, appearance, accessibility, dawSurfaces, dawReadability, unitLabels, theme, transportBarClass) `ℹ tests 83 … ℹ pass 83 ℹ fail 0`; designCheck 3/3; `npm run design:check`: `OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)`.
- Harness (after `npm run build`):
  - `carry5-music-popout.mjs` **23/23**. History: 20/22 (my arrangement-width probe measured scroll width; fixed), 22/23 and 23/23 and 22/23 (the pop-out Undo/Redo step read `getSession()`, which follows the autosave and lags) — the check now polls the editor's live track-header M; 23/23 on all 3 runs since, the last on the final build.
  - `carry5-piano-popout.mjs` **19/19** (header, single label, grid fills height with 0 px band, singular status, pop-out Undo removes the note, Redo restores it, allowlist refusal unchanged, editor Undo, Dock back).
  - new `carry5-fix-shots.mjs` **21/21** (3 themes × both pop-outs + editor placeholders, 125 % and 150 %, mixer 1280x800, piano 1100x800, timeline pop-out header).
- Full `npm test`: all pass except **1 pre-existing failure**: `✖ controls: the scan counts raw controls outside ui/ … AssertionError: src/renderer/src/components/music/RenderMixDialog.tsx: 6 raw controls, allowed 4` (test/ui/qaUi.test.ts:100; from baa62900, already recorded in the DAW-CARRY-5 report; this task added no raw control).
- `npm run build`: OK (electron-vite, renderer 573 modules).

## Images read and compared (boards + app)
Boards: planning/designs/concept/MixerV2.png, MainV3.png. App: every shot below was opened and inspected.
Shots (planning/app/shots/): carry5-music-mixer-popout.png, carry5-editor-mixer-detached-1366.png, carry5-piano-popout.png, carry5-editor-piano-detached-1366.png, carry5-fix-mixer-popout-{mirage,light,hc,125,150,1280x800}.png, carry5-fix-piano-popout-{mirage,light,hc,125,150,1100x800}.png, carry5-fix-editor-detached-{mirage,light,hc,125,150}-1366.png, carry5-fix-timeline-popout.png.
Side-by-sides: planning/reports/fidelity/FIX-UX-DAW-CARRY-5-review-mixer-popout.png (MixerV2 | pop-out 1280x800), FIX-UX-DAW-CARRY-5-review-editor-detached.png (MainV3 | editor with both panels detached).
Help images refreshed: docs/help/music/images/mixer-own-window.png, piano-roll-own-window.png (+ text in view-modes.md and piano-roll.md).

## Difference table (element | board | app | fixed / MISSING-with-reason)
| # | Element | Board / target | App now | Status |
|---|---|---|---|---|
| F1 | Pop-out header layout | primary action flush right | Undo, Redo, Dock back flush with the header's content edge (gap 0 px, harness, all themes/scales); the strip right of it is the native min/max/close area (window-controls overlay; `capturePage` does not draw it, so the shot shows it empty) | fixed |
| U1 | Header title | one clear title + unsaved mark like the studio bar | "Music mixer — Untitled • Unsaved" / "Piano roll — …" / "Timeline — …" | fixed; OS window title stays generic by design (main, S1 title audit: no project names in OS titles) — recorded as decision |
| U2 | Duplicate "PIANO ROLL" label | one label | toolbar label visually hidden in the pop-out (still the section's accessible name) | fixed |
| U3 | Undo/Redo in music pop-outs | same as timeline pop-out | Undo/Redo buttons, tooltips name the step; harness proves undo + redo reach the editor's one history | fixed |
| F2 | Mixer width use | MixerV2: strips side by side, Master at the right end | strips widen to 132 px, Master pinned at the right edge (gap 8 px) at 900x600 and 1280x800; with only 5 strips a gap remains between the last strip and Master at 1280 | fixed (gap at wide windows is inherent with few strips; MixerV2 also ends the row before the window edge) |
| F3 | Fader height | faders take most of the strip | 900x600: fader 188 px / 40 % (rows above are inserts/sends/pan, as on MixerV2); 1280x800: 388 px / 58 %; at 125/150 % the mixer scrolls instead of clipping the dB/M/S rows | fixed |
| F4 | Row legend column in the pop-out | MainV3 docked legend | not added (optional low) | MISSING: optional low; the pop-out uses the per-strip captions; adding the docked RowLabels to the wide layout needs its own alignment work |
| F5 | Active M | solid "on" fill | solid accent fill = track header M (`rgb(255, 79, 154)` both, harness); also in the docked mixer | fixed |
| F6 | Padlock button | — | already had aria-label + title ("Lock this strip against accidental changes"); unchanged | no change needed |
| F7 | Piano grid height | grid fills the panel | grid takes the leftover height, 0 px empty band (1100x560: 297 px ≈ 14 rows; 1100x800: 537 px, 26 rows ≥ 2 octaves) | fixed; "≥ 2 octaves at 1100x560" not reachable with the 20 px row height (needs ~480 px of grid in a 560 px window) — row height unchanged (decision) |
| U7 | "1 notes" | correct plural | "1 note selected · 1 note total" | fixed |
| F8 | Piano keyboard colours | black keys black | unchanged | MISSING: out of scope (manager decision) |
| F9 | Tick ruler | bar numbers | unchanged | MISSING: out of scope (manager decision) |
| F10 | Docked mixer while detached | dock = mixer | 168 px slim placeholder, arrangement 940 → 1198 px; Dock back restores 420 px / 940 px (harness) | fixed |
| F11 | Docked piano placeholder | — | unchanged (was pass) | pass |
| U4 | Hint for hidden controls | — | "i" InfoTip in the mixer pop-out view row | fixed |
| U5 | Dock-one-panel command / shortcut | — | not added | MISSING: low, needs a command-registry entry (out of this task's Owns: src/shared/commands.ts) |
| U9 | Small-window / scale evidence | — | 125 %, 150 % shots + checks; found and fixed the `100vh` overflow | fixed |
| new | Pop-out at 125/150 % | window content fits | before: whole pop-out overflowed (100vh × zoom); now fits, mixer scrolls vertically when needed | fixed |
| new | MIDI pending strip text in pop-out | — | "Edit MIDI notes in the piano roll." (no "below" in its own window) | fixed |

Re-shot and compared again after each fix (the 150 % clipping found on the first pass was fixed and re-shot; second pass clean).

## Codex decisions
- OS window title not synced with the project name: main keeps pop-out titles generic (no project/file names, S1 title audit) and src/main is must-not-touch; the in-window header carries the name.
- Piano row height stays 20 px (behaviour change otherwise); the grid now fills whatever height the window has.
- Master pinned right (margin-left: auto) rather than resizing the window to the strips (window sizing lives in src/main).

## Deviations
- CP1-6 landed in one commit (7fa48bc9) instead of one per checkpoint: the checkpoints share styles.css and the shared header, and were validated together by the same harness run.
- Window-size checks use `window.resizeTo` on the real pop-out windows; the 125/150 % shots use the app's own UI-scale mechanism (root `zoom`, same as `appearance.ts`), not OS display scaling.

## Follow-ups
- Review `planning/queue/34541b-UIREVIEW-DAW-CARRY-5-review2.md` queued (Opus, independent).
- Low, not queued: F4 legend column in the pop-out, U5 per-panel dock-back command, header right inset at 125-200 % is 25-50 % wider than the caption buttons (env()/vw are zoomed; safe, no overlap; affects the main window header the same way).
