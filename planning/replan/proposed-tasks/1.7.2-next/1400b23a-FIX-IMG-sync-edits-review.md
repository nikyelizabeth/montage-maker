# Task

Status: queued
Id: FIX-IMG-sync-edits-review
Release: 1.7.2
Lane: A
Model: sonnet
Size: small
Depends: UIREVIEW-IMG-sync-edits
Owns: src/renderer/src/components/image/ImageWorkspace.tsx; planning/app/checks/image-sync-edits-ui.mjs; docs/help/image/sync-edits.md
Must-not-touch: stable checkout/data; src/main; exposed-commands.json

# Goal
Fix review findings from planning/reports/UIREVIEW-IMG-sync-edits.md.

# Checkpoints
1. M2: disable "Copy settings" (or show "Nothing to copy yet") when `presentSyncGroups(stack)` is empty. Done when the harness shows no "Settings copied" note on an unedited picture.
2. L1: show the "Choose at least one other picture" error inside the dialog. L3: show a busy label while the picker is open.
3. M1: extend the harness check to shoot the populated checklist (after an Adjust edit) and the post-sync note; Read both images; refresh the help image.
Tests: image-sync-edits test + typecheck.
