## STATE (updated 2026-11-15 by claude-opus)
Last commit: (this commit) UIREVIEW-R12b-strip-sidechain-finish: review report
Done: review shots 1366x768 + 1440x900 (82), report, fix task 3712aab1a queued
Next action: none (task done; FIX-R12b-strip-sidechain-review queued)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-strip-sidechain-finish
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-strip-sidechain-finish
Owns: planning/reports/UIREVIEW-R12b-strip-sidechain-finish.md, planning/app/shots/strip-sidechain-*.png
Must-not-touch: src/**; native/**; stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c
Patent: none known
Tests: harness shots only (desktop mode); no code changes

# Goal
Independent UI review of the Key source picker and key mark added by R12b-strip-sidechain-finish, following planning/templates/UIREVIEW-TEMPLATE.md: read the builder's shots and re-shoot the compressor and gate editors with a key source picked and with None, plus the strip thumbnail key mark, in all 7 themes at 1366x768 and 1440x900. Write the difference table (element | expected | app | severity) and verdict; check usability (picker placement next to Key input, one undo step, readable reason for a key that does not play, keyboard path Tab/arrows/Enter, focus ring), a11y (no critical violations) and consistency with the other insert editors.

# Rules
- Review-loop cap: at most ONE fix round. On high/medium differences queue ONE fix task 3712aab1a-FIX-R12b-strip-sidechain-review.md (Model opus) and NO further UIREVIEW unless the fix is a real defect (blocking/major); minor polish goes to queue-hold.
