# Task

Status: queued
Model: sonnet
Agents: claude
Id: EXPR-ui
Release: 1.8.4b
Lane: A
Size: medium
Depends: EXPR-bindings; 3D-inspector-ui
Owns: src/renderer/src/components/Expression*.tsx (new), src/shared/commands.ts (registrations), test/ui/ baselines for the touched rows only, docs/help/
Must-not-touch: stable checkout/data, interpreter/binding internals
Tests: typecheck; command snapshot tests; `npm run ui:inventory`; targeted qa:ui pages; one in-app check (add wiggle to a position, see the live value, introduce an error and see the message, remove it, undo)
Output: commit sha, screenshots in planning/app/shots/
Patent: none known

## Platform fit
- Reuses: shared inspector rows, stopwatch/keyframe controls, text field component, error/inline message pattern and tokens, command registry.
- Registers: commands expression.add/edit/remove/enable/disable/linkTo, "Add wiggle / loop" quick actions; menu context entries; Ctrl K.
- Specialised: one expression row under any animatable property in the inspector; none in Quick mode clutter (Standard/Pro show the row, nothing hidden from data).
- Tests: unit (commands), qa:ui rows, all 7 themes, scales 100/150/200.
- New shared pattern?: no.
- Workflow: alt-click the property stopwatch (or context menu) -> expression field with examples and inline errors.
- Priority tier: Primary = none; Secondary = quick wiggle/loop actions; Advanced = expression editor field and property-link picker; Rare = budget/limits info.
- Map: UX organisation map rows + ui:inventory updated.

## Goal
Expression editing UI: a monospace field with line/column error display, a property picker for links, live current value, an enable/disable toggle, quick actions (wiggle, loop) that generate readable expressions, example snippets behind a "?" popover (no help paragraphs in the working UI), keyboard accessible with proper a11y names.

## Numbered checkpoints
1. Editor. Done when add/edit/remove are commands with undo and errors show inline (test).
2. Links + quick actions. Done when the property picker links and the quick actions produce the documented expressions (test).
3. Self-review. Done when fidelity table (no mockup: say so) + 7-theme screenshots are in the report; Size medium -> UIREVIEW 4998y queued.

## Binding acceptance and execution
See 00-overview.md binding block; also Taskbar-safe UI, UI/UX excellence rules.
Commit rule: commit as "1.8.4b 3D: EXPR-ui ... (Claude)"; update STATE before commit/stop.
