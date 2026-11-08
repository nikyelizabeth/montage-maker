# REVIEW-1.6.8b (continues REVIEW-1.6.8)
Agent: claude
Result: partial (in progress; see checkpoint sections)

## CP1 Protected data writers (read audit, no code change)
| Writer (file:line) | Writes | Verdict |
|---|---|---|
| audioPeaks.ts:47 plainPeakStore | peaks for unprotected media | OK, only chosen for unprotected media |
| audioPeaks.ts:66 encryptedPeakStore | peaks, `encryptChunked`, throws when area locked | OK |
| proxies.ts:364/365 | peaks: `writeEncrypted` when `prot`, plain `.peaks` only else; raw PCM goes to `stagingTemp(prot.domain)` for protected | OK |
| covers.ts:69 | project cover `.pcover`, `encryptBuffer` | OK |
| covers.ts:74 | cover for unprotected project; protected-folder projects refused at covers.ts:60 | OK |
| covers.ts:99 | embed cover next to file; `refuseProtected` at :89 | OK |
| customThumb.ts:54 / :61 | protected target: `writeEncrypted` `.mmenc`; plain only when target is not protected (`thumbnailRefusal` blocks protected-source to plain) | OK |
| frameStrip.ts:111 | strip JPEG; protected files return earlier via `makeProtected` (:85) | OK |
| textRender.ts:165 | text PNGs into `<work>/text`; `work` comes from `renderDirs`, which is the restricted private job dir when the export reads protected content (privateRender.ts:18-26) | OK |
| recordingStore.ts:512 | plain recovered WAV only when `protectOutput` false (:491 covers journal protected, legacy protected, protected profile); protected path uses `ChunkedWriter` (:501) | OK |
| recordingStore.ts:254/315/522/523 | `take.json` journal (no audio) | OK, metadata only |
| recordingStore.ts:592 | metadata sealed with `encryptChunked` | OK |
| recordingProtectionCopy.ts:66-181 | records `encryptBuffer`/`encryptChunked`; journal plain but holds no audio | OK |
| diagnosticsLog.ts:116 | `appendFileSync` of `formatRecord`, which runs `redactText`/`redactValue` with `protectedProfile` (:65-66) | OK |
| library/store.ts:101 | `copyFile` of manifest/index backup (names only, index files) | OK, see note |
| library/store.ts:116/166/234 | encrypted indexes and shards | OK |
| library/backup.ts:87 | streaming copy of library files byte-for-byte (protected areas stay encrypted, verified by hash, :189-213) | OK |
| library/access.ts:76/144, journal.ts:59 | `encryptChunked` | OK |
| opsAudit.ts:41 | audit lines, no media | OK |

## CP2 Native RT audit (SamplerSource.h, SourceHost.h, MidiInputQueue.h)
- Audio-thread entry points `LiveSamplerSource::renderMono` (SourceHost.h:312), `SamplerSource::renderMono` (SamplerSource.h:196), mailbox `push/pop/frontBefore` (SourceHost.h:36-41), `mix`, `apply`, `noteOn`, `releaseAll`, voice `render` are all `noexcept`.
- They use fixed storage only: fixed-size mailbox ring (power-of-two mask), `pool[]`/`ghosts[]` arrays, `std::fill_n`, atomics (`silenced`, `lateEvents`, `underruns`, relaxed/acquire). No `new`, `std::vector` growth, `std::string`, mutex, condition variable, sleep, file or IPC call in them.
- Allocation (`std::vector`, `std::map`, `push_back`, `make_shared`) occurs only in `create`/`addSampler`/`addSource`/`OfflineSourceFeed::attach` (control thread, SourceHost.h:181-219, 353-381, 502-522), and `rrCounter` is "sized at build, never resized" (SourceHost.h:144).
- MidiInputQueue.h has no lock, allocation or wait; only a `static_assert` that `std::atomic<uint64_t>` is always lock-free (line 13).
- Verdict: no RT violations, no code change.
- `powershell -File planning/hw.ps1 test-native` (npm run test:native): `tests 54, pass 54, fail 0, cancelled 0, skipped 0`, duration 39.6 s (includes real WASAPI device open, MIDI port input, sampler prepare/offline render, protected-media-through-service).

Findings: critical/high none. Low note: library/store.ts:101 copies the unencrypted manifest as-is (names of protected areas, no keys). That matches the documented design (manifest carries key wraps only).
