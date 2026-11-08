# REVIEW-1.6.8-lock-screen-ipc

Agent: claude
Result: done
Scope: commit f7f40c49 (profiles:chooser, profiles:switchFromLock), renderer LockScreen/LoginTiles. Read-only review; no code changed. Typecheck: `tsc --noEmit` clean (no output).

## Checks
1. **chooser — PASS.** `src/main/index.ts:1313-1318`: guest / non-profile process → `manager()` null (`:1281-1286`), hidden profile → `readPrivacy(...).hidden`; both return `{self:null,tiles:[]}`. `peekVisible` (`profileRegistry.ts:112`) only reads the visible array; `decode` (`:459`) parses header fields, no key derivation or hidden-slot decryption, so hidden profiles are neither listed, counted nor affect timing. `chooserTiles` (`src/shared/loginChooser.ts:19-29`) builds exactly `{id, displayName, avatar?, protected}`; unlisted / expired "for a while" entries dropped via `listedNow` (covered by `test/loginChooser.test.ts:34`). Nothing inside another profile's folder is read; `protected` is `null` for others.
2. **switchFromLock data safety — PASS (no change needed).** `index.ts:1321-1330`: refuses unless profile role and not guest; refuses when `runningWork() !== 'none'` (`:503`: any running/queued job, protected or not). It then runs the same path as the signed-in Sign-out "pause": `shutDown('logout')` (`:3017-3048`) = MIDI flush, `stopRecordingSafely` (recording finalised), `saveJobsNow`, `flushMeta`, keys dropped, staging cleared. Dirty projects: the renderer autosaves 1 s after every change (`App.tsx:541-550`); protected projects are flushed at lock time (`finishProjectLocks` → `flushWindow`, `index.ts:694`), and the sealed autosave is offered back on next start. The picker reopens, so the next entry is locked; the call reveals and unlocks nothing. Equivalent to the existing sign-out/quit behaviour, so no extra refusal or test added.
   - Low, pre-existing, not introduced here: for an *unprotected* project the lock effect's cleanup (`App.tsx:549-550`) cancels a pending 1 s autosave timer, so edits made within ~1 s before locking are not in the autosave. Same for lock followed by quit. Not fixed (would touch auto-lock / App lifecycle, out of Owns); noted for the owner/QA.
3. **Preload — PASS.** `src/preload/index.ts:409-410`: `chooser()` and `switchFromLock()` take no arguments; the main handler takes none, so the renderer cannot choose the target (the picker, not this call, selects the profile).
4. **Allowed-while-locked flag — PASS.** The f7f40c49 diff adds `, true` to exactly the two new handlers (`index.ts:1318`, `:1330`); other `true` flags (`:1310`, `:1503`, `:1524`, existing handlers) predate it.
5. **Renderer — PASS.** `LockScreen.tsx:61-83` stores only the `ChooserTile[]` and `self`; `LoginTiles.tsx` renders name, avatar and `tileKind` ("Profile"/"Protected"/"Open"); no paths, recent projects or settings of other tiles.

## Findings
Critical 0, high 0, medium 0, low 1 (above, pre-existing).

## Follow-ups
None queued. Optional: a unit test for the `switchFromLock` refusal needs the main-process harness; not added (handler logic reuses `runningWork`, already covered by signOut tests).
