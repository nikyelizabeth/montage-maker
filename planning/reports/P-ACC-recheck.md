Task: P-ACC-recheck · Result: done

Changes:
- `docs/HANDOFF.md`: Verification log entry (the only committed file). No source changed, so no new tests.
- `planning/app/start.ps1` (not committed, planning tooling): new `-Lock` switch sets `MM_ENABLE_LOCK=1`, which turns the single-instance lock and guard pipes on in an isolated run.
- `planning/app/checks/p-acc2-*`: check scripts (CDP runner with port argument that also works in the script-free picker, file drop, close window, crash, poll-until-gone).

Commits: a5c362a Profiles: accounts and guest in-app recheck

Checks: no code changed, so no typecheck or tests run. `npm run build` ran once to start the app.

Agent findings: none consulted.

Deviations / open questions:
- Project save: the native Save As dialog cannot be driven, so the guest project was saved with `window.api.saveProject(project, { filePath })` into the guest folder. The app then still asked "Save changes?" on sign-out; I chose "Don't save".
- Window X: used CDP `Page.close` (and not a real X click). The closing of the app and the wipe followed. A `.ps1` to send a real close message was refused in unattended mode.
- Close-then-wipe timing: the folder was already gone when my poll started (a few seconds after closing), so the delay is under that; the exact figure was not measured.
- A scripted `form.requestSubmit()` on the Create account form did nothing; a real mouse click on the button worked (the form is read in will-navigate). Not a product bug as far as I can tell (programmatic submit has no user gesture); no fix made.
- `stop.ps1` found nothing to stop for the guest process (no "stop:" output); the crash was made with CDP `Browser.crash` instead. Worth a look if `stop.ps1` is relied on for `-Profiles` runs.

In-app checks (shots `planning/app/shots/p-acc2-*.png`):
1. Create account, sign in, non-admin, own empty Library, no admin settings: pass (`p-acc2-03-signup-form.png`, `-05-casey.png`, `-06-casey-manager.png`, `-07-casey-library.png`). Casey is `isAdmin: false`, no grant/revoke/Add profile/"New accounts and Guest…"; `setAccountSettings` refused; Profile name prefilled "Casey".
2. Guest with real project: pass (`-08-guest-media.png` 2 items, `-11/-12/-13` sign-out prompts). Folder (71 files) gone after sign-out; second Guest has a new id and 0 media (`-15-guest2.png`).
3. Window close as guest: pass, folder gone within the poll window.
4. Crash sweep: pass. With `start.ps1 -Lock`, guest process crashed (folder left behind after 8 s), restart: leftover folder removed at start (`-16-picker-after-sweep.png`).

Manual checks needed: the real window X button and the native Save As dialog in a guest session (neither can be driven here).
