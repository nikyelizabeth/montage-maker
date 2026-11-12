# REVIEW-guest-from-lock-ipc
Agent: Claude
Result: done

Reviewed `profiles:guestFromLock` (src/main/index.ts:1334), `startGuestSession` (src/main/pickerRole.ts:67), `guestEnabled` in `profiles:accountInfo` (index.ts:1310), and the test in test/accounts.test.ts:71. Review done directly by the agent against the code (no sub-agent run; change is ~12 lines, no new process/storage).

## Verdict: no blockers

1. **No renderer input.** Handler is `async () =>`; the only inputs are main-process state (role, privacy file, account settings, `runningWork()`). Nothing from the renderer reaches `launchProfile`/spawn args (the guest id comes from `createGuestFolder`).
2. **Allowed while locked, reveals nothing.** Returns only `{ok}` or a fixed error string; no ids/profile data. `runningWork() !== 'none'` is checked before `lifetimeEnding`, `invalidateAfterMidiFlush`, `shutDown` (test asserts ordering).
3. **Hidden/guest refused.** `getRole().kind !== 'profile' || isGuestRole()` and `readPrivacy().hidden` and `!settings.guest` all refuse; `guestEnabled` uses the same conditions, so no tile is offered that would be rejected.
4. **Existing guest rules reused.** `startGuestSession` re-reads the setting, calls `createGuestFolder` then `launchProfile({guest:true})` — the picker's Guest-card path; `sweepGuests` (startup/picker) unchanged. Session starts after `shutDown('logout')`.
5. **Never windowless.** `startGuestSession` errors are caught -> false -> `startPickerProcess()` before `app.quit()`.

## Ranked recommendations (non-blocking, deferred)
1. The current process still counts in `runRegistry.liveProfiles()` while it launches the guest, so at the process cap (`DEFAULT_PROCESS_CAP`) the guest launch returns `cap`, the user lands in the picker, and a guest folder is left until the next `sweepGuests`. Safe (no data kept, swept later) but the picker shows no cap message. Low.
2. The test is source-text based (like the neighbouring handler tests); a behavioural test needs the Electron main harness. Low.
3. `shutDown` failure is swallowed (same as `switchFromLock`); consistent, no change.

No code change needed; no new test added.
