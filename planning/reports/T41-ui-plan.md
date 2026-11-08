Task: T41-ui-plan  Result: done

Changes:
- docs/spec/2026-11-03-ui-plan.md (new): audit (0), command registry/menus, chrome, header, toolbars, startup, placement, placeholders, presets, security, decisions, tasks, hazards, senior review (14) and binding changes (15, final task list 15.1).
- docs/spec/2026-11-03-ui-menu-workspace-requirements.md and ui-reference-resolve.png: committed (were untracked).
- docs/HANDOFF.md: "Exact next step" -> task P1.

Commits: see git log (one commit "Docs: UI, menu and workspace plan (senior-reviewed), owner requirements").

Checks: docs only; no typecheck/tests run. ASCII check on the plan: 0 non-ASCII lines.

Agent findings (senior-engineer, once): 3 blockers, all folded in: default Electron menu never removed (Alt bar and default accelerators live); saved-position persistence would freeze auto-placement (separate userPlaced map); layoutTracks undefined when the centre Preview is away (side caps, horizontal strips). Also: macOS accelerators, IPC hardening, overlay/zoom, decoy geometry tell, task splits, P before H, missing coverage (Setup fullscreen option, job policy, Cut/Copy/Paste owner, pop-out shortcuts).

Deviations / open questions:
- Order changed to P, H, W, S (placeholders first) per review and the owner's "central goal".
- Menu item lists are the plan; the H2a inventory decides which items really exist (unbuilt ones omitted, reported).
- Upgrading profiles are not treated as first run (decision 2); easy to flip.
- Sections 11-13 are the first draft; section 15 overrides where different.

In-app checks: none (planning task).
Manual checks needed: none now; read decisions in plan section 10.
