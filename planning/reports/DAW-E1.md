Task: DAW-E1 · Result: done

Changes:
- `docs/spec/2026-11-05-plugin-host-design.md` (new): process model, shared-memory handoff, MIDI, IMM-PLUG bus rules, scanner/quarantine, crash policy, trust-boundary table, PDC/latency, state blob, format staging table, accepted review findings.
- `docs/spec/2026-11-04-daw-engine-adr.md`: "editors run in the service process" line marked superseded, points at the new design.
- `planning/roadmap/ARCHITECTURE-READINESS.md`: decision log entry and "Expensive-to-change" row updated.

Commits: see git log (one commit, "1.6.8 plugins: DAW-E1 ...")

Checks: none required (docs only, no TypeScript changed).

Agent findings (senior-engineer, once): process boundary and bypass-on-crash hold. Accepted and recorded in design section 12 (shared-memory header not trusted, control-thread-only restart, offline render fails on hang, crash blame by bisection, fixed fade plus delay line for PDC, path and host hardening, lock kills host, no dumps for protected profiles, versioned per-slot latency fields).

Deviations / open questions:
- Licence texts for VST3, AU, CLAP and LV2 were NOT fetched (no network tool in this unattended run); the table says "not fetched".
- No "plugin capability register" file was found, so only the design states the "planned, untested" labels.

In-app checks: none.
Manual checks needed: none.

Readiness check: the design fits the targets (ARCH-1 latency fields, 1.6.6 layout registry, ARCH-2 automation model); the video renderer and the 32K path are untouched. Extension points: opaque versioned state blob, shared-memory pattern shared with capture. Handoff cost is unmeasured (E3/E6).
