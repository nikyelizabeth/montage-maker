# CODEX-REPORT: R12b-G4-VCA-macros

Agent: claude-opus
Result: done

Journey status: Music Studio mixing. A user can put strips under a VCA, ride their level together (relative, no summing), mute or solo them, nest VCAs, Spill, Fold to faders, add a fade macro, and export. The exported mix matches what was set: the harness null-check gave Left -13.90 dB, equal to the VCA level, and Right 0.00 dB. Existing journeys are unchanged: full npm test 5374 tests, 5366 pass, 0 fail, 8 skipped.

Commits: 4cc4304ea (cp1 model + automation), 08519b080 (cp2 macros), 4705dc97a (cp3a UI + commands), cp3b (help, harness, docked layout, shared Button).

Full report: planning/reports/R12b-G4-VCA-macros.md (tests, shots, board self-check table, deviations from the task's Owns, decisions).

Follow-ups queued:
- planning/queue/3712c1-UIREVIEW-R12b-G4-VCA-macros.md
- planning/queue/3712ca-R12b-G4-VCA-macros-finish.md: VCA lane UI, macro range editor, two low polish items.
