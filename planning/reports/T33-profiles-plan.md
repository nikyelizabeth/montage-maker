# Report

Task: T33-profiles-plan
Result: done

## Changes
- `docs/spec/2026-11-02-profiles-plan.md` (new): profiles build plan. Sections: architecture review, path/global-state audit table, process model (picker / profile / legacy roles, handoff), registry `profiles.bin`, admin and visibility, switching and sign-out policy, sharing, cross-process coordination, migration, Free-limit hook, threat model, senior review (section 10 binding), decisions for the owner (12), tasks P0-P15 in four stages, acceptance.
- `docs/HANDOFF.md`: "Exact next step" now points to the profiles plan, task P0.

## Commits
- 1b5a027 Docs: user profiles build plan (senior-reviewed)

## Checks
Docs only; typecheck and tests not run.

## Agent findings
`senior-engineer` (once): proceed with changes. Five blockers, all applied in section 10:
1. No secret may cross between processes. The profile process shows its own lock screen. Hidden profiles get only a location, through a protected channel chosen by the P0 spike.
2. The picker needs its own userData, not profile 1's.
3. Liveness and locks use a per-process named pipe, not pid or lock files.
4. `autoInstallOnAppQuit` is forced off while other profile processes are live, and one process owns updating.
5. The hidden-slot crypto gets a written review before the registry is built.

Also adopted:
- A machine-wide export semaphore.
- A per-profile AppUserModelId, with jump lists off.
- A second guard inside the data folder.
- DPAPI loss on moved folders.
- Profile 1 cannot be truly hidden.
- Staging cleanup (H1) is scoped per folder id and lands first.
- Real-path lock tests, because the lock is skipped under `MONTAGE_USER_DATA`.

## Deviations / open questions
- Other profiles live in a sibling folder (`Montage Maker Stable Profiles`), not under profile 1's folder as the design doc says. Reason: nesting would put them in profile 1's wipe, backups and scans, and profile 1 stays untouched. This is decision 2.
- Migration is lazy: nothing changes until the user adds a profile (decision 1).
- Other defaults to confirm are listed in plan section 12 (12 items). Examples: protected jobs pause on sign-out by default, 4-process cap, one heavy job at a time across profiles.
- HANDOFF's old next step still named TSM task A4, but recent commits show the stage E recheck done. I replaced it as the task instructed, and I did not verify TSM completion beyond the commit log.

## In-app checks
none

## Manual checks needed
none (read the decisions list, plan section 12)
