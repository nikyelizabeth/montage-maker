# CODEX-REPORT: R12a-editor-focus-vst3-and-clap-tests

Agent: claude-opus
Result: done
Journey status: unchanged (plugin editor journey keeps working; VST3 editors no longer grab the focus on show).

Full report: planning/reports/R12a-editor-focus-vst3-and-clap-tests.md

- cp1: EditorWindow::visibilityChanged no longer calls JUCE's toFront(true) for any editor (VST3 and CLAP); explicit
  activate=1 Show still activates. plugin_host_test testEditor: re-show keeps the focus; activate=1 took the foreground
  when run alone ("activate: editor took the foreground"), reported as an OS foreground-lock refusal in the parallel suite.
- cp2: clapScanNative / clapHostNative / clapSlotService in `npm run test:native`.
- cp3: combined test:native finished in 4/4 runs (~51 s wall): 127 tests, 125 pass / 0 fail / 2 skip (run 1 exited 1 with
  the failure lost to output truncation; runs 2-4 green). Stall not reproduced; per-file table in the report.
- typecheck clean; full npm test 5291 pass / 0 fail / 8 skip; build ok. docs:map:check says MAP stale (not in Owns).
- Commit: 6ede2a0a1.
