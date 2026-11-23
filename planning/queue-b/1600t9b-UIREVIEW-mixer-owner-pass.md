# Task

Status: ready
Id: UIREVIEW-mixer-owner-pass
Release: 1.8.4b
Lane: B
Model: opus
Agents: claude-opus
Size: small
Depends: FIX-mixer-layout-owner-pass
Owns: planning/reports/UIREVIEW-mixer-owner-pass.md, planning/design/DESIGN-DECISIONS.md (append only)
Must-not-touch: src/, native/, stable data

## Goal
Independent review (template planning/templates/UIREVIEW-TEMPLATE.md) of the Mixer owner pass. Read planning/designs/concept/MixerV2.png, the owner photos planning/reports/owner-shots-20261122/mixer-*.jpg and the app shots planning/app/shots/mixer-owner-*.png (Mirage, Light, High contrast; 1920x1080 and 1366x768; docked and undocked). Write a difference table and verdict. Check the nine items of FIX-mixer-layout-owner-pass (strip packing + Master, tools layout, no unfinished assistant, WIDTH label, numeric font, tab single line, empty slot "+", Pan caption, group/return colour bar).

## Rules
One review + at most one fix round (review-loop cap). Mixer V3 redesign items are not defects of this pass.
