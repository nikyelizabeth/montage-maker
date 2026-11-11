# CODEX-REPORT: FIX-mixer-fader-alignment-overflow-c

Agent: claude-opus
Result: done
Full report: planning/reports/FIX-mixer-fader-alignment-overflow-c.md

Journey: Music Mix view and Music Video full mixer complete with no regressions. The song strips are the same in the Music page, the Music Video full mixer and the pop-out window.
- Real-app rect test `node planning/app/checks/mixer-fader-alignment-c.mjs`: 88/88 PASS at 1366x768, 1920x1080 and 1366x620 (the app clamps that to 1366x700), at 100/125/150 % scale, in Mirage and Light, with mute off and on. Fader tops and bottoms spread 0 px, every thumb is inside its track, every track inside its strip.
- Fixed overflow found by the test: the Music Video full mixer left the window at 150 % (`vw` vs root zoom, now `%`). The song strips were cut by a second scroll box (dB, M/S and outputs hidden). In the pop-out, the sticky Master card covered the panel header.
- Drawer strips use the shared music `Fader`, and the pop-out Mixer shows the shared song `Mixer`. Full music strips in the 56 px drawer were rejected with evidence (strips are ~400 px tall).
- Tests: typecheck clean; mixerFaderLayout 5/5; full suite 3674 tests, 3671 pass, 0 fail, 3 skipped; build ok; MAP regenerated.
- Follow-up: planning/queue/3554n1b1-UIREVIEW-FIX-mixer-fader-alignment-overflow-c.md. Proposal: a larger default pop-out size for the Mixer (src/shared/workspace.ts, outside Owns).
