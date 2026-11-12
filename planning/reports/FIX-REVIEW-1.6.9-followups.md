# FIX-REVIEW-1.6.9-followups — report

Agent: claude-opus
Result: done
Journey status: no journey stage changed (security/data-protection hardening and a FLAC metadata fix; no UI change).

## What and why
Closes the medium/low findings REVIEW-1.6.9 accepted but did not fix.

| CP | Finding | What changed | Commit |
|---|---|---|---|
| 1 | Combine source / undo (medium, security) | The known-Library check on `library:combine` already existed (REVIEW-1.6.9). Added: `removeCombineAdded` refuses unless the active Library is still the job's destination (`samePath(job.destRoot, currentLibrary().root)`), before anything is removed. The pure checks moved to new `src/main/library/combineGuard.ts` so tests exercise the real functions (combine.ts cannot be loaded by strip-only Node). | 3f39a79f |
| 2 | Old plain snapshots after encryption is turned on (medium, data protection) | `encryptAll` now calls `sealPlainHistory(key)`: every plain `backups/snapshots/**/<stamp>_<kind>_<n>.json` and every plain `backups/rolling/*.json` is sealed copy-over-delete (`sealPlainCopy`: write `.enc` with `wx`, read back, decrypt, compare bytes, then remove the plain copy; label sidecar moved, mtime kept so rolling retention order is unchanged). Copies protected by a project's own password are left as they are (same rule as `convertProjects`). A copy that cannot be sealed is kept; a half-written `.enc` is removed. Rolling backups were NOT handled before (only flat `backups/*.json`). docs/SECURITY.md item 8 updated. | b94d34bc |
| 3 | installPrevious guard (low) | Version must be on the fetched previous-builds list, even when that list is empty (empty refuses). The offered version/name/date come from the listed build. | 7a1bb5e9 |
| 4 | PQ-3 leftover (low) | Starter template names/hints are catalogue keys `musicTemplate.<id>.label/.hint`; `MusicTemplate` carries `labelKey`/`hintKey`; `availableTemplates(locale)` renders other locales. | 57117f31 |
| 5 | CARRY-5 leftover (low) | Already done by DAW-CARRY-5c (9c8cdce8): `src/shared/viewIntentPolicy.ts` `VIDEO_PANEL_ROOTS` per video panel, ops only from Timeline, Jobs/Preview change nothing. `test/viewIntentPolicy.test.ts` lists per-panel roots and refuses foreign roots: 5/5 pass this session. No code change. | — |
| 6 | FLAC duration (low) | Fixed (not just documented). The renderer's WAV head declares the exact frame count before any PCM, so `encodingSink` holds back the first 42 encoded bytes and writes that count into STREAMINFO (36-bit total samples) before anything reaches the plain or encrypted sink. The PCM actually received is counted; a mismatch fails the render (no file). MD5 stays unset (unchanged). Also fixed a listener leak in the stdin backpressure wait (MaxListenersExceededWarning). | a8a7c784 |
| 7 | Tracking rows | DEFERRED-FEATURES.md: PQ-5 Linux/macOS native build (not started), `MM_CI_MACOS` owner decision (cost). Note on expected first-run failures (`samplerGolden` CRLF, `polySynthNative` live-sampler host) appended to queue-hold `3484c-PROC-ci-first-green-runs.md` and `A-PROC-ci-first-green-runs-20261110-053621.md`. | final commit |

## Tests (real output)
- cp1 `test/libraryCombineKnownSource.test.ts`: 5 pass, 0 fail.
- cp2 `test/snapshots.test.ts`: 14 pass, 0 fail (incl. "turning encryption on seals two plain snapshots in place; only sealed ones remain and restore to the same bytes", real AES key via `src/main/crypto.ts`); `snapshotWiring` 5 pass.
- cp3 `test/updates.test.ts`: 33 pass, 0 fail (new: empty list refuses; offer comes from the listed build).
- cp4 `test/musicStarter.test.ts` 10 pass; `test/i18n.test.ts` + `i18nLocale` 9 pass; `npm run lint:i18n` → "lint:i18n OK".
- cp5 `test/viewIntentPolicy.test.ts`: 5 pass.
- cp6 `test/audioEncode.test.ts` + `audioQuality`: 18 pass, 0 fail. ffprobe (`probeMedia`) duration of FLAC: 1.0 s (16-bit 44.1 kHz) and 1.5 s (24-bit 48 kHz) within 1 ms; decrypted MMENC2 FLAC has STREAMINFO count 22050; short render rejected "different length", no file.
- `npm run typecheck`: clean after every checkpoint.
- Full `npm test`: tests 3686, pass 3683, fail 0, cancelled 0, skipped 3.
- `npm run build`: OK (electron-vite, main/preload/renderer built).
- `npm run docs:map` regenerated (cp1, cp2, final).

## Decisions (Codex decision)
- cp1: kept known-Libraries-only (no "folder dialog this session" path): the safer of the two options the task allowed; the renderer's combine flow already picks from the known list.
- cp1: new file `src/main/library/combineGuard.ts` (outside the literal Owns line, inside the combine module) so the security checks are unit-tested for real instead of by regex.
- cp2: failures to seal do not block turning encryption on (matches `convertBackups`); the plain copy is kept rather than deleted (keep data over delete). `sealPlainHistory` returns `{ sealed, failed }` for a future UI message.
- cp2: decryption (encryption off) does not unseal snapshots/rolling copies — they stay sealed; restoring one while encryption is off gives an encrypted project the app cannot open until encryption is on again. Pre-existing behaviour, listed as follow-up.
- cp6: a WAV head with unknown size (0xFFFFFFFF) or a non-WAV input is never patched (old behaviour); a length mismatch fails the render instead of writing a wrong duration.

## Not done / follow-ups
- `src/renderer/src/components/music/NewMusicDialog.tsx` still calls `availableTemplates()` (English). One-line change to `availableTemplates(appLocale())` so the pseudo-locale shows bracketed template names; file was not in Owns. Small follow-up for the next renderer task touching the dialog.
- Encryption OFF does not convert sealed snapshots/rolling copies back (see decision above); a follow-up could unseal them copy-over-delete in `decryptAll`.
- No UI surfaces `sealPlainHistory` failures yet.

## Deviations
- New file `src/main/library/combineGuard.ts` (see decisions).
- planning/CODEX-TASK.md, CODEX-LOG.md and CODEX-REPORT.md were already dirty on entry (runner/planning edits); per rules they are not committed by this task. Entry-dirty paths: many under planning/ (CODEX-LOG*.md, CODEX-TASK*.md, CURRENT-RULES.md, planning/app/**, shots) — untouched except my STATE/Status/log edits.

## Commits
3f39a79f, b94d34bc, 7a1bb5e9, 57117f31, a8a7c784, + final (cp7 + report).
