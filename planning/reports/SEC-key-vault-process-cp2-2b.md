# SEC-key-vault-process-cp2 — cp2a part 2b (partial)
Agent: Claude
Result: partial

## What / why
Module-by-module move from `keyring.keyFor` (raw key bytes) to `keyring.handleFor` (opaque `KeyHandle`) so a later `mm-vault.exe` backend can replace the JS backend without touching callers.

## Commits
- cbe611696 cp2a part 2b-1: all `src/main/library/*` sites (service, transfer, protect, outputs, access, store, copy, journal, vectors, embedder types) + `sealedOutput.ts`; `CryptoBackend.derive` added (HKDF sub-key, used for the vector key "mm-vec-v1").
- 7b2ae689d cp2a part 2b-2: proxies, jobs, projects (+projectFile), audioPeaks, audioSources, embedder deps, index.ts.

## Tests (real output)
- `npm run typecheck`: clean after each commit.
- cryptoBackend + chunked: 17/17 pass.
- library-protect, vectors, library-ops, library, library-prep, library-remove-original, protectedStreams: 60 tests, 60 pass, 0 fail.
- projectFile, embedder, sealedOutput, sealedWiring, sealedRouting, projectPreview, audioProtected: 64 tests, 64 pass, 0 fail.
- Full `npm test` not run (checkpoint is mid-task; run before the last commit of the task).

## Not done (remaining raw `keyFor` sites)
- audioIpc.ts (2), protectedAudioStore.ts (1): need the app key as a handle (blocker 2) and cascade into recording stores/protection types.
- projects.ts `projectCoverKey`: cover store uses raw `encryptBuffer`; moves with cp3.
- App key (`getDataKey`) as handle: ~15 callers; `crypto.ts` needs a handle variant.
- Lint ban of `keyFor` outside keyring + JS backend (after the above).
- cp2b/cp3/cp4 untouched.

## Decisions
- `CryptoBackend.derive` returns a purpose-bound sub-key (caller wipes); a vault backend may later do the dependent operation inside instead. Recorded as safest: no behaviour change for the JS backend.
- Cover key kept on the raw key with a code comment rather than widening `encryptBuffer` in this step.

## Session 3 (Agent: Claude) — cp2a part 2b-3a, commit b2f69ba39
- `protectedAudioKey` now returns a `KeyHandle`; `audioProtectionCopy`, `recordingProtectionCopy`, `derivedAudio.encryptedDest`, `audioRender.encryptedSink` take `DomainKey` (Buffer | handle).
- `CryptoBackend.sealDirect/openDirect` added (legacy MMENC1 whole-buffer AES-GCM, no AAD); `crypto.ts` `encryptBuffer/decryptBuffer` accept `BufferKey` (raw or handle), byte-identical output (interop test).
- Tests (real output): `npm run typecheck` clean; cryptoBackend + protect 6/6; protectedAudioStore, audioProtectionCopy, recordingProtectionCopy, audioProtectionMigration, audioRender, audioProtected, derivedAudio: 34 tests, 34 pass, 0 fail. Full `npm test` not run (mid-task).
- Remaining: audioIpc.ts 309/313 + recordingStore/midiRecordingStore/audioRecording, projects.ts cover key, app key (`getDataKey`) as handle, lint ban.
- DESIGN POINT (recording safety, needs senior-engineer note before coding): `RecordingWriter.pinKey` deliberately keeps a COPY of the key so a take can seal and flush after the lock. A handle is revoked on lock, so migrating recordingStore/midiRecordingStore/`safeStop` needs a vault-side "pin"/lease operation (handle that survives revoke until the flush finishes, then wiped) added to `CryptoBackend`. Safest decision: leave those sites on raw keys until that operation exists; do not weaken flush-after-lock.

Follow-ups: none needed in queue; task stays `Status: ready` (Manager 05:55 said report partial while work remains).
