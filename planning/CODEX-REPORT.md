# ARCH-AUDIT-studio-infrastructure
Agent: claude-opus
Result: done

Journey status: no journey stage touched. This was a read-only audit, and the diff in `src/`, `native/`, baselines and the project format is empty.

- **Audit:** `planning/reports/arch/AUDIT-STUDIOS-2026-11.md` covers the inventory, the duplication map, primitives vs specialised code, registries and accepted media, the engine/UI cuts, compatibility adapters, the B2 slice with acceptance tests and a measured perf baseline, and the plan with G1–G4.
- **ADR:** `planning/adr/ADR-001-studio-framework-contracts.md`, status PROPOSED.
- **G1 decisions:** `planning/MANAGER-DECISIONS/G1-studio-framework.md` (8 decisions, recommendation: approve the minimal contract set, with the slice on the Music Video bar plus docking).
- **Perf baseline:** measured with a new check script, `planning/app/checks/arch-audit-perf-baseline.mjs`.

  | Studio | Studio switch p50 | Scroll (heavy project) |
  |---|---|---|
  | Video | 88 ms | 26 fps |
  | Music | 40 ms | 240 fps |
  | Music Video | 112 ms | 27 fps |

  FCP was 548 ms and cold start 1392 ms.
- **Shortcut discrepancy (needs a fix task under G4):** the UI advertises Ctrl K for Command Search, but the registry binds Mod+Shift+P.
- **No queue file written:** the next steps (B0, B1, B2) wait for G1 and are queued by the manager.

Full report: `planning/reports/ARCH-AUDIT-studio-infrastructure.md`
