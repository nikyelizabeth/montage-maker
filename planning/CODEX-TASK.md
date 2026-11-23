# Task

Status: done
Model: opus
Id: UIREVIEW-EXPRb
Release: 1.8.4b
Lane: A
Size: small
Depends: EXPRb
Owns: planning/reports/UIREVIEW-EXPRb.md, planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline
Platform fit: Reuses Modulation dialog, shared TextField/Switch/Select/Popover/Button; Registers held commands expr.edit / expr.enable / expr.disable; Specialised: Music Video + Labs picture modulation only; New shared pattern: no.

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: the "Expressions" section at the bottom of the Music Video Modulation dialog (ExpressionsSection): row = setting name, Expression field, On switch, Remove; "Expression for [setting] on [target]" add line; "?" help popover.
No mockup board exists: judge against docs/spec/ux-guidelines.md, the shared components and the Modulate picture section above it.
Evidence: planning/reports/EXPRb.md and shots planning/app/shots/expr-valid-1366x768.png, expr-error-1366x768.png. Harness: planning/app/checks/expr-field.mjs.

UX check: duplicate controls (On switch vs Ctrl K expr.enable/disable), tier (Advanced), error text inline and readable, row alignment when an error line shows, "?" help content, empty-expression behaviour, keyboard/focus (Enter and blur commit, Escape reverts), 1366x768 usability, all themes (owner 2026-11-09 15:03: shoot every theme before verdict), never says "After Effects".

## Checkpoints
1. Read EVERY app shot yourself (extend the harness for the other themes) and the standing rules in planning/CURRENT-RULES.md.
2. Write planning/reports/UIREVIEW-EXPRb.md: verdict PASS or FAIL, then a table: element | expectation | app | difference | severity (high / medium / low).
3. If any high or medium difference: write ONE fix task `planning/queue/EXPRb1a-FIX-EXPRb-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from EXPRb, Depends: UIREVIEW-EXPRb). Review-loop cap: minor polish goes to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- Expressions are scalar, own dialect, errors fall back to the setting's own value; no new commands are exposed to automation.


## Moved from lane B (2026-11-23T01:07:25)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

