# Task
Status: ready
Model: sonnet
Agents: claude
Id: POLISH-R12b-combined-review
Release: 1.6.12
Lane: A
Size: small
Depends: FIX-R12b-combined-review
Owns: src/renderer/src/components/music/modulationPanel.tsx, src/renderer/src/components/music/fx/InsertEditor.tsx, src/renderer/src/components/music/snapshotPanel.tsx, src/renderer/src/components/music/referenceMatchPanel.tsx, src/renderer/src/styles (those selectors only)

## Goal
Low-severity polish from planning/reports/UIREVIEW-R12b-combined-1.md (visual polish backlog; self-check with shots).

## Checkpoints
1. Follower card: "Listens to" label on the same baseline as Attack / Release; badge reads "Audio follower" like the Type list
   (or the list says "Follower"). Done when the card shot is Read.
2. Multiband: knob labels on one line (e.g. "Threshold" under a "Band 1" row header) so values align. Done when the shot is Read.
3. Snapshots: optional "Snapshot A/B" entry in the strip context menu (same command as the menu row). Done when a check clicks it.
4. Reference match: visible "Strength" label before Gentle / Normal / Full. Done when the shot is Read.

## Manager decisions
- Polish only; no behaviour change.
