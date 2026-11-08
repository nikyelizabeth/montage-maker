Task: T9-profiles-design-update-and-report-archive · Result: done

## Changes
- `docs/spec/2026-11-01-user-profiles-design.md`: replaced with `planning/designs/user-profiles.md` (data location per profile, fixed encrypted slots in `profiles.bin`, random folder ids + decoys, required password for hidden profiles, no name leaks). +12/−5 lines.
- `.claude/commands/next.md`: the pre-existing change (report archive step to `planning/reports/<Id>.md`) is now committed.
- `docs/PHASE-D-INTEGRATION.md`: not changed. Its profiles section doesn't mention `profiles.json` and already has a D8 line, so step 3's condition wasn't met.

## Commits
- `23e70b1` Docs: profiles design update (data location, hidden profiles); /next archives reports

## Checks
- `git status` before starting: only `.claude/commands/next.md` was modified, as expected. Working tree clean after the commit.
- Typecheck/tests not run: the change is docs/workflow only and touches no code.

## Deviations / open questions
- Small wording gap, left alone because it's outside step 3's condition: the integration doc's D11 line says "notifications suppressible", while the design says "suppressible for hidden profiles". The planner can tighten it if they want.
- A first `cp`-based shell command was denied by the permission mode, so the spec file was written with the Write tool instead. The content is identical to the planning design.

## In-app checks
none (no UI change)

## Manual checks needed
none
