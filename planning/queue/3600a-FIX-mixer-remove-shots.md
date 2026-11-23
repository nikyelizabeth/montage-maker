# Task

Status: queued
Id: FIX-mixer-remove-shots
Release: 1.8.4b
Lane: A
Model: haiku
Agents: claude
Size: small
Depends: FIX-mixer-remove-group-return
Owns: planning/app/checks/ (one new check); docs/help/music/images/ (shots)
Must-not-touch: src/; native/; stable data

## Checkpoints
1. Harness check: add a group and a return track, open the strip menu, shot of "Delete group track…" in Mirage and Light at 1366x768 (done when check exits 0 and PNGs exist).
2. Check the confirm dialog shows counts and that Undo restores routing (done when check asserts both).

## Manager decisions
Right-click context menu on strips is skipped: strips have no context-menu infrastructure; the strip menu, Ctrl K and Edit menu cover Delete.
