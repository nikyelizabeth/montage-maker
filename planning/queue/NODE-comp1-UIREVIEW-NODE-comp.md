# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-NODE-comp
Release: 1.8.4b
Lane: A
Size: small
Depends: NODE-comp
Owns: planning/reports/UIREVIEW-NODE-comp.md, planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: "Node view" section in the Layers inspector (NodeCompPanel): node graph, node inspector (Enabled, Opacity, Blend, inputs, Remove), Add solid / Add merge / Back to layers, node-only badge.
No mockup board exists for this screen: judge against docs/spec/ux-guidelines.md, the shared components and the other inspector sections.
Evidence: planning/reports/NODE-comp.md and shots planning/app/shots/nodecomp-<theme>-1366x768.png (mirage, studio, hardware, light, gray, pink, hc). Harness: planning/app/checks/nodecomp-ui.mjs.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls (graph inspector vs Layers list), priority tier (Advanced: section is collapsed by default), labels/tooltips, Ctrl K access (4 held nodecomp.* commands), what the user sees when the stack cannot map (nodecomp-unmapped notice), node-only badge wording, keyboard/focus (nodes are role=button tab stops), 1366x768 usability (graph scrolls inside the inspector), all themes (owner 2026-11-09 15:03).

## Checkpoints
1. Read EVERY app shot yourself and the standing rules in planning/CURRENT-RULES.md (menu row; honest UI; tokens; help text behind "?" only).
2. Write planning/reports/UIREVIEW-NODE-comp.md: verdict PASS or FAIL, then a table: element | expectation | app | difference | severity (high / medium / low).
3. If any high or medium difference: write ONE fix task `planning/queue/NODE-comp1a-FIX-NODE-comp-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from NODE-comp, Depends: UIREVIEW-NODE-comp). Review-loop cap: minor polish goes to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- Node view is a second VIEW of the layer stack; no node graph is stored in the project (node-only drafts are session-only).
- GPU path stays gated; no new commands are exposed to automation.
