# Task

Status: done
Id: FIX-NODE-comp-review
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude
Size: small
Depends: UIREVIEW-NODE-comp
Owns: src/renderer/src/components/nodecomp/, LayersPanel.tsx (locked wiring), planning/app/checks/nodecomp-ui.mjs, planning/app/shots/nodecomp-*, planning/reports/FIX-NODE-comp-review.md
Must-not-touch: native/; project format; stable data; themes

## Goal
Fix M1-M3 from planning/reports/UIREVIEW-NODE-comp.md (section "FIX"):
- M1: pass a real `locked` into NodeCompPanel. Base it on the project not being writable or the selected layer being locked, matching LayerInspector. Disable the controls.
- M2: in node-only mode, extend the Notice to say that preview and export still follow the layer stack.
- M3: harness shots in Mirage, Light and HC at 1366x768:
  - the unmapped-stack Notice;
  - node-only with Add solid and Back to layers;
  - locked / non-writable with controls disabled.
Read the shots. Lows L1-L4 are optional.
The re-review is already queued by the manager (queue-b/2150b21b-UIREVIEW-NODE-comp-fix.md). Do not queue another.
