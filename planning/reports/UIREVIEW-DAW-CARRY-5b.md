# UIREVIEW-DAW-CARRY-5b — Arrangement pop-out, Detached placeholder, shared music selection, lock

Agent: claude-opus
Date: 2026-11-09
Result: done
Verdict: **FAIL** (0 high, 3 medium, 9 low). Fix task queued: `planning/queue/3454b1a-FIX-UX-DAW-CARRY-5b-review.md`, then review `3454b1b-UIREVIEW-DAW-CARRY-5b-review2.md`.

Journey status: Music pop-out journey (Window › Arrangement in its own window → edit clips → Undo in either window → Dock back) complete per the builder's harness (carry5-arrangement-popout 20/20, carry5-music-selection 10/10, carry5-music-lock 12/12, carry5-music-layouts 12/12 — quoted from planning/reports/DAW-CARRY-5b.md; this read-only review did not re-run them). No regression of a passing journey stage seen in the shots.

## Images read (all opened and inspected)
- Board: `planning/designs/concept/MainV3.png` (arrangement region, lower editor panel, mixer dock).
- Signed conventions: `planning/reports/UIREVIEW-DAW-CARRY-5-review3.md` (pop-out header Undo/Redo/Dock back, docked "shown in a separate window" placeholder).
- App: `planning/app/shots/carry5-arrangement-popout.png`, `carry5-editor-arrangement-detached-1366.png`, `carry5-selection-editor-inspector-1366.png`, `carry5-selection-piano-popout.png`, `carry5-music-locked-1366.png`, `docs/help/music/images/arrangement-own-window.png` (identical to the pop-out shot).
- Side-by-side: `planning/reports/fidelity/UIREVIEW-DAW-CARRY-5b-arrangement-popout.png` (MainV3 | arrangement pop-out), made with `npm run fidelity:compose` ("wrote … (3669x900)").

Missing evidence (not taken, reason): Light/HC themes, 125/150 % scale and a 1280x800 arrangement pop-out. `planning/app/checks/carry5-arrangement-popout.mjs` only shoots `carry5-editor-arrangement-detached-1366.png` (grep `shot(` lines 96, 123) — re-running it cannot produce these, and adding a shot step means editing planning/app/checks, which is outside this review's Owns. Reviewer decision: moved into the fix task (M3) instead of building them here.

## Table 1 — fidelity (element | board | app | difference | severity)

| # | Element | Board (MainV3) | App | Difference | Severity |
|---|---|---|---|---|---|
| F1 | Pop-out header | (signed convention) title left, Undo/Redo/Dock back | "Arrangement — Untitled • Unsaved", Undo / Redo (disabled) / Dock back, inset | matches signed piano/mixer pop-out header | pass |
| F2 | Toolbar | "Tracks Height S M L Focus" | TRACKS Height S M L More | same component as docked; Focus lives in More | pass |
| F3 | Overview + ruler | overview strip, section ribbon (Intro/Verse…), bar numbers | Overview / Follow buttons, overview strip, bar ruler 1–12 | section ribbon absent because the test song has no sections (builder note); same as docked | pass |
| F4 | Clips / playhead | coloured waveform clips, pink playhead | blue waveform clip split into two pieces, pink playhead with head | matches | pass |
| F5 | Track header | R M S FX + dB + level meter | M S dB + "↕" height | R hidden by manager decision; FX/meter are docked-arrangement gaps (music fidelity tasks), not pop-out specific | low (out of scope) |
| F6 | "1.1" label above track headers | none | "1.1" in the ruler corner, no label | unexplained number (position readout?) with no tooltip in the shot; also in docked arrangement | low |
| F7 | Pop-out empty area | arrangement fills to bottom panel | 4 tracks then ~50 px empty band above the scrollbar | normal for a 4-track song | pass |
| F8 | Docked placeholder (Detached) | arrangement region | "The arrangement is shown in a separate window." + Dock back in a ~75 px band; MIDI Editor tabs below get the rest | matches the signed mixer/piano placeholder convention | pass |
| F9 | Inspector (Clip tab) padding | lower panel content inset from the panel edge (MainV3 "MIDI Editor" row starts ~8 px in) | "MIDI notes" title and the "Search midi notes properties…" field start at x=0, flush with the panel's left edge; tabs above (MIDI Editor…) are inset | missing panel inset (token spacing) — looks broken next to the inset tabs | **medium** |
| F10 | Inspector shows the pop-out's note selection | — (CP3 goal: selected note visible in the editor Inspector) | at 1366x768 only the section header "MIDI notes — Tick, duration, pitch and velocity" is visible; the selected note row ("1 selected", pitch 60 — harness) is below the fold, no count in the visible header | the screen's purpose is not visible without scrolling; header gives no selection count | **medium** |
| F11 | Inspector search placeholder | — | "Search midi notes properties…" (lower-case "midi", "notes properties") | label wording | low |
| F12 | Piano pop-out selection | — | C4 note selected (blue with outline), C4 key highlighted pink, velocity bar pink, "1 note selected · 1 note total" | clear | pass |
| F13 | Lock screen after lock | Login board (signed) | profile card + Unlock Tester PIN pad, no pop-out windows, no path/title leak | pass (footer "Version 1.6.8" = package version not yet bumped, not this task) | pass |

