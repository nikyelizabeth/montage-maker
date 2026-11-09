## STATE (updated 2026-11-09 by claude-opus)
Last commit: 2686f13d step 1 (this commit: step 2 harness + 44 shots + DOM facts)
Done: 1 (organisation map), 2 (real-screen pass 1366x768 + 1920x1080, every shot read; video context-menu stop did not open a menu = not verified)
Next action: steps 3-4: write planning/reports/ux/UX-AUDIT-2026-11.md (ranked findings + task stubs) and planning/design/OWNER-PROPOSALS.md; then npm test + qa:ui pr (background + wait-qa-ui.mjs), report, Status done.
Failing: none (typecheck clean; uiReachability + inspector 23/23)
Files in progress (uncommitted): none of mine (pre-existing dirty planning/app/shots/*, planning/app/checks/lib/fresh.mjs etc. left alone)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: UX-AUDIT-organisation-map-and-usability
Release: 1.6.9
Lane: A
Size: large
Depends: 3451z3 (PATTERNS.md), 3451z8 (studio audit)
Owns: scripts for `npm run ui:inventory` (add columns only), test/fixtures/ui-feature-inventory.json, planning/reports/UI-FEATURE-INVENTORY.md, planning/design/UX-ORGANISATION-MAP.md (new), planning/reports/ux/UX-AUDIT-2026-11.md (new), planning/design/OWNER-PROPOSALS.md (new), planning/app/checks/ux-audit-shots.mjs (new)
Must-not-touch: product UI (no visible change in this task), native/, project format, baselines

# Goal
Owner philosophy 2026-11-08 (read planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md fully, plus planning/design/REFERENCE-PATTERNS.md if present, docs/design-system/PATTERNS.md, the 3451z8 audit, CURRENT-RULES, the roadmap/spec docs for future studios). Audit first, no rewrite.
1. UX organisation map: extend the ui:inventory generator so every command/feature row carries: owning studio or shared system, priority tier (Primary/Secondary/Advanced/Rare) per studio, primary location, secondary access (menu, toolbar, shortcut, context menu, Ctrl K), user-facing name, required selection/state, dependencies/permissions. Tier/location data lives in a small typed table next to the registry (not hard-coded in the script). Write planning/design/UX-ORGANISATION-MAP.md (per studio: Video, Music, Music Video, Library, Browser, Home, Settings/Security) as readable tables.
2. Real-screen usability pass: drive the app (planning/app scripts, 1366x768 and 1920x1080, dark theme) through the beginner/intermediate/pro journeys per studio (use 3461 harness if it exists, else your own script); Read every shot yourself. Never claim a visual check you did not do.
3. Findings in planning/reports/ux/UX-AUDIT-2026-11.md, ranked by severity Ã— user impact: duplicate on-screen controls, look-alike controls with different behaviour, actions outside the command registry, wrong tier placement, unclear names/icons, inconsistent naming across studios, missing controls for implemented features, controls for nothing (honest-UI rule), excess clicks, layout/responsive problems, keyboard/focus, how 2-3 reference apps solve the same thing (from REFERENCE-PATTERNS.md) and what Mirage should adapt.
4. Proposals: for each finding, a recommended fix + effort + tier (Flexible = agent may do it; Approval required = owner). Flexible ones: list as ready-to-queue task stubs in the report (the manager queues them with the Platform fit section). Approval-required ones: planning/design/OWNER-PROPOSALS.md, plain language, one recommendation each with a one-line why.

## Platform fit
- Reuses: command registry, ui:inventory, planning/app drivers
- Registers: tier/location metadata table (data only)
- Specialised: per-studio tiers
- Tests: inventory fixture test updated; typecheck/test/build; no visible change so qa:ui must show 0 diffs (pr matrix in background + wait-qa-ui.mjs)
- New shared pattern?: no
- Workflow: all studio journeys
- Priority tier: defines them
- Map: creates it
- Deviations from the board: none (audit only)

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole. Commit after each numbered step; if more remains, queue `3451z9a-...` right after this file (same Model/Agents lines).
