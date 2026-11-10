# FIX-UX-player-real-page-review

Agent: claude-opus  
Result: done  
Lane: A  
Report: planning/reports/FIX-UX-player-real-page-review.md

## Journey status
Play media without a project: passes end to end at 1366x768 and 1440x900 (harness ALL PASS, 28 checks incl. new D1–D9 DOM assertions). No other journey touched.

## Summary
Fixed every high/medium difference from UIREVIEW-UX-player-real-page. Player page: no title row, playlist full height on the right with one-line header and a length on every row, one transport row matching PlayerV3 (timecode/duration block, A–B loop, speed, Subtitles when present, Frame step, Volume, ⋯ for secondary controls), same Player bar empty and playing (no studio tabs/project, AI kept), status strip "Player · item · n in queue", accent pill dot. Floating player: 340 px, one row, queue folded, under toasts. Detached window unchanged. Shots in Mirage/Light/HC at both sizes, Read next to the board (side-by-sides in reports/fidelity). Typecheck clean; touched tests 82/82 + 45/45; full suite 1 pre-existing failure (studioNav.test.ts:125, queued 3511b). Follow-up: 3511a2-UIREVIEW-FIX-UX-player-real-page-review.md.
