# SEC-hardening-electron-ffmpeg-capture-dumps-c
Agent: Claude
Result: partial (cp1-cp4 done; cp5 deferred by design; cp6 needs a packaged build, follow-up queue/3600s2d)

## Commits
- df433b06 cp1+cp2
- c1bdec87 cp3
- cd26868b cp4
- (final commit) test fixes (a11y switch list, UI-layer ratchet), DEFERRED row, report, follow-up

## What was done
1. `npm run sec:updates` (`scripts/sec-updates.mjs`): Electron current vs latest, FFmpeg pin, `npm audit --omit=dev` summary; no upgrades. Real output: `Electron: 45.2.3 -> latest 45.3.2 (UPDATE AVAILABLE)`, `FFmpeg pin: 6.1.1`, `npm audit --omit=dev: 0 advisories`. Test: `test/secUpdates.test.ts` (3/3).
2. Capture protection: `src/main/captureProtection.ts` (pure decision + bookkeeping), vault options `hideFromCapture` (default on: lock screen + Security settings) and `hideProtectedFromCapture` (default off: all windows while a protected area is unlocked), applied via `setContentProtection` to existing and new windows (`ipcGuard.newWindow`), Security > Lock toggles, `security:captureSurface` IPC from `SecurityPanel` (via `store/securitySurface.ts`). Harness (unpackaged + MM_TEST_HOOKS + isolated data) never applies it; a packaged build cannot be forced off. Tests: `captureProtection.test.ts` 5/5, `securityVault.test.ts` 27/27 (new persistence test, readable while locked). No new harness run: persistence is covered by the vault test, which is the real storage path.
3. Crash dumps: already local-only and never for vault/profile folders; added `protected-open.json` marker (written while any protected area is unlocked, cleared on lock) and a start-up scrub of dumps since a crashed protected-unlocked run. `crashSetup.test.ts` 6/6. Location and deletion documented in docs/SECURITY.md.
4. Windows traces: `src/main/winTraces.ts`: `attrib +I /D` on the Library folder and protected staging folders, app recent list cleared when the last protected area locks; residual traces listed in SECURITY.md. `winTraces.test.ts` 3/3.
5. FFmpeg reduced privileges: DEFERRED (row added to planning/roadmap/DEFERRED-FEATURES.md). Node's child_process cannot create a restricted token, AppContainer or job object; it needs a native launcher or FFI in every FFmpeg launch path, which is a new process architecture needing manager approval. The senior-engineer design review was not run because nothing is being built. Cheaper partial step (protocol whitelist) is in the follow-up.
6. Packaged check: untested here (needs `dist`); follow-up checkpoint 1.

## Checks (real output)
- `npm run typecheck`: clean.
- `npm test`: `tests 4642 / pass 4636 / fail 0 / skipped 6` (after fixing two failures my change caused: a11y switch list updated for the two new switches; UI-layer ratchet 13->15 fixed by moving the IPC call into `store/securitySurface.ts`).
- `npm run lint:boundaries`: `ratchet ok`. `npm run docs:map`: regenerated (2031 files). `npm run build`: ok.

## Codex/Claude decisions
- Setting stored in the vault options (plain, readable while locked) rather than a new file, so the lock screen can be protected before unlock; no encryption or key code touched.
- Protected-unlocked is detected by polling `keyring.unlockedIds()` every 1.5 s (keyring.ts is key handling, not modified); a dump can predate the marker by up to the poll interval, so the scrub has 2 s slack.
- Recent items: the app never adds any; the shell's Recent folder from common dialogs cannot be removed (documented).

## Deviations / not done
- No in-app harness run for the toggle (unit test of the real vault path used instead).
- cp5 deferred, cp6 untested.

## Manager: delete
none
