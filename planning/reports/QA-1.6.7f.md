# QA-1.6.7f: stale music-visibility assertion
Agent: Claude
Result: partial (QA-1.6.7 remainder still open)

Decision: Mixer.tsx (1.6.7) renders wired "Add group" / "Add return" buttons and send controls, so they are meant to be visible. `InsertStrip` is not imported anywhere in src, so inserts stay hidden and folder creation does not exist. The check asserted the old state; it now asserts: no `insert-strip`, no `mixer-add-folder`, and `mixer-add-group` / `mixer-add-return` present. No product code changed.

Real output (`hw.ps1 check planning/app/checks/codex-music-visibility.mjs`): 8/8 passed.

Still open: privacy/layout harness, remaining soak phases, real 1.6.6 project check.
