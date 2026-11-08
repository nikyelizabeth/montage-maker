# Montage Mirage target architecture (owner-approved 2026-11-06 04:28 PT, with conditions)
Approval: the owner approved the 12-part target architecture and the staged strategy after an external review ("approve the destination now; prove each major technology before switching to it"). Estimates below are planning estimates, not commitments. Priority: long-term stability, scalability, security and professional quality over release dates.
Owner confirmation 2026-11-06 04:30 PT: "so all approved" - the target architecture, the staged strategy, the conditions and safeguards S1-S3 are approved. This does NOT pre-approve any gate (G-DATA, G-MIGRATE, G-MEDIA, G-GPU); each still needs its own owner decision with measurements.

## Status categories (every architecture item is in exactly one)
- TARGET: approved direction; documentation and contracts only.
- APPROVED IMPLEMENTATION: compatible, incremental, reversible work behind feature flags, with tests; existing systems keep working.
- EXPERIMENT: bounded prototype with measurements and a written result; never user-facing by default.
- PRODUCTION MIGRATION: switching users' data or a working engine to a new system. ALWAYS needs a separate go/no-go gate approved by the owner (gate tasks log "needs owner" and stop; Claude/Codex never self-approve).

## The 12 parts
1. Data engine (TARGET -> APPROVED IMPLEMENTATION as vertical slices): operation-based project model with explicit transaction boundaries, stable identities, undo/redo, deterministic replay where feasible, and documented conflict rules; snapshots; per-profile encrypted SQLite (SQLCipher) for library, relationship graph, search, licences, markers, history; protected content-addressed blob store. Must integrate with the existing encryption system, protected stores, hidden/decoy profiles, caches, backups and migrations. Collaboration requirements (stable ids, transactions, causal ordering, conflict rules, sync, offline edits, recovery) are recorded; the collaboration model itself (CRDT, server-ordered or hybrid) is chosen later with the web edition. Ordering clocks alone do not solve collaboration.
2. Shared GPU rendering (EXPERIMENT first): WebGPU/WGSL is the leading candidate for shared visual operations, run natively via Dawn/wgpu and in browsers. Goal is shared operations with TESTED VISUAL EQUIVALENCE within documented tolerances, not bit-identical output across drivers, browsers and hardware. Requires measured parity, colour correctness, HDR capability, performance, memory, device-loss recovery, hardware fallback and maintainability. Existing renderers (WebGL preview, FFmpeg export) stay as fallbacks until a separate go/no-go (gate G-GPU, the existing GPU compositor decision).
3. Colour (EVALUATE then IMPLEMENT): OpenColorIO as the central colour-management foundation, plus ICC/display transforms, calibration profiles, HDR output, camera/source colour handling, colour metadata and export transforms (OCIO alone is not the whole solution; WebGPU does not colour-manage textures). Validate OCIO GPU integration and precision with WebGPU and the existing paths.
4. Native media engine (EXPERIMENT -> gate G-MEDIA): bounded libav-based service for decoding, caches, metadata, scrubbing, conforming. Shared memory does NOT guarantee zero-copy GPU transfer: measure CPU copies, GPU uploads, frame delivery, latency and memory; add hardware-specific optimisations only where measurements justify them. Preserve FFmpeg compatibility and existing codec behaviour.
5. AI workers (APPROVED IMPLEMENTATION): isolated local AI worker process with a hardware-adaptive inference interface; ONNX Runtime and vendor acceleration where compatible and legally distributable; optional, resource-aware, cancellable, isolated from protected data except what a job explicitly needs.
6. Variation layer (part of 1): inheritance + per-item overrides for linked variations, language versions and branches, with a conflict view.
7. Rust and IPC (APPROVED for new services only): Rust is the preferred candidate for selected new security-sensitive native services (untrusted parsers, sandbox broker, possibly GPU service); never a reason to rewrite working TypeScript or JUCE. Typed, versioned contracts (FlatBuffers, Cap'n Proto or versioned JSON schemas) chosen per real requirements; shared-memory transport only where measurements show a benefit. Fuzz every parser of untrusted input.
8. Compute coordination (APPROVED IMPLEMENTATION): resource budgets and priority-aware scheduling for CPU/GPU/encoders/AI/background jobs, without claiming guaranteed hardware capacity. Native real-time audio stays independent of the broker and of any blocking IPC (platform real-time scheduling). Recordings and livestreams are protected by prioritisation, fallback and graceful degradation.
9. Security and supervision (APPROVED IMPLEMENTATION): common security policies, supervision contracts, crash recovery and logging. Different risks get different isolation (VST3/OpenFX plugins, browser sources, extensions, parsers, AI workers): shared policy does not mean identical sandboxes.
10. Shared timing (TARGET + contracts): one authoritative time representation and synchronized event model; JUCE keeps clock authority for real-time audio where appropriate; no real-time processing depends on network messages or a central event-bus round trip.
11. Live/supervision framework (part of 9): watchdogs and failover states for Live sources, capture, playback mode and broadcast connections; each risky source isolated.
12. Web edition compatibility (TARGET): web-readiness rules, the RH-3 cloud encryption model, web + desktop direction; no web work scheduled before 1.0.

## Additional owner safeguards (2026-11-06 04:28)
- S1 Profile isolation in content-addressed storage: one blob store and one key domain PER PROFILE; blob ids are keyed (e.g. HMAC with a per-profile key), never plain global content hashes; no cross-profile deduplication; no shared indexes, caches, thumbnails or metadata between protected, hidden and decoy profiles; tests prove a profile cannot learn whether another profile holds the same file.
- S2 Nondeterministic AI: the operation history PRESERVES the actual AI output (frames, audio, images, text) plus provenance (model, version, runtime, parameters, seed, licence). "Recreate" is an explicit new generation, never assumed to reproduce the original; replay uses the stored output.
- S3 Migration validation uses realistic projects: large montage projects, big encrypted Libraries, hidden and decoy profiles, incomplete recordings, interrupted migrations (kill drills), older project versions, and tested backup restoration and rollback, before any production migration gate can pass.

## Adoption order (planning estimate 4-7 months of foundational work, overlapping feature releases; may move 1.0 by 2-4 months; both are estimates)
1. Architecture decisions, contracts, code review, dependency-based estimate (1-2 weeks).
2. Data engine vertical slices behind flags + variation layer; project-format migration prepared and drilled (6-10 weeks). Gates: G-DATA (adopt the data engine for new data) and G-MIGRATE (convert existing projects) - separate, owner-approved.
3. AI worker (2-4 weeks).
4. Media engine evaluation then adoption (6-10 weeks). Gate: G-MEDIA.
5. OCIO + ICC + HDR colour pipeline (4-6 weeks) with the shared colour release.
6. WebGPU prototype (3-5 weeks) then gradual operation migration over many releases. Gate: G-GPU.
7. Integration, security and regression testing throughout (+20-30%).

## Never
- Replace a working engine, run a production project-format migration or adopt WebGPU without its gate.
- Remove an existing implementation before its replacement passes acceptance tests and its gate.
- Disrupt the Music Studio releases (1.6.7-1.6.12).

## Engineering scaffolding (owner-approved 2026-11-06 04:31: "yes") - group EN
EN-1 Module boundaries: packages/areas for core model, data, render, media, audio client, AI client, platform services and each studio; an automated dependency-rule check (warn first, then error per area once clean) blocks forbidden imports. [APPROVED IMPLEMENTATION, now, incremental]
EN-2 Agent-friendly codebase: a README per module (purpose, invariants that must never break, entry points, tests, owners/gates) and a generated codebase map (docs/MAP.md) refreshed by a script; tasks name the modules they touch. [now, grows with the code]
EN-3 One versioning + migration framework for every persisted format (projects, presets, settings, plugin state, templates, caches, extension data): formatVersion, registered migrations, downgrade policy, drills. [with the data engine, 1.6.13]
EN-4 API stability policy: semantic versions and deprecation windows for the project format, IPC contracts, extension API and plugin bridge; compatibility tests. [policy now; enforced before the extension API]
EN-5 Local cross-process tracing: structured logs with trace ids through UI, main, media, audio client, AI and plugin hosts; timing metrics feeding budgets; local only, redacted (PQ-1). [1.6.13]
EN-6 Central feature-flag system with kill switches: every new engine/migration behind a flag; flags change only through signed app updates or local settings, never remote tracking. [1.6.13]
EN-7 Entitlements layer: one operation-level Free/Pro check point with offline grace; contract now, used in 1.9. [contract now]
EN-8 Golden-output test lab: reference renders/audio per visual and audio operation compared within documented tolerances on every available GPU vendor/CPU path; leak checks in long soaks. [with the GPU prototype and shared foundations]
EN-9 Safer updates: signed updates, optional delta updates, previous version kept for rollback (RH-1). [rollback with RH-1; signing in 1.9]
EN-10 Dependency and supply-chain policy: pinned versions, SBOM, licence checks in CI, reviewed updates (extends PQ-8). [with task 3422 and every release]

### EN refinements (owner 2026-11-06 04:33, from external review; approved)
- EN-1: real package boundaries with dependency DIRECTION rules (core <- data/media/render/audio/AI/security <- studios), cycle detection, and CI enforcement that rejects forbidden dependencies before a change can enter a release; introduced per area (warn -> error) without a mass restructure; studio code can never bypass central security, project-state or media-access contracts.
- EN-2: each module README lists purpose and ownership, public interfaces, permitted and forbidden dependencies, invariants and security requirements, tests and commands, common failure modes, safe-modification instructions. The generated map is checked for freshness in CI (stale map = failing check). Claude and Codex must read the relevant module contracts before substantial changes (rule in CLAUDE.md / AGENTS.md and the handoff).
- EN-3: one POLICY (version conventions, compatibility checks, atomic writes, backups, verification, rollback), not one implementation: durable user data (projects, databases, documents, presets) vs disposable caches (rebuild instead of migrate) vs opaque third-party plugin state (stored verbatim, never migrated by Mirage). Project/database migrations keep their own go/no-go gate with realistic recovery tests. A feature flag is NEVER sufficient protection for an irreversible data migration.
- EN-4: versioning/compatibility rules for project files, IPC, engine interfaces, extensions, plugins and future web services; explicit deprecation, compatibility tests, documented breaking changes; internal APIs may move faster before 1.0 but high-dependency interfaces have owners and change control.
- EN-5: privacy-conscious logging: never keys, credentials, protected media contents, hidden-profile identifiers, sensitive prompts or unnecessary user data; user diagnostic controls; redaction preview before exporting support bundles; real-time audio callbacks never log synchronously (lock-free ring to a logger thread).
- EN-6: flags and capabilities work fully offline, no telemetry; update-delivered flag changes are signed with the app and can never add remote code execution; disabling a feature must never make existing projects inaccessible (read/export paths stay).
- EN-7: OPTIONAL entitlement interface only; the whole suite must run unrestricted without it (the owner may release Montage Mirage completely free); no paid-licence checks threaded through creative engines; Free/Pro policy deferred to the distribution decision.
- EN-8: golden tests include low-end systems, CPU fallbacks, integrated GPUs and available NVIDIA/AMD/Intel hardware; tolerances, not identical numbers; track performance regressions, leaks, recording reliability and rendering correctness.
- EN-9: signed releases, update verification, previous-version retention, recoverable failed installs; test app rollback against format migrations (an older app never silently corrupts newer files); user data is NEVER rolled back automatically.
- EN-10: inventories/SBOM, licence tracking, pinning, vulnerability checks and reviewed upgrades extend to native libraries, vendored code (third_party/), AI model files, installer components and build tools; reproducible or otherwise verifiable builds where feasible; no automatic acceptance of breaking or security-sensitive upgrades.
These are cross-cutting requirements folded into existing tasks and releases, not new releases.

## Platform requirements (owner-approved 2026-11-06 04:37, with external-review refinements) - group PL
PL-1 Headless core + CLI: engines (render, export, ingest, conform, analysis, QC, workflows, batch) are UI-independent and use the SAME project model, operation contracts, security permissions and implementations as the desktop app (no separate automation engine). Every operation declares required capabilities (display, GPU, audio device, native plugins, network, local hardware); headless/cloud runners refuse what they cannot provide. The CLI enforces the same encryption, permissions and protected-profile rules as the UI. Any local API is disabled by default, explicitly enabled, authenticated, restricted to approved operations, and never bypasses protected-profile security. Start small; grow with the engines.
PL-2 Lazy loading + adaptive resource budgets: studios, native services, plugin scanning/hosting, AI runtimes and the Live engine initialise only when used (a photo crop never starts the DAW, plugin scan, AI or Live). Track total RAM, VRAM and cache use across all processes (Electron renderers, main, native services, AI workers). Budgets are adaptive targets, not hard limits that interrupt legitimate work. Idle services can be suspended/unloaded and restored without losing project state or unsaved work and never during a recording or stream. Low-end compatibility and responsive startup are kept (PQ-9 budgets).
PL-3 Open, documented project format: versioned public specification of the native project structure, asset references, linked variations, operation history and the portable bundle; validation tool; documented compatibility guarantees, migration requirements and recovery behaviour; a validated portable export for archiving and third-party interoperability where feasible. Encrypted bundles stay encrypted; hidden-profile isolation and protected media are preserved; no private metadata, credentials or decrypted assets are exposed without explicit authorization. An open format does not imply open-sourcing the application (separate decision).
Early, inexpensive contracts only: engine/UI separation rule in the boundary check (EN-1); a capability-declaration schema for operations; resource-usage reporting hooks per process; a format-spec skeleton written with the data-engine ADR. CLI, local API and format tooling are built at their implementation stages.

## Architecture governance (owner 2026-11-06 04:37)
The high-level architecture is now provisionally complete. Focus shifts to building, benchmarking, testing and refining the approved systems. Any future major architecture proposal (by Claude, Codex or a reviewer) requires a demonstrated limitation found in implementation or measurement, a measurable benefit, and explicit owner approval. Missing requirements should emerge from evidence, not speculation.


## Maintainability (owner 2026-11-06 04:45)
Approved standing rules MT-1..10, DR, IR, ME and five health indicators: see ADDENDUM-MAINTAINABILITY-2026-11-06.txt. Governance stops expanding here unless a specific failure reveals a gap.


## Engine gaps (owner 2026-11-06 05:03) - EXPERIMENT
13. Capture and recording (EXPERIMENT -> G-CAPTURE): crash-safe writer and recovery always; capture backend chosen by measurement among Chromium+MediaRecorder, Chromium+WebCodecs, thin native capture + FFmpeg encoders. No libobs without GPL review.
14. Shared text layout and rendering contract (EXPERIMENT -> G-TEXT only if a new engine is needed): TextSpec; Chromium/Skia/HarfBuzz/ICU as the leading single text backend.
15. Structured document editing (EXPERIMENT -> G-DOCS): ProseMirror leading candidate, mapped to the operation log; pagination/PDF separate; no collaboration algorithm yet.
Build-vs-assemble policy: assemble proven components; own only thin integration, contracts, safety logic and tests; native multi-OS code only where measurements show a clear win. Details: ADDENDUM-ENGINE-GAPS-2026-11-06.txt.
