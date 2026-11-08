Task: FIX-rec-stop-on-quit-logout · Result: done

Commit ca486f7. Quit and logout now call stopRecordingSafely (reasons quit/logout) in shutDown() and the linger logout, waiting up to 5 s for the take to be finalised. Typecheck clean; test/recordingLock.test.ts 6/6. Full suite and build not run. The index.ts wiring has no automated test. Blockers 3-6 untouched. Manual: quit and sign out while recording, then check recovery (also protected profile).
