# Resource reporting and adaptive budgets (PL-2)

Contract sketch: each process reports `{ schemaVersion, processRole, generation, monotonicTimestamp, ramBytes, gpu: [{ opaqueDeviceId, vramBytes, confidence }], cacheBytes, activeSafetyWork: { recording, streaming }, estimates }`. Fields are bounded nonnegative safe integers; unknown/not measurable is explicit and never invented as zero. No protected names, hidden-profile ids, media text, paths, prompts or credentials in shared diagnostics. Redaction/user review applies before export.

Extend existing `src/main/scheduler.ts`, hardware/performance contracts and resource tiers; do not create a second broker. Sample outside real-time callbacks and coalesce reports; audio uses atomics/bounded queues read by control/logger threads. Missing/stale reports reduce confidence and admission conservatively; they do not grant unlimited capacity or justify deleting state.

Budgets target total main/renderer/native/AI/plugin RAM, VRAM, cache and encoder use, with interactive reserve and prioritized recording/streaming. Limits are adaptive estimates, not guaranteed hardware capacity or hard quotas that interrupt legitimate work. New work queues/degrades/falls back visibly; active recording/streaming keeps safety priority and an immediate Stop. Resource pressure never weakens encryption or causes a hidden cloud upload.

Initialize studios/services only when used. Idle suspension requires no active recording/stream, no pending safety-critical I/O, verified persisted or retained unsaved state, cancellable work settled and a tested restoration path. Suspension cannot discard project state or retained actual derived outputs. Restore capabilities lazily and report unavailable hardware honestly.

Measure startup, total-process memory, input-to-feedback, audio xruns, dropped frames, encoder contention, cancellation and leak trends on real large fixtures. Kill/restart a reporter to verify generation/lease cleanup and conservative behavior. Budgets and acceptance thresholds come from recorded reference-machine results (PQ-9); this document invents no baseline or benchmark pass.
