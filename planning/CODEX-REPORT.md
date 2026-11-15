# CODEX-REPORT: R12a-G3-CLAP-native-modes-gui

Agent: claude-opus | Result: done | Journey status: no journey stage changed or regressed; CLAP stays dark in the app (no .clap discovery, slot protocol .vst3 only). VST3 host/group/slot native tests pass unchanged.

Full report: planning/reports/R12a-G3-CLAP-native-modes-gui.md

- cp1-3 (dcfefb27d): CLAP + VST3 in shared/grouped/individual group hosts under paced real time; CLAP crashing in process inside a group blamed alone; parameter id 7, CLAP-dialect notes and MIDI-dialect events exact at sample offsets; gui ext editor through the editor protocol. Fixed: CLAP editor reopen (editorBeingDeleted), CLAP editor focus steal (JUCE TopLevelWindow auto-toFront skipped for CLAP editors).
- cp4 (efb798157): service accepts .clap only when built with the CLAP SDK; clapSlotService 2/2 (trusted + LPAC staged).
- cp5: planning/approvals/G4-CLAP-plugin-format-REQUEST.md (checkpoint 3 not implemented until approved).
- Tests: typecheck clean; clap/plugin native tests green (6/6, 2/2, 11/11); build ok; npm test 5189 pass / 10 fail, all outside this task (mmenc/FFmpeg from 570c49a6c with fix queued as 3700a0, FFmpeg/video, rtEngine timeout under load that passes alone); test:native combined run stopped at the 20-min limit (102 ok / 0 not ok before it stopped); the remaining 8 files all pass when run on their own (see report).
- Follow-up: planning/queue/3710b1b-R12a-editor-focus-vst3-and-clap-tests.md. Manager: regenerate docs/MAP.md on a clean tree.
