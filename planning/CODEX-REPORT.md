# CODEX-REPORT: MIX-v3-sends-inserts

Agent: claude-opus
Result: done

Full report: planning/reports/MIX-v3-sends-inserts.md

Journey status: Music mix journey unchanged in reach; no stage regressed (full npm test 7532 tests, 0 fail).

- Wide Mix strips show each send's destination, dB level and a Pre/Post toggle (one undo step; disabled on locked strips). Narrow and docked strips keep the bars.
- Built-in insert chips get BYP, a ⋮ drag grip and Alt+Up/Down reorder (one undo step each). Two held Ctrl K commands: Move effect earlier / later.
- typecheck clean; new test 5/5; UI gate 113 pass; full npm test 7520 pass / 0 fail / 12 skipped; build ok; MAP and UI inventory regenerated. Harness paused, so no app shots.
- UIREVIEW 2160a08a already queued.
