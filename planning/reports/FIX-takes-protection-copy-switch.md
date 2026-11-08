Task: FIX-takes-protection-copy-switch
Result: partial

Completed: missing/damaged journals for existing profile-encrypted recordings can be rebuilt with protected/domain after authenticating encrypted track blocks with the profile key. Locked recovery refuses Keep before creating output. Recovered audio stays sealed. Added a regression covering locked and unlocked recovery.

Remaining: project ownership at capture; crash-resumable background copy, verification and reference switch for track blocks and WAV derivatives; locked-project pending list; protected project/profile key resolution for playback and render (the current mmlib resolver is Library-area-only); peak cleanup; original-file notice and confirmed deletion; end-to-end tests and security documentation.

Commits: 0682d33
Checks: typecheck and development build passed; recording tests 15/15. Full npm test: 2150 total, 2146 passed, 3 failed, 1 skipped. Failing assertions: disabled arrangement in saved layout, main-process owner/lock wiring, and shutdown layout-save wiring. In-app checks: none.
Release QA gate remains closed.
