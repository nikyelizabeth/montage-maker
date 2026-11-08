# DAW-D9 7b-i: derived-audio destination and retention (design, Claude, 2026-11-06)

Scope: give `deriveAudio` (src/main/derivedAudio.ts, DAW-C12) its first production path, starting with instrument freeze (`planInstrumentBounce`). No new process, no new encryption policy: it reuses `plainDest`/`encryptedDest`, `registerProtectedAudioOutput`, `protectedAudioKey`, `renderJobs`.

## Destination
- Plain profile: `<userData>/derived-audio/<projectId>/<sourceId>.wav` via `plainDest(dir)`. Folder is created on demand (mkdir recursive) and lives under the isolated userData (MONTAGE_USER_DATA in tests).
- Protected profile (audio domain present): same folder, `<sourceId>.wav.mmenc` via `encryptedDest(dir, domain, () => protectedAudioKey(domainHex))`. Before the sink opens, `registerProtectedAudioOutput(domainHex, file)` is called exactly as the mix render does (audioPlaybackIpc.ts:248), so the outputs manifest knows the file. Locked profile => the existing "unlock" error, nothing written.
- Video-only projects: the IPC refuses (no music section), never starts the audio service.

## Ownership and retention
- The new `MusicSource.ref` is the absolute file path; the renderer commits `made` through the existing derived commands batch (add source, add clip, mute original) = one undo.
- Undo removes the clip/source from the project but leaves the file (orphan, safe: keep data over delete). Redo re-uses it.
- Orphan sweep: on project close, delete files in `derived-audio/<projectId>/` whose id is not referenced by the saved project. Never sweep while the project is open or dirty. (Implemented in a later checkpoint; until then orphans are only wasted disk, never lost data.)
- Bundle/export-project inclusion: out of scope for 7b; referenced derived files are ordinary music sources, so they follow whatever the music-source bundle path already does. To be verified, listed as a risk.

## IPC
`audio:derive:instrumentBounce` (handle in main, preload `window.mm.audio.deriveInstrumentBounce`), input: project music section + clip/track ids (validated), output `{ok, made, bytes}`. Plan built in main with `planInstrumentBounce` + `buildInstrumentScore`; render through `renderJobs(service).add` so progress/cancel show in the jobs panel. Renderer menu item "Freeze track" visible only under FLAGS.musicStudio AND the instrument render being production-enabled (today still test-hook `instrumentsOn`).

## Questions for the reviewer
1. Is `<userData>/derived-audio/<projectId>` acceptable for plain, or must derived audio live beside the project file?
2. Is leaving orphans until close-time sweep safe for protected profiles (manifest entry for a swept file)?
3. Any plaintext-leak path in reverse's in-memory step or the job's temp naming?

## Senior-engineer review (Sonnet, once): proceed with changes. Binding for 7b-ii
Blockers:
1. Register the protected output INSIDE `encryptedDest.open` (before `encryptedSink`), not in the IPC; covers reverse's late open. Test fails if the manifest entry is missing.
2. Sweep must not be keyed by projectId alone (save-as/duplicate can share ids): sweep only the union of refs of all projects sharing the folder; never sweep if the saved project is unreadable/locked; `.part` files only when no job runs.
3. Protect/unprotect migration must convert or remove plaintext derived WAVs (plaintext-at-rest); verify in audioProtectionMigration or add to 7b. Do not ship the flag without it.
Recommendations: refuse protected inputs with no domain (as audioPlaybackIpc.ts:204); add `unregisterProtectedAudioOutput` for the sweep (else domainOwnsAudio stays true forever); apply wavSizeProblem/spaceProblem against the derived-audio drive; check `.mmenc` ref form vs `isProtectedAudioRef`; zero reverse buffers after commit/abort; check whether jobs persist the instrument score in clear and whether the peaks cache named by contentHash is protected; verify bundle/copy of a project resolves userData refs; UI note: jobs run one at a time.
