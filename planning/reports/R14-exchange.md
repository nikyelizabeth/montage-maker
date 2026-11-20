# R14-exchange: stem/project exchange package (MU-9)
Agent: claude-opus
Result: done
Journey status: no journey stage changes. The package format and engine are finished but not yet reachable from the UI; the follow-up 4001gb adds the commands.

## What and why
MU-9 asks for a song exported as labelled stems + MIDI + a small manifest (tempo map, key, markers, track names) that other DAWs can import as files, and read back into Mirage. A protected song's package must be encrypted.

- `src/shared/exchange.ts` (new, pure): format `montage-mirage-exchange` v1. Manifest types, strict `validateManifest` (limits, finite numbers, allowed kinds/extensions, no duplicate files), `planEntryFiles` (safe, unique file names: `stems/<track>.<ext>`, `midi/<track>.mid`; protected: opaque `data/NNN.mmx`), `isSafeEntryPath`, `safeFileBase` (Windows reserved names, `:/\?*` etc., dot-only names).
- `src/main/exchange.ts` (new): `writeExchangePackage(dest, input, protection?)` and `openExchangePackage(dir, keyFor?)`.
  - Folder package. Plain: `manifest.json`, `exchange.json`, stems/, midi/. Protected: every entry and the manifest are MMENC2 (existing `encryptChunked`, area key + domain id) written from memory, so no plaintext and no track name lands on disk. The only plain file is `exchange.json` `{format, version, protected: true}`.
  - `sourceProtected` without a key is refused before anything is written (no plain fallback).
  - Atomic: built in `<dest>.part-<hex>`, renamed into place; an existing destination is never overwritten; a failure removes the part folder.
  - Entries are produced one at a time through `data()` callbacks, so only one stem is in memory at a time.
  - Read: marker + manifest validation, manifest size cap (4 MB), entry paths re-checked against the package folder, every entry's plain size + SHA-256 verified (changed, cut or swapped files are refused, even under the same key). A protected entry must carry the manifest's domain id. Locked area (`keyFor` → null) gives "Unlock the protected area…", and nothing is decrypted.
- Help: `docs/help/music-video/stem-exchange.md` now describes the format and its protection truthfully and says there is no button yet. The offline help was regenerated (`npm run help:offline:gen`).

## Touched modules
core (`src/shared/exchange.ts`), services (`src/main/exchange.ts`; uses `chunked.ts` only), tests, help. I read src/shared/README.md and src/main/README.md: shared stays pure (hashing and I/O are in main), and the protected-data invariant holds.

## Checkpoints
1. Package write/read round-trip: `test/exchange.test.ts` (plain round-trip, safe names, never overwrite, cleanup on failure, tampered/cut/escaping refused). PASS.
2. Help + protected path: encrypted fixture tests (no plaintext/names in any file; marker only; round-trip with key; locked/wrong key/swapped/foreign-domain/plain-manifest-substitution refused; protected source without key refused). PASS. Help page updated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/exchange.test.ts`: tests 7, pass 7, fail 0.
- `npm run typecheck`: clean.
- `npm run lint:boundaries`: only warnings that were there before (2 direction warnings in ortRuntime/env.d.ts, existing cycles); nothing from exchange.
- `npm run docs:map`: regenerated (2578 files), committed in cp1.
- Full `npm test`: tests 6034, pass 6024, fail 0, cancelled 0, skipped 10.
- `npm run build`: ok (built in 748 ms / 25 ms / 1.56 s).
- In-app harness: not run. There is no UI in this task, so there is nothing to screenshot. The follow-up does it.

## Commits
- c9ef496f1 cp1: module + tests + MAP
- (this commit) cp2: help page, offline help regenerated, report, follow-up, STATE/log

## Codex decisions / deviations
- Folder package instead of a zip: plain packages must import into other DAWs as ordinary files, and this needs no archive dependency.
- Owns lists `docs/help/**/exchange*`. The existing help page is named `stem-exchange.md`, and I edited it as the obvious target. `src/shared/offlineHelpPages.generated.ts` (outside Owns) is regenerated output of that page. Other help md files were all committed, so the regeneration only reflects committed text, though the diff also picks up earlier unregenerated pages (116 lines).
- COVERAGE.md / OFFLINE-INDEX.md / music-video/README.md rows (outside Owns) still say "not in app / stub". That is still true, so I left them, and the follow-up updates them.
- Plain-package import into third-party DAWs is not tested. The help says so.
- The help says "a later update" without a version number, because the old text's "1.6.15" was already out of date.

## Follow-ups
- `planning/queue/4001gb-R14-exchange-ui.md`: IPC + commands + import into the song + help/shots + UI review.

## Deferred risks
- `encryptChunked` seals one whole stem buffer in memory (one stem at a time). A streaming `ChunkedWriter` path for very long stems is an option for the follow-up if memory matters.
