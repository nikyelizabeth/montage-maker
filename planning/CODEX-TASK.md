## STATE (updated 2026-11-10 by claude-opus)
Last commit: f62d25bf FIX-UX-player-real-page-review
Output: f62d25bf
Done: 1, 2, 3, 4, 5, 6 (Subtitles shown when tracks exist), 7, 8
Next action: none; final review 3511a2-UIREVIEW-FIX-UX-player-real-page-review queued
Failing: test/studioNav.test.ts:125 "no DAW command is registered before it works" (pre-existing, queued 3511b-FIX-studioNav-music-command-allowlist)
Files in progress (uncommitted): none of this task (planning/reports/UI-FEATURE-INVENTORY.md regenerated but dirty on entry, left uncommitted)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UX-player-real-page-review
Release: 1.6.10
Lane: A
Size: medium
Depends: UIREVIEW-UX-player-real-page
Owns: Player page/view wiring, page selector + Home Player tab handlers, PlayerDock (floating player scope), navigation store entry for 'player', tests, shot script (planning/app/checks/ux-player-real-page.mjs)
Must-not-touch: playback engine, media formats, other pages, planning/reports/fidelity/SIGNOFF.md, baselines not touched by this change

# Goal
Fix the high/medium differences from the independent review `planning/reports/UIREVIEW-UX-player-real-page.md` (read it first; the D-numbers below refer to its table). Board: `planning/designs/concept/PlayerV3.png`. Shots to reproduce: `planning/app/shots/player-page-{empty,playing,float-library}-{1366x768,1440x900}.png`.

## Platform fit
- Reuses: PlayerPage, PlayerDock, studio bar/headerLayout, status strip, shared Button/tokens, command registry
- Registers: nothing new; any control kept must be a registry command (one command = one on-screen control)
- Specialised: Player page bar/status context; floating player size
- Tests: playerFloat/navigation/headerLayout unit tests as touched; harness re-shoot at 1366/1440 in Mirage, Light, High contrast
- New shared pattern?: no

## Checkpoints
1. **D1 (high) floating player size at 1366x768.** Make the float actually small (picture + one transport row + collapsed queue list, ~360 px wide or less at 1366) and keep toasts above it / not under it. Done when: `player-page-float-library-1366x768.png` shows the full toast text and the float does not cover more than one card row; queue rows are not clipped mid-row.
2. **D2 + D8 duplicate title/time.** Remove the extra "title Â· 1/3 Â· Detach Â· Actions Â· Info Â· âœ•" row on the Player page (title stays centred in the studio bar; move 1/3, Detach, Actions, Info into the playlist header or the bar's right side as on the board). One timecode readout (board: TIMECODE / DURATION block). Done when: the playing shot has the studio bar directly above the viewer and one time readout.
3. **D3 + D4 context on the Player page.** Same bar in empty and playing states; the Video/Music/Music Video tabs must not show a studio as current on the Player page (hide them on the Player page, or show none active: safest = hide); the AI button stays where it is available; the status strip shows the Player/item context (e.g. "Player Â· <item> Â· <n> in queue"), not "Video Studio Â· <project>". Done when: empty and playing shots have the same bar layout and no "Video Studio" / project text on the Player page.
4. **D5 duplicate controls.** One Compare (keep the bar's "Compare A/B", remove the transport "Compare" or make it the same registry command with one placement); one Repeat (playlist header, as on the board) â€” the transport loop toggle goes unless it is a different command, then label it distinctly (e.g. "Aâ€“B loop" already exists); remove the "Queue" button on the Player page (the playlist is already shown; keep it on the float). Done when: each command appears once on the playing page.
5. **D6 + D7 + D9 + D11 styling.** Playlist header on one line "Playlist N items Â· total â€¦â€¦â€¦ Shuffle Â· Repeat" in board style (no checkbox-like icons, no underlined links); one transport row as on the board, zoom/In/Out/Norm moved to Secondary (overflow / "â‹¯" menu or inspector) and never split across rows; only the current playlist row has the pink left bar; every row shows its duration (right, mono); pill dot uses the accent token. Done when: both playing shots match the board's transport and playlist rows.
6. **MISSING Subtitles.** If the player supports subtitle tracks, add the "Subtitles" control; else list it as MISSING with the reason in the report.
7. **D10 + D12 themes and shots.** Add a theme option to `planning/app/checks/ux-player-real-page.mjs` and shoot all three states in Mirage, Light and High contrast at 1366 and 1440 (move focus off the pill before the empty-state shot so its tooltip is not in the picture). Read every shot.
8. Tests + docs: typecheck, touched unit tests; full `npm test` before the last commit (CSS rule 2026-11-10 00:50); update `docs/help/video/jobs-and-player.md` shots if they change. Report `planning/reports/FIX-UX-player-real-page-review.md` with a table D1..D13 | board | app | fixed / MISSING-with-reason, after Reading the board and the new shots side by side (compose with `npm run fidelity:compose -- planning/designs/concept/PlayerV3.png <app.png> planning/reports/fidelity/<out>.png`).

Done when: all checkpoints above, shots re-shot and Read next to the board, tests green (real output quoted).

After this task a new review **`3511a2-UIREVIEW-FIX-UX-player-real-page-review.md`** must follow (copy the structure of the 3511a UIREVIEW task: Opus, independent, read board + shots, difference table + verdict). Review-loop cap: this is the only fix round; remaining differences after 3511a2 go to queue-hold (visual polish v5).

## Manager decisions (already made by the reviewer)
- Every "Play" still opens the Player page; only Play next / Add to queue float (unchanged OP-2 reading).
- On the Player page the studio tabs are hidden (safest: no second selector stating a wrong current studio); the left pill remains the only page selector.
- One placement per command: Compare in the bar, Repeat/Shuffle in the playlist header, Queue button only on the float.
- Search box and Share review link, section/marker strip, comments, loudness check stay MISSING (no backing feature).
- Out of scope: the Video/Music/Music Video tabs on other pages (pre-existing, noted for the manager in the review).
