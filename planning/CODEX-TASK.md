## STATE (updated 2026-11-22 by claude)
Last commit: see git log (3D-UI)
Done: CP1 contract audit, CP2 viewport + inspector + media.addThreeDModel, CP3 harness shots (7 themes) + typecheck
Next action: none for this task; manager places queue-hold/2150b20-UIREVIEW-3D-UI-waiting.md
Failing: none (full npm test not re-run end to end after the commands.test.ts list fix; affected files 34/34)
Files in progress (uncommitted): none

# Task

Status: done
Id: 3D-UI
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude,cursor
Size: large
Overlap-ok: yes
Depends: 3D-scene-render, 3D-assets-export
Owns: src/renderer/src/components/scene3d/ (new viewport + orbit/dolly tools); src/renderer/src/components/inspector/ (3D camera/light/material/import sections only â€” agreed paths in 3D-contract); src/shared/commands.ts + menuModel.ts (register 3D commands once); test/ui or harness planning/app/checks/ for 3D UI only if needed; planning/app/shots/3d-* (via harness); docs/MAP.md if regenerated; planning/reports/3D-UI.md
Must-not-touch: docs/help (lane B UIREVIEW/help); node graph UI (NODE-comp); expression UI (EXPR); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; second page selector; removing menu row
Tests: npm run typecheck; relevant unit tests; harness via planning/hw.ps1 for viewport/inspector (all 7 themes evidence in report or follow-up); design:check if tokens; full npm test + build before final if CSS/tokens
Patent: none

# Goal
Ship **3D viewport + inspector UI**: orbit/dolly, camera/light/material/import controls, empty/error/protected states, command registry entries. Fold old 4998m + 4998o. Reuse shared components/tokens; help text behind â€œ?â€ only.

# Acceptance
- Viewport shows 3D-enabled layers; tools undoable; menu row intact; one left page selector only.
- Inspector covers camera/light/material/import; FBX refuse and unsupported extension notes honest.
- All themes readable; taskbar-safe; zero critical a11y on new UI.
- Protected refuse honest; decoy cannot open new 3D channels.
- Feature inventory updated; Ctrl K finds new commands.

# Done when
Harness shots + typecheck; report lists theme evidence; ready for UIREVIEW-3D-UI.

# Checkpoints
1. Audit 3D-contract Owns for exact renderer paths. Done when disjoint from NODE/EXPR/help.
2. Implement viewport + inspector + commands. Done when acceptance met.
3. Harness shots (desktops 2/3/4); typecheck; commit.

# Manager rules (1.8.4b 3D + node + expressions)
- Additive only; protected plaintext forbidden; no fake tracker; no network without opt-in.
- RT audio never waits; nothing in exposed-commands.json; decoy unchanged.
- PREP asks manager for runner version; R Depends PREP + R-release-1.8.4.
- All-themes gate for UI tasks.

# Manager decisions
- Merge viewport + inspector into one UI task; one UIREVIEW covers both (review-loop cap).

## Manager notes
- GPU path stays gated (3D-scene-render-b CP4); build on the software path. Shared ui components; run test/ui/qaUi.test.ts before finishing.
