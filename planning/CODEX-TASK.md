## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) FIX-UX-DAW-CARRY-5-review CP7-8 (after 7fa48bc9 CP1-6)
Done: CP1-CP8 (header, pop-out Undo/Redo, mixer layout + solid M, piano grid + plural, slim placeholder, hint, evidence in 3 themes / 125-150 % / larger sizes + help, checks)
Next action: none; task done. Review 34541b-UIREVIEW-DAW-CARRY-5-review2 queued.
Failing: test/ui/qaUi.test.ts "controls" (pre-existing, RenderMixDialog.tsx 6 raw controls > 4, from baa62900; not this task)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UX-DAW-CARRY-5-review
Release: 1.6.9
Lane: A
Size: medium
Depends: UIREVIEW-DAW-CARRY-5
Owns: src/renderer/src/ViewApp.tsx, src/renderer/src/components/music/{Mixer,PianoRoll,LowerPanel,MusicWorkspace}.tsx, src/renderer/src/components/PopOut.tsx, src/renderer/src/styles.css, docs/help/music/*, planning/app/checks/carry5*.mjs, planning/app/shots/carry5*, planning/reports/FIX-UX-DAW-CARRY-5-review.md, planning/reports/fidelity (this task's images)
Must-not-touch: src/main/, src/shared/viewIntentPolicy.ts, native/, any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the medium (and cheap low) findings of planning/reports/UIREVIEW-DAW-CARRY-5.md for the Music mixer and Piano roll in their own windows and their docked placeholders (Music Studio, 1366x768). Targets: planning/designs/concept/MixerV2.png (strips), MainV3.png (docked mixer, MIDI Editor lower panel), docs/spec/ux-guidelines.md. No product behaviour change beyond what is listed; do not change the intent allowlist or IPC.

## Platform fit
- Reuses: shared `view-head` pop-out header (ViewApp), existing `viewUndo`/`viewRedo`, Mixer/PianoRoll components, design tokens.
- Registers: nothing new required (window.popOutMusicMixer / window.popOutPianoRoll already in the registry).
- Specialised: none.
- Tests: carry5-music-popout.mjs / carry5-piano-popout.mjs harness (extend), typecheck, focused tests for touched files.
- New shared pattern? No (header fix applies to the existing shared pop-out header; keep the timeline pop-out unchanged in function).

## Checkpoints
1. Pop-out header (F1, U1, U2): Dock back flush right in every pop-out (timeline pop-out keeps Undo/Redo); one title "<Panel> â€” <project name>" with the â€¢ Unsaved mark as in the studio bar; no second "PIANO ROLL" label in the piano pop-out toolbar. Done when: re-shot carry5-music-mixer-popout.png and carry5-piano-popout.png show Dock back at the right edge and one title; timeline pop-out shot (existing check) unchanged except alignment.
2. Undo/Redo in music pop-outs (U3): show the same Undo/Redo buttons as the timeline pop-out, using the music-scoped undo the editor already accepts from music panels. Done when: harness edits in the pop-out, presses the pop-out's Undo, and the editor state reverts (assert in carry5-*-popout.mjs).
3. Mixer pop-out layout (F2, F3, F5): strips fill the width (Master pinned right like MixerV2) or the window opens sized to the strips; fader/meter zone grows with window height; active M/S use the token "on" fill (solid, same as the track header M), distinct from the focus ring. Done when: re-shot pop-out at 900x600 and 1280x800 has no empty right third, faders take most of the strip height, a muted strip's M is solid.
4. Piano pop-out grid (F7, U7): note grid takes the remaining window height (velocity lane, status and disclosures below it stay compact); fix "1 notes" plural. Done when: re-shot at 1100x560 shows â‰¥ 2 octaves of rows and no empty band at the bottom.
5. Docked mixer placeholder (F10): while the mixer is detached, the right dock shrinks to a slim placeholder (sentence + Dock back) and the arrangement gets the width back; width restores on Dock back. Done when: re-shot carry5-editor-mixer-detached-1366.png shows the arrangement wider and the dock restored after Dock back (harness asserts widths).
6. Hint for hidden controls (U4, low): one short tooltip or "?" popover line in the mixer pop-out saying record arm / recorder / metronome / tuner are in the main window (help-text rule: no paragraph). Optional cheap lows: F4 legend column in the pop-out, F6 padlock tooltip.
7. Evidence: shots in Mirage (dark), Light and High contrast, and at 125 % and 150 % scale for both pop-outs and both docked placeholders (adapt copies of carry5-*.mjs). Read each board PNG AND each new app shot yourself, write the difference table (element | board | app | fixed / MISSING-with-reason) in the report, fix in-scope differences, re-shoot, compare again. Update docs/help/music pop-out section + image if the look changed.
8. Typecheck + focused tests + both carry5 harness checks pass (quote real output). Full npm test + build before the last commit.

## Manager decisions (already made by the reviewer)
- Hidden editor-only controls stay hidden in pop-outs (DAW-CARRY-5 decision, editor-only audio IPC); only a hint is added.
- Two Dock back access points (pop-out header + docked place) are allowed (same action).
- MixerV2 features outside DAW-CARRY-5 (bus/VCA chips, snapshots, loudness) are not in scope.
- Pre-existing piano-roll keyboard colours (F8) and tick ruler (F9) are low and not in scope unless trivial.

## Commit rule
One commit per checkpoint, subject ends with `(<Agent>)`; report planning/reports/FIX-UX-DAW-CARRY-5-review.md; set Status done; CODEX-LOG line.

## Review after this task
A new independent review `planning/queue/34541b-UIREVIEW-DAW-CARRY-5-review2.md` must follow this task (copy the structure of the UIREVIEW-DAW-CARRY-5 task: Model opus, Agents claude-opus, Depends FIX-UX-DAW-CARRY-5-review, Owns reports/queue only, verdict + two tables, one fix task 34541b1 on medium/high). The builder of this task queues it.
