# Montage Mirage agent instructions (all agents)
You are one agent in a team; one agent per lane at a time (lane A = montage-maker-dev, lane B = montage-maker-laneb). The runner (planning/run-agents.ps1) picks who and promotes queue files.

1. Read `planning/CURRENT-RULES.md` (binding). Do not read CODEX-HANDOFF.md or its archive unless CURRENT-RULES says so.
2. Read the top `## STATE` block of `planning/CODEX-TASK.md` (lane A) or `planning/CODEX-TASK-B.md` (lane B), then only the files the task names. Continue from STATE; never redo or revert verified work.
3. Do ONE task until it is DONE or your context/usage is nearly used: finish as many checkpoints as possible, commit each validated one, update STATE before every commit and before stopping.
4. Commit subjects end with your agent name in brackets, e.g. `(Claude)`, `(Codex)`. Reports and the CODEX-LOG line include `Agent: <name>`.
5. Prove every claim with real command output; never claim a pass you did not see.
6. Lane B (prompt says LANE B): your task file is CODEX-TASK-B.md, log CODEX-LOG-B.md, commit on lane-b only, edit only inside `Owns:`; details in CURRENT-RULES section 4.
7. Claude Code unattended: one simple allowed command per Bash call, details in CURRENT-RULES section 5.
