# DAW-E5a: native plugin editor surface and wiring

Agent: claude-opus
Result: done

Journey: Music Studio: insert a VST3 effect, open its own editor window, dock/show it from the music dock, quit, reopen the song: the editor comes back at its saved place. Locking closes every plugin window first. No journey stage regressed.

Evidence: in-app check `hw.ps1 check planning/app/checks/daw-e5a-plugin-editor.mjs`: `daw-e5a-plugin-editor: 28/28 passed` (after the restore fix it found). typecheck ok; pluginEditors 21/21; full npm test exit 0, no failures (first run failed only the shortcut-snapshot and studioNav pins for the 3 new commands, updated); test:native 100 tests, 98 pass, 0 fail, 2 skipped; build ok; MAP regenerated.

Not tested here: multi-monitor unplug (manual user check), real third-party plugin editors (MM_REAL_PLUGIN_TESTS only).

Next: UI review planning/queue/3550a1-UIREVIEW-DAW-E5a.md.

Full report: planning/reports/DAW-E5a-native-editor-surface-and-wiring.md
