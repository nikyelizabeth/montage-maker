# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-CARRY-5-review3
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UX-DAW-CARRY-5-review2
Owns: planning/reports/UIREVIEW-DAW-CARRY-5-review3.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this fix; review it strictly and independently. Screens: the Music mixer in its own window, the Piano roll in its own window, the timeline pop-out header (shared), and the docked places that say "shown in a separate window" with Dock back (Music Studio, 1366x768), after FIX-UX-DAW-CARRY-5-review2.
Targets: there is no board for pop-out windows; judge against planning/designs/concept/MixerV2.png (mixer strips: Master directly after the last channel) and MainV3.png (docked mixer right, MIDI Editor lower panel), plus docs/spec/ux-guidelines.md. Previous findings: planning/reports/UIREVIEW-DAW-CARRY-5-review2.md (F1-F11, N1-N4, U1-U10). Builder report: planning/reports/FIX-UX-DAW-CARRY-5-review2.md (difference table, deviations).
Evidence (all in planning/app/shots/): carry5-music-mixer-popout.png, carry5-editor-mixer-detached-1366.png, carry5-piano-popout.png, carry5-editor-piano-detached-1366.png, carry5-fix-mixer-popout-{mirage,light,hc,125,150,1280x800,16strips}.png, carry5-fix-mixer-focus.png, carry5-fix-piano-popout-{mirage,light,hc,125,150,1100x800}.png, carry5-fix-editor-detached-{mirage,light,hc,125,150}-1366.png, carry5-fix-timeline-popout.png; side-by-side planning/reports/fidelity/FIX-UX-DAW-CARRY-5-review2-mixer-popout.png. Re-take with `node planning/app/checks/carry5-fix-shots.mjs` and `node planning/app/checks/carry5-music-popout.mjs` (after `npm run build`) if a shot is missing or stale.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond the boards, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; control in the wrong priority tier; unclear labels/icons/tooltips (the piano "?" now at the end of the toolbar); next step obvious; clutter vs wasted space (mixer pop-out with few strips: free width now right of Master; 16 strips: row scrolls, Master visible); small-window and 125-150 % usability (piano pop-out keeps >= 10 rows, the window scrolls for the velocity lane/lists); keyboard/focus (Tab walk header → mixer row → strips; focus outline vs lit M).

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot listed above yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row; honest UI; tokens/typography; taskbar-safe windows).
2. Write planning/reports/UIREVIEW-DAW-CARRY-5-review3.md: verdict PASS or FAIL, then table 1: element | board | app | difference | severity (high/medium/low), with one row per previous finding (F2, N1-N4, F4, F8, F9, U5, U9b, U9c: fixed / still open / regressed) plus any new difference; table 2: UX check. List MISSING items with their stated reason separately. Done when: the report exists with both tables and a verdict.
3. If any high or medium difference: write ONE fix task `planning/queue/34541b3-FIX-UX-DAW-CARRY-5-review3.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/ViewApp.tsx, src/renderer/src/components/music/{Mixer,PianoRoll,LowerPanel,MusicWorkspace}.tsx, src/renderer/src/components/PopOut.tsx, src/renderer/src/styles.css, docs/help/music/*, planning/app/checks/carry5*.mjs, planning/app/shots/carry5*; Depends: UIREVIEW-DAW-CARRY-5-review3) listing every difference with the region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `34541b4-UIREVIEW-DAW-CARRY-5-review4` must follow it (copy this file's structure). Then set Status: done. Done when: the fix file exists (or the verdict is PASS).
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f), subject ends with `(<Agent>)`; CODEX-LOG line.

## Manager decisions (already made)
- Master sits directly after the last channel (MixerV2/MainV3); free width goes right of Master; Master stays visible at the right only when the strip row overflows and scrolls. The earlier "Master pinned right" request is superseded.
- The empty ~140 px right of Dock back in page captures is the native caption-button area (titleBarOverlay); do not fill it.
- Hidden editor-only controls (record arm, recorder/metronome/tuner, freeze/bounce, sampler) stay hidden in pop-outs; only the "i" hint exists.
- Two Dock back access points (pop-out header + docked place) are allowed (same action).
- The OS window title of pop-outs stays generic; only the in-window header carries the project name.
- Piano-roll row height (20 px) is unchanged. F8 (keyboard colours incl. Light inversion), F9 (tick ruler), F4 (legend column), U5 (per-panel dock command, needs src/shared), N4 (main-window transport wrap at 150 %) are out of scope.
- MixerV2 features outside DAW-CARRY-5 (bus/VCA chips, snapshots, loudness) are not in scope.
