# Task

Status: done
Id: FIX-3D-UI-review
Release: 1.8.4b
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: UIREVIEW-3D-UI
Owns: 3D UI renderer files from 3D-UI (inspector, model notice, add-model command handler); its harness check + shots
Must-not-touch: native/; docs/automation/exposed-commands.json; lane B help files; stable data

## Goal
Fix H1 + M1-M3 in planning/reports/UIREVIEW-3D-UI.md (one FIX round):
1. H1 (high): Media > Add 3D model with an unsupported file (.fbx, Draco, meshopt) must show the stated refusal message to the user (stop voiding addModelFromPicker; use the app notice/toast). Harness assert + shot.
2. M1: be honest about program preview: either the main canvas paints the same CPU 3D frame as the inspector, or show a clear notice that program preview of 3D layers is not wired yet.
3. M2: shots of empty, error, protected and locked states.
4. M3: Lights, Material and Model sections visible/usable in at least one theme shot (scroll them into view or open by default where sensible).
Shoot Mirage + Light (+ High contrast). Shared ui components only; run test/ui/qaUi.test.ts before finishing. On-screen checks in the background or on desktop 2-4 only.
