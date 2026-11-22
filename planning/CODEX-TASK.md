## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (TL-retime-ui)
Done: cp1 audit, cp2 editor + applyRamp + harness PASS, cp3 design:check/inventory/MAP
Next action: none; UIREVIEW may Read planning/app/shots/tl-retime-*.png
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Id: TL-retime-ui
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: TL-retime-map
Owns: src/renderer/src/components/ClipInspector.tsx (Speed/ramp section); shared graph/curve editor reuse if present; src/renderer/src/store/ clip speed ramp session state; src/shared/commands.ts additive ramp commands; menus; tests; harness shots under planning/app/shots/tl-retime-*
Must-not-touch: lane B help pages (TL-help-tutorials); TimelineView JL drag (TL-jl-drag); multicam; docs/automation/exposed-commands.json; stable data; runner scripts
Tests: npm run typecheck; targeted store/component tests; npm run design:check if UI library touched; harness via planning/hw.ps1 check for curve edit; full npm test + build before final if last A of stage
Patent: none

# Goal
**Speed curve editing UI**: handles/presets + numeric edits reuse shared graph editor/Inspector; one gesture = one undo; duration/audio consequences visible before apply; cancel/reset safe. Quick shows that advanced remap is modified.

# Acceptance
- Curve edit undo/reopen; Quick/Standard/Pro consistent (no hidden data).
- Harness shots on desktops 2/3/4; menu row present; page selector left-only.
- Nothing in exposed-commands.json.

# Done when
Targeted + harness quote real PASS; typecheck green; UIREVIEW can Read shots.

# Checkpoints
1. Audit contract Owns + existing ClipInspector Speed UI. Done when UI plan named.
2. Implement curve editor wiring + commands. Done when tests + harness PASS quoted.
3. design:check / inventory as required; commit.

# Manager rules (1.8.0 Advanced timeline part 1)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.0.

# Manager decisions
- Old 4818 â†’ this Id. Help pages land in TL-help-tutorials (lane B) after UI exists.
- Platform fit: reuse shared curve/graph + command registry; no second inspector.
