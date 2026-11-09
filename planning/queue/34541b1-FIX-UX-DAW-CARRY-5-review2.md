# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-UX-DAW-CARRY-5-review2
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-DAW-CARRY-5-review2
Owns: src/renderer/src/ViewApp.tsx, src/renderer/src/components/music/{Mixer,PianoRoll,LowerPanel,MusicWorkspace}.tsx, src/renderer/src/components/PopOut.tsx, src/renderer/src/styles.css, docs/help/music/*, planning/app/checks/carry5*.mjs, planning/app/shots/carry5*, planning/reports/FIX-UX-DAW-CARRY-5-review2.md, planning/reports/fidelity/FIX-UX-DAW-CARRY-5-review2-*.png, planning/queue (one review file only)
Must-not-touch: src/main, src/shared (commands, viewIntentPolicy, chrome), native/, any baseline, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; focused tests covering touched files (detachedParity, dawSurfaces, dawReadability, a11yKeyboard, typographyScale, designCheck); harness carry5-music-popout.mjs, carry5-piano-popout.mjs, carry5-fix-shots.mjs (after npm run build)

# Goal
Fix the differences found by planning/reports/UIREVIEW-DAW-CARRY-5-review2.md (read it first, Table 1 and Table 2). Targets: planning/designs/concept/MixerV2.png (mixer strip row: Master directly after the last channel), MainV3.png, docs/spec/ux-guidelines.md.

## Platform fit
Reuses: shared pop-out header (ViewApp), Mixer strip layout, InfoTip/HelpButton, tokens. Registers: nothing new. Specialised: mixer pop-out wide layout only. Tests: harness probes below. New shared pattern: no.

## Checkpoints
1. **F2 (medium) — Master position in the mixer pop-out.** Region: the strip row of the Music mixer pop-out. Place Master directly after the last channel strip (same gap as between strips, as on MixerV2/MainV3); the free width goes to the right of Master. Keep Master visible (sticky right) only when the strips overflow and the row scrolls horizontally. Strips may keep the 132 px cap. Done when: harness probe in carry5-music-popout.mjs measures gap(last strip → Master) ≤ 12 px at 900x600 and 1280x800 with 5 strips, and Master is fully visible with 16+ strips at 900x600 (scroll); re-shoot carry5-fix-mixer-popout-{mirage,1280x800,125}.png, Read MixerV2.png and the shots, compare.
2. **N1 (low) — header button inset.** Undo/Redo/Dock back (all pop-outs, incl. timeline) get a 2–4 px vertical inset inside the header (token spacing), no clipped top border in Light. Done when: Light/HC shots show full button borders; header height unchanged or ≤ +4 px.
3. **N2 (low) — lone "?" in the piano pop-out toolbar.** Give the help button a visible meaning (tooltip/aria "Piano roll help") and place it at the end of the toolbar (or keep the label visible in a compact form). Docked piano roll unchanged. Done when: carry5-fix-piano-popout-mirage.png shows no orphan "?" at the toolbar start; harness checks the button's accessible name.
4. **N3 (low) — piano pop-out at 150 % UI scale.** The grid must stay the largest area: let the toolbar wrap without pushing the grid below ~10 rows (e.g. velocity lane shrinks to a minimum, status/disclosures scroll below), or keep ≥ 10 visible rows at 1100x560 @150 %. Done when: harness at 150 % reports grid rows ≥ 10 (or records why not, with the measured number) and the shot is re-taken.
5. **U9c (evidence) — keyboard/focus.** Add a keyboard walk to carry5-music-popout.mjs: Tab from the header through Undo/Redo/Dock back to the first strip's controls; the focus ring must be distinguishable from the active-M style (shoot a focused, non-muted M and a muted, unfocused M). Done when: probe passes and the shot is in planning/app/shots/carry5-fix-mixer-focus.png.
6. Help/docs: update docs/help/music/view-modes.md + images only if the visible layout changed (mixer-own-window.png). Side-by-side via `npm run fidelity:compose -- planning/designs/concept/MixerV2.png planning/app/shots/carry5-fix-mixer-popout-1280x800.png planning/reports/fidelity/FIX-UX-DAW-CARRY-5-review2-mixer-popout.png`.
7. Self-check (CURRENT-RULES "UI tasks"): Read the board PNGs and every re-taken shot yourself, difference table in planning/reports/FIX-UX-DAW-CARRY-5-review2.md (element | board | app | fixed/MISSING-with-reason). Full npm test + npm run build once before the last commit.
8. Queue the review: `planning/queue/34541b2-UIREVIEW-DAW-CARRY-5-review3.md` (copy the structure of the 34541b-UIREVIEW-DAW-CARRY-5-review2 task: Opus, independent, Owns report/fidelity/one queue file, previous findings = UIREVIEW-DAW-CARRY-5-review2.md). Then Status done, report, CODEX-LOG line.

Commit rule: one commit per validated checkpoint group, subject ends with `(<Agent>)`; new planning files with `git add -f`.

## Manager decisions (already made)
- Master sits after the last channel (MixerV2/MainV3); the earlier "Master pinned right" request (UIREVIEW-DAW-CARRY-5 F2) is superseded by UIREVIEW-DAW-CARRY-5-review2.
- The empty ~140 px right of Dock back in page captures is the native caption-button area (titleBarOverlay); do not fill it.
- Hidden editor-only controls stay hidden in pop-outs; the "i" hint stays.
- OS window title of pop-outs stays generic; only the in-window header carries the project name.
- Piano row height stays 20 px. F8 (keyboard colours, incl. Light inversion), F9 (tick ruler), F4 (legend column), U5 (per-panel dock command, needs src/shared) are out of scope.
- Two Dock back access points are allowed.
