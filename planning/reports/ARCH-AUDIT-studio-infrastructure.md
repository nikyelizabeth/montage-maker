# ARCH-AUDIT-studio-infrastructure (roadmap A4): report
Agent: claude-opus
Result: done
Date: 2026-11-09. Release 1.6.9, lane A.

Journey status: no journey stage touched. This was a read-only audit, and the diff in `src/`, `native/`, baselines and the project format is empty.

## Deliverables
1. `planning/reports/arch/AUDIT-STUDIOS-2026-11.md`
   - Inventory per studio: shell, bars, panels, status, transport, shortcuts, context menus, pop-outs, multi-monitor handling, responsive rules, persisted state, with file:line references and line counts.
   - Duplication map, separating legitimate differences from accidental ones.
   - Shared primitives vs studio-specific code.
   - Registries proposal, including the media types each studio accepts.
   - Engine/UI cuts.
   - Compatibility risks and adapters.
   - The vertical slice with acceptance tests and a measured perf baseline.
   - A sequenced plan with gates G1–G4.
2. `planning/adr/ADR-001-studio-framework-contracts.md`: status PROPOSED. It contains the TS contract signatures, the rules and the rejected alternatives.
3. `planning/MANAGER-DECISIONS/G1-studio-framework.md`: eight decisions, each with options and a recommendation. It is not in `planning/parked`, so it does not block 1.6.9.

## Key findings
- **Music has its own layout system.** It keeps layout in `localStorage` with no version. It has no docking regions, and only Transport can pop out.
- **Video and Music Video share `AdvancedView`.** Music Video is the same view with `combined` set, plus an ad-hoc shared time axis (`store/combinedAxis.ts`).
- **`shared/panelRegistry.ts` is a paper registry.** No runtime code reads it.
- **Shortcut discrepancy.**
  - The UI advertises Ctrl K for Command Search: Header :555/:626, HomeTopBar :65, `aria-keyshortcuts`.
  - The registry binds `search.open` to Mod+Shift+P (`commands.ts:172`), and Mod+K is the local `timeline.bladeSelected`.
  - No other Ctrl+K handler exists in the renderer.
  - This needs its own fix task. Because it is a shortcut change, it falls under G4.
- **Music views call the engine directly.** They make 67 `window.api.audio` calls across 17 files, and the device, graph-sync, record and MIDI-poll sequences live inside components.
- **Video timeline scroll is slow on large projects.** It runs at about 26 fps on the 100-scene heavy project at high zoom. This is a pre-existing TimelineView canvas cost.

## Evidence (real runs)
- Perf baseline: `planning/app/checks/arch-audit-perf-baseline.mjs`. I added this check script so the B2 slice can repeat the measurement. Raw output is in `planning/app/shots/arch-perf-baseline.json`.
  - Command: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/arch-audit-perf-baseline.mjs baseline`.
  - The third run passed. The first run hit unscrollable timelines (fit zoom, a video-only project). The second failed in setup: Music studio was still selected after the harness restart. Both are fixed in the check.

  | Metric | Video | Music | Music Video |
  |---|---|---|---|
  | Studio switch p50 | 88.4 ms | 39.8 ms | 111.5 ms |
  | Scroll | 26.0 fps | 240.1 fps | 27.3 fps |
  | Heap used | 24.4 MB | 36.1 MB | 27.3 MB |

  - Renderer start-up: DOMContentLoaded 190.8 ms, FCP 548 ms.
- `npm run bench:coldstart -- --label warm-cache --port 9483`: `{"startToWindowReadyMs":1392}`. That script overwrites the tracked `docs/benchmarks/coldstart-latest.json`. I restored the committed content (923 ms, 2026-11-07) because this task must not change it.
- No typecheck, `npm test` or qa:ui run. The task says these are not needed for a no-code-change task, and the product source diff is empty.

## Deviations
- **Extra files committed.** The task's Owns line lists only the two documents and the decision file. I also committed the perf check script and its JSON output.
  - Reason: the task requires today's numbers measured as a baseline, and the B2 slice must re-run the identical measurement.
  - Both files are planning tooling and evidence, not product source.
- **ADR number.** `planning/adr/` did not exist, so the ADR is numbered 001.
- **Dirty files left alone.** Pre-existing dirty files from earlier sessions were not committed: `planning/app/shots/*`, `planning/app/checks/lib/fresh.mjs`, `qa-ui-harness.mjs`, `ux-estimate-ai-shots.mjs`, `planning/reports/*` changes and deletions, `planning/CODEX-TASK.md` history, `planning/CURRENT-RULES.md`.

## Follow-ups
- **No queue file written.** The task scope is complete. The next steps (B0/B1/B2) need G1 first, and the manager queues gated tasks (CURRENT-RULES "Platform architecture").
- **For the manager to queue:**
  - B0 safety prerequisites: shortcut snapshot test, settings-shape fixtures, localStorage key catalogue, and the `playerActions` → `Thumb` runtime import.
  - The Command Search Ctrl K fix, under G4.
  - A check of player and monitor window re-fit on display change (taskbar-safe rule).

## Commits
- See CODEX-LOG line (single commit: audit + ADR + G1 file + perf check + report).
