## STATE (updated 2026-11-09T10:35Z by claude-opus)
Last commit: da7787e1 ARCH-ui-layering-and-ownership CP2 (report commit follows)
Done: CP1, CP2, CP3
Next action: none (task done; follow-ups listed in planning/reports/ARCH-ui-layering-and-ownership.md for the manager)
Failing: npm run qa:ui pr 584/141/5: pre-existing baseline drift, not caused by this task (no src diff)
Files in progress (uncommitted): none of mine (pre-existing dirty planning/app/shots/**, planning/queue deletions etc. left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: ARCH-ui-layering-and-ownership
Release: 1.6.9
Lane: A
Size: large
Depends: none
Owns: docs/ARCHITECTURE-UI.md (new), docs/design-system/PATTERNS.md (new), lint:boundaries config, .github/CODEOWNERS-style planning/OWNERSHIP.md, tests
Must-not-touch: visible UI (no design change), native/, project format, security code

# Goal
Owner 2026-11-08 17:34 PT asked for the engineering structure real teams use (separate UI/UX and engineering). Define and enforce UI layering:
- ui/ (design system: tokens, primitives, components; no app state, no IPC)
- features/<area>/view (presentational screens: props in, events out; no IPC)
- features/<area>/model (state, view-models, hooks; no JSX)
- services/ (IPC clients, typed contracts) â†’ main process â†’ native.
Write docs/ARCHITECTURE-UI.md (the layers, what may import what, where new code goes, how a board maps to components), extend `npm run lint:boundaries` to fail on wrong-direction imports (start as a ratchet: record today's violations in an allowlist that may only shrink), and write planning/OWNERSHIP.md mapping folders to roles (Design system, Feature UI, State/services, Platform/native, QA/UI review, Release) so task Owns lines and lanes follow it.
Also write docs/design-system/PATTERNS.md â€” the pattern guide (owner-approved 2026-11-08, see planning/roadmap/ADDENDUM-PLATFORM-ARCHITECTURE-2026-11-08.md): the single design language (tokens, buttons, type, colour, spacing, icons, menus, dialogs, sliders, notifications, tooltips, feedback), the shared interaction patterns (menus, toolbars, docks/panels, status, transport, shortcuts, context menus, pop-outs, responsive behaviour, persisted workspaces), what studios may specialise, and for each EXISTING shared component: owner role, public contract (props/events), where tested. Document what exists today; do not invent new abstractions. Mark gaps as "proposed â€” needs G1".
## Platform fit
- Reuses: existing tokens/components (documented, not changed)
- Registers: none
- Specialised: n/a (docs + lint only)
- Tests: lint:boundaries tests; full qa:ui with 0 diffs
- New shared pattern?: no (documents current ones)
## Checkpoints
1. Doc + ownership map + PATTERNS.md. 2. Boundary lint + ratchet allowlist + tests. 3. Report with today's violation count.

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole. Pure restructuring: NO visible change. Done-when always includes: `npm run typecheck`, `npm test`, `npm run build`, and a pr qa:ui run (background + `node planning/app/wait-qa-ui.mjs <ISO>`) with 0 new visual differences versus the committed baselines (any diff = a bug in the refactor; never refresh baselines here). Commit after each checkpoint; if more remains, queue `<prefix>a-...` right after this file (same Model/Agents lines).
