Task: PLAN-1.6.8 · Result: done (planning only; no product code)

Changes:
- `planning/queue/3510` … `3599` (13 new task files, planning only, not versioned): 3510 DAW-E1 plugin-host design + boundary decision (sonnet, senior-engineer review once); 3520 DAW-E2 VST3 scan/cache/quarantine (sonnet); 3530 DAW-E3 VST3 hosting + bus negotiation (sonnet, may split at run time); 3540 DAW-E4 state + missing-plugin recovery (sonnet); 3550 DAW-E5 plugin editor windows (sonnet); 3560 DAW-E6 latency/CPU/PDC (sonnet); 3570 DAW-E7 automation + plugin params (sonnet); 3575 DAW-E8 MIDI learn/control surface (haiku); 3580 DAW-E9 time-stretch/pitch (sonnet, licence check first); 3585 DAW-E10 comping + basic pitch correction (sonnet); 3588 REVIEW-1.6.8 (sonnet, haiku tasks); 3597 QA-1.6.8 (sonnet); 3598 prep (haiku); 3599 release (Kind: release, Version: 1.6.8).
- `docs/roadmap/DAW-TRACEABILITY-2026-11-04.md`: new 1.6.8 section mapping each task file to addendum sections, plus a "not in 1.6.8" list and dependency notes.
- `planning/roadmap/ARCHITECTURE-READINESS.md` (not versioned): plugin process-boundary row set to DECIDED, decision-log update for 2026-11-05 with readiness check.
- Not changed: `docs/ROADMAP.md` (no split), `docs/spec/2026-11-04-daw-engine-adr.md` (its "editors run in the service process" line is superseded by the readiness decision; 3510 updates the ADR).

Commits: edc5a99 Docs: plan 1.6.8 (only `docs/roadmap/DAW-TRACEABILITY-2026-11-04.md`; `src/renderer/src/styles.css` and `.vscode/` left alone)

Checks: none run (planning only, no code changed, so typecheck and tests not required).

Agent findings: none consulted here. The senior-engineer review of the plugin design is assigned to task 3510, not done now.

Readiness check: the 1.6.8 design fits the targets. Plugins run out of process with a bounded shared-memory handoff, so a plugin crash cannot stop the audio service. Plugin latency and CPU use the ARCH-1 fields; automation uses ARCH-2; no part depends on the video renderer, so the 32K/out-of-core path is unaffected. Extension points recorded: opaque versioned plugin state blobs (3540) and reuse of the capture shared-memory pattern (3530). Constraint found: each hosted plugin adds at least one block of handoff latency, which PDC must include (3560). Deferred with no work now: AU, CLAP, LV2 (staged only); MIDI Clock/MTC.

Deviations / open questions:
- Process boundary: decided as the default recommendation (separate plugin-host process; scanner as a third process) and recorded as DECIDED in the readiness log. Owner can reopen it; 3510 asks for a senior-engineer check of the design before any hosting code.
- Model choice: the step 4 template says "Model: sonnet", but the owner's 16:42 rule (haiku by default, sonnet for native/RT, IPC, plugin hosting, protected media, project migration, release QA) was applied per task. Result: 9 sonnet build tasks, 1 haiku (3575), prep and release haiku.
- Release size: 10 build tasks (at the limit, as for 1.6.6). Not split, so no PLAN files renumbered. 3530 is probably over 1–3 hours and may split at run time (E3a/E3b) without renumbering. If the owner wants the release split, that is a renumbering decision.
- Commit: the TASK's How step 6 asks for the docs/roadmap commit, so it was made, even though the generic rule says PLAN output is not committed. Only the traceability file was committed.
- Dependencies not in the repo yet: the 1.6.7 MIDI/instrument tasks (3530 and 3575 need that MIDI path); `docs/spec/2026-11-04-timing-model.md` and `workspace-lifecycle.md` exist now, but the 1.6.6 files that depended on them were not re-checked here.
- Related risk, not changed by this task: QA-1.6.6 (`planning/reports/QA-1.6.6.md`, per the previous REPORT) failed with release blockers (quit-while-recording, plaintext takes policy, journal rebuild, two stale tests). The 1.6.8 plan assumes those are fixed before it starts; that is not checked here.
- The time-stretch library choice (3580) is left to its licence check. Nothing was chosen in planning.

In-app checks: none (planning only).

Manual checks needed:
- Owner: confirm or reopen the plugin process-boundary decision (readiness log, 2026-11-05).
- Owner: decide whether to split 1.6.8 (only if 3530 proves too large at run time).
- Later, on hardware: representative VST3 plugins (owner-supplied), multi-monitor plugin editor recovery, macOS AU and Linux LV2 (unverified; no runner).
