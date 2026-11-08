Task: T34-6-profiles-build-step-6 (plan task 6 = P5, launcher and picker role) · Result: partial (core done; three pieces are helpers or deferred, see Deviations)

## Changes
- `src/main/launcher.ts` (new, pure): command lines carry only folder id, random handoff pipe name and a project path (builders throw on anything else); strict one-shot handoff message over a child-created pipe (`receiveHandoff` / `sendHandoff`, ack required, sender's key buffer zeroed); `launchProfile` (already running → `open:` line; process cap; spawn + handoff + ack); picker prefs (`picker.json`); `chooseStart` (auto-open only for one listed profile with auto-open on and no hidden profile possible); `profileAumid` / `pickerAumid`; `shouldLinger`.
- `src/main/pickerRole.ts` (new): the picker process. Reads the registry, auto-opens or shows a plain native list (stand-in for the P7 window), spawns the profile process, exits. Never handles a secret. `startPickerProcess` for sign-out.
- `src/main/profileContext.ts`: `resolveRole` (a registry on disk makes a plain start the picker), `profilesRootFor` (`MM_PROFILES_ROOT` for isolated runs), `userDataFor` root override.
- `src/main/profileRegistry.ts`: `peekVisibleSync` (start-up needs profile 1's folder before anything async can run).
- `src/main/index.ts`: role/userData selection, per-profile and picker AUMID, jump list cleared in profile mode, guard pipe now answers `open:<project>` for a running profile, picker branch in `whenReady`, handoff receive in profile processes.
- `test/launcher.test.ts` (new, 14 tests); docs: HANDOFF (Completed + Verification), CHECKLIST E0 line, plan section 13b (P5 entry).

## Commits
d510c16 Profiles: plan task 6: launcher and picker role (P5)

## Checks
- `npm run typecheck`: clean.
- `test/launcher.test.ts` 14/14; `profileContext` and `profileRegistry` tests pass (31 total in that run).
- `npm run build`: ok. Full `npm test` not run (not a stage end, per CLAUDE.md).

## Agent findings
None consulted (not asked for; P5 is not a stage end).

## Deviations / open questions
- Hidden profiles cannot be located yet: the profile process finds its folder by reading the registry synchronously (needed because `userData` and the lock are set at top level). A hidden profile's location lives only in its encrypted slot, so that needs the handoff (message fields exist) plus an async start-up. Left to P10; recorded in plan 13b.
- The handoff currently carries only the project path (no secret, per section 10.1).
- Sign-out starting the picker (`startPickerProcess`) and windowless keep-running (`shouldLinger`) exist as tested helpers with no caller: the sign-out dialog and job policy are P7.
- Picker window is a native message-box list (max 8 profiles), a stand-in for P7. Nothing writes `picker.json` yet (auto-open stays off until P7/P8).
- `planning/app/checks/t34-6-legacy.js` is gitignored (not committed).

## In-app checks
- Legacy start unchanged (isolated fresh data): normal window, title "Montage Maker", first-run setup dialog. PASS. `planning/app/shots/t34-6-legacy.png` (looked at by eye).
- NOT checked in the real app: the picker role, a profile process launched by the picker, the already-running route. No registry fixture exists until P6; covered by unit tests with real pipes and fakes.

## Manual checks needed
None yet (no user-visible profile feature until P6/P7).
