## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) ARCH-AUDIT-studio-infrastructure: audit + ADR-001 + G1 decisions + perf baseline
Done: 1 inventory, 2 duplication map, 3 primitives + TS contracts, 4 registries + media + engine cuts, 5 risks/adapters, 6 slice + measured baseline, 7 plan/gates, ADR PROPOSED, G1 file
Next action: none (task done; manager decides G1, then queues B0/B1/B2)
Failing: none
Files in progress (uncommitted): none of mine (pre-existing dirty planning/app shots, lib/fresh.mjs, planning/reports edits left uncommitted)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: ARCH-AUDIT-studio-infrastructure
Release: 1.6.9
Lane: A
Size: large
Depends: 3451z3 (uses docs/ARCHITECTURE-UI.md + docs/design-system/PATTERNS.md)
Owns: planning/reports/arch/AUDIT-STUDIOS-2026-11.md (new), planning/adr/ADR-0xx-studio-framework-contracts.md (new, status PROPOSED)
Must-not-touch: ALL source code (read-only task), baselines, native/, project format

# Goal
Owner directive 2026-11-08 (planning/roadmap/ADDENDUM-PLATFORM-ARCHITECTURE-2026-11-08.md, read it fully first). Audit Video, Music and Music Video studios BEFORE any framework migration. Read-only: no code changes.

Produce AUDIT-STUDIOS-2026-11.md:
1. Inventory per studio: menus, toolbars/studio bars, docks/panels, status, transport, shortcuts, context menus, pop-out/detached windows, multi-monitor handling, responsive behaviour, persisted workspace/layout state (where saved, format, versioning). File + component names + line counts.
2. Duplication map: the same job implemented more than once (timelines, lanes, rulers, playheads, transport, asset/media browsers, inspectors, mixers, preview surfaces). For each: files, how they differ, which differences are legitimate studio semantics vs accidental.
3. Candidate shared primitives vs studio-specific behaviour, separated (no "universal timeline"); proposed typed interfaces (TS signatures) for each primitive.
4. Registries proposal: studio capabilities, media types, previews, commands, inspector sections, panels, importers, exporters, plugin points â€” each with permissions, availability, compatibility, lifecycle, validation fields. Note which media types each studio actually accepts today. Engine/UI independence: list engine code that currently depends on UI/renderer and how to cut it.
5. Compatibility risks: projects, saved layouts, shortcuts, UI state, detached windows, rendering, performance. Adapter approach for each.
6. Proposed vertical slice (one bounded studio area, recommendation: Music Video bar + panel docking) with acceptance tests: visual (qa:ui 0 diffs), interaction tests, perf benchmark (startup, studio switch, timeline scroll fps, memory) with today's numbers measured as the baseline.
7. Sequenced plan with realistic estimates and the gates G1â€“G4.
Write the ADR as PROPOSED (contracts only). Then write planning/MANAGER-DECISIONS/G1-studio-framework.md (NOT planning/parked: that would block the 1.6.9 release): the decisions needed, options, and your recommendation. The manager (not the owner) approves G1.

## Platform fit
- Reuses: n/a (audit)
- Registers: none (proposal only)
- Specialised: identifies it
- Tests: measure perf baseline only (no code change)
- New shared pattern?: proposes; needs G1

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole. Done-when: report + ADR committed, parked approval file written. No typecheck/qa:ui needed (no code change) but `git status` must show only the two new docs + parked file.
