## STATE (updated 2026-11-21 by claude-opus)
Last commit: e10491e48 CP1 (CP2 commit follows this STATE)
Done: CP1, CP2 (help Ctrl K section + image; harness PASS 2->3 panels, undo "Add PiP panel (BR M)"; npm test 6477 pass 0 fail; build ok)
Next action: none - task done.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-LAY-pip-command
Release: 1.6.22
Lane: A
Size: small
Depends: FIX-LAY-pip-review-b
Owns: src/shared/commands.ts (one PiP command entry); src/renderer/src/components/PipTemplatesFields.tsx; docs/spec/2026-11-03-ui-command-map.md (one row); test/fixtures/shortcut-snapshot.json (one row); test/fixtures/ui-feature-inventory.json; docs/MAP.md; docs/help/video/picture-in-picture.md; planning/app/checks/lay-pip.mjs; planning/app/shots/lay-pip-*; planning/reports/FIX-LAY-pip-command.md
Must-not-touch: stable checkout or data, automation exposure policy, runner or release scripts, preview toolbar layout, unrelated Inspector sections
Tests: typecheck, layers, commands, automation, shortcutSnapshot, uiReachability, docs:map:check, full npm test and build, lay-pip harness with --check-command

## Checkpoints

1. Apply and review the candidate patch in `planning/roadmap/tasks/FIX-LAY-pip-command.patch`. Add the command-map row and update both registry fixtures for this id. Regenerate the codebase map. Done when command, shortcut snapshot, UI inventory and automation tests pass with the same exposure allow-list.
2. Document Ctrl+K and the medium bottom-right default in the PiP help page. Run the harness at 1366Ã—768 with `--check-command`. Done when the Ctrl+K image visibly shows the command and the result confirms one new panel with undo label `Add PiP panel (BR M)`. Run full tests and build before committing.

## Manager decisions

- Place repositions an existing overlay. The Inspector and Command Search add an empty panel through the same binding. Command Search uses the medium bottom-right default.
- Use the Tools category to keep this edit internal to the app's command surfaces. The automation exposure policy does not change.
- This completes the existing review fix round. Preserve the review-loop cap and leave the preview-toolbar layout alone.

Commit each validated checkpoint with an agent-suffixed subject and update STATE before committing.