## Table 2 — UX check (owner philosophy 2026-11-08)

| # | Check | Finding | Severity |
|---|---|---|---|
| X1 | Duplicate controls | Dock back in pop-out header + docked placeholder: same action, allowed (signed convention). None else. | pass |
| X2 | Look-alike buttons, different behaviour | Pop-out Undo/Redo = editor history (builder harness). Overview/Follow look like the S/M/L buttons but smaller; consistent with docked. | pass |
| X3 | Priority tier | Primary: clips, playhead, Dock back; Secondary: Height, Overview/Follow, zoom −/+; Advanced: More. Appropriate. | pass |
| X4 | Unclear labels/icons/tooltips | "↕" track-height button and "1.1" corner label have no visible label; tooltips not evidenced in shots | low |
| X5 | Command registry / Ctrl K / menu | `window.popOutArrangement` in src/shared/commands.ts:168 (needs unlocked + music-studio), Window menu (menuModel.ts:192), menuItems.ts:86 → Ctrl K searchable. No shortcut (same as the other pop-outs). | pass |
| X6 | Next step obvious (Dock back) | Dock back visible in both places. No "Show arrangement window" (bring to front) in the placeholder when the pop-out is behind another window; per-panel Dock back command still only `window.dockAll` (U5 from review3, out of scope) | low |
| X7 | Clutter vs wasted space | Placeholder band is compact (good). Pop-out: no position/time readout while the playhead follows the editor; acceptable (transport stays in main window by design) | low |
| X8 | 1366x768 usability | Detached layout fine. Inspector: see F10 — key info below the fold | medium (= F10) |
| X9 | Keyboard / focus | No focus evidence for the arrangement pop-out (Tab order header → toolbar → lanes) | low (untested) |
| X10 | Honest UI | Record arm and file drop absent in the pop-out (manager decision); no dead controls seen. Disabled Redo correctly greyed. | pass |
| X11 | Taskbar-safe | Placement uses the shared windowPlacement (ARRANGE_ORDER includes arrangement); not visible in shots | low (untested here) |
| X12 | Naming / menu row | Main window: menu row File Edit View Media AI Tools Window Help present; tabs Video / Music / Music Video | pass |

## Builder deviations accepted (Flexible tier, recorded)
- Record arm, inputs, file drop hidden in music pop-outs (editor-only IPC) — manager decision.
- Level meters flat in pop-outs for 1.6.9 — CP6 decision, help text says so.
- Linked video / chords / lyrics lanes not in the pop-out — Music Video lanes, not popped out (manager decision).

## Medium findings → fix task 3454b1a
- **M1 (F9)** Inspector Clip-tab content has no left inset.
- **M2 (F10/X8)** Selected note not visible in the Inspector at 1366x768 without scrolling; header shows no count.
- **M3** Missing evidence: arrangement pop-out and detached placeholder in Light, HC, 125 %, 150 % and a 1280x800 pop-out.

## Reviewer decisions
- Did not run hw.ps1 / `npm run build`: the named script cannot take the missing theme/scale shots, and extending it is outside this task's Owns (planning/app/checks). Moved to M3.
- Lows are not queued separately; they are listed in the fix task as optional so the next builder can take cheap ones (F6/X4 tooltips).
