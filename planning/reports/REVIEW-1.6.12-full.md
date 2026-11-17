# REVIEW-1.6.12-full
Agent: claude-opus
Result: done

## Scope and method
Range c2f10889c (1.6.11 release tests) .. 31b3e9fd5: 267 files under native/, src/main, src/shared (+34.8k / -1.2k lines).
Covers everything on REVIEW-1.6.12's "Not reviewed" list plus the five scope items in the task. The work ran as four
read-only review passes in parallel (RT native part 1, RT native part 2 / CLAP / streaming / record, security, data safety +
discs + licensing). I then re-checked by hand every finding rated critical, high or "possible data loss" (evidence below).
The review passes could not run git, so they read the current code rather than the diff. I ran the format-unchanged diffs
myself (security item 2). No product code was changed, and no tests were run (review task; no suspected bug needed a test to
confirm, because the code read was conclusive).

## Findings by severity

### Critical: none

### High (1) -> FIX task queued
| # | Area | Finding | Task |
|---|------|---------|------|
| H1 | RT engine, graph swap | `Controller::reclaim()` (native/audio-service/src/RtEngine.h:3722-3728) loads `currentGen()`/`fadingGen()` once, then erases every graph with `applied && gen != c && gen != o`. The audio thread's Swap (RtEngine.h:1855-1866) stores `oldGen=A`, `curGen=B`, then `B->applied=true`. If control reads `c=A`, then audio publishes B, then the lambda sees `B->applied==true`, **B is freed while the audio thread renders it** (use-after-free on the RT thread). `reclaim()` runs after every `setGraph`, so edits during playback can hit it. The automation reclaim directly below (3730-3737) already uses the safe order (applied first). Verified by reading both sites. `git log -L` shows the code is from 1.6.5 (bb31adaf5): not a 1.6.12 regression, but still release-blocking. | planning/queue/3716a3-FIX-rt-graph-reclaim-race.md |

### Medium (4) -> combined follow-up 3716a4
| # | Area | Finding |
|---|------|---------|
| M1 | mmenc sealed output | `runFfmpegSealedSeekable` (src/main/mmencOutput.ts:156-164) renames `.part` to `dst` on exit code 0 only. The header comment (lines 24-25) promises "decrypted and authenticated in full", but nothing checks this. In scripts/ffmpeg/patches/mmencproto.c a refused seek sets `wfailed` (395), and `mmenc_close` then skips the final chunk and still returns 0 (415-423). A muxer that ignores a failed trailer seek therefore exits 0 with a truncated file that is reported as a success. Verified. **Not** a plaintext leak or nonce reuse: the file fails closed when it is opened later. Fix in TS: authenticate at least the final ("last"-flag) chunk, or the whole file, before the rename. Fix in C (`return AVERROR(EIO)` when `wfailed`): goes with the next owner/manager FFmpeg rebuild. |
| M2 | mix templates / track presets | `mixtemplates.*` and `trackpresets.*` are not in `APP_FILES` (src/main/storage.ts:26), so `encryptAll`/`decryptAll` do not convert them. After encryption is turned on, `loadMixTemplates` (mixerSnapshotTemplateStore.ts:49) reports `damaged` with an empty list. The next save seals the old valid store aside as `*.damaged-<ts>.json.enc` (lines 85-88) and writes a store holding only the new template. The user's templates look deleted (they survive only in a file the UI never reads back), and plaintext template metadata stays on disk until that first save. Verified (same pattern in trackPresetStore.ts per the review pass). |
| M3 | CD image (DDP/BIN/CUE) | `writeCdImage` (src/main/ddpCdImage.ts:110-161) renames/writes `<outDir>/<base>.bin/.cue/.pq.txt/.md5` without an existence check or `wx`. The folder picker (burnAudioCdIpc.ts:105-116) never warns, and the default base name is "Album", so a second image written to the same folder silently replaces the first. |
| M4 | sampler streaming | `BlockPool` (native/audio-service/src/SampleStream.h:68-70) allocates the whole budget up front as a zeroed vector on the control thread (up to 4 GiB from the UI choices in src/shared/sampleStreamBudget.ts; the parser accepts 8 GiB). Main.cpp has no catch, so a `bad_alloc` on a low-memory machine terminates the audio service when the first streamed zone is prepared. |

### Low (12) -> same combined follow-up
| # | Area | Finding |
|---|------|---------|
| L1 | trademark | src/shared/commands.ts:196-197: user-visible tooltip text names "Pro Tools" (`music.viewEdit`, `music.toggleEditMix`). CURRENT-RULES section 3 forbids brand names in UI. |
| L2 | retrospective MIDI | MidiRetroRing.h:94/107: `read()` skips a slot that a writer has claimed but not yet published and moves `resume` past it, so that packet is never returned (a rare stuck note in a captured phrase). Fix: stop at an in-progress slot (`resume = pos`). |
| L3 | sampler streaming | SamplerSource.h:105 -> SampleStream.h:236: the prefetch span is `n*ratio` with ratio up to ~25,000, which means an unbounded walk over blocks on the audio thread for extreme pitch. Cap the span. |
| L4 | CLAP host | ClapInstance.h:117,159,174,200,418,431 call plugin function pointers (`destroy`, `activate`, `start_processing`, `process`, `gui->create/destroy`) without null checks. The host process is isolated, so only mm-plugin-host crashes. |
| L5 | CLAP host | The scanner (ClapScan.h:58, `LOAD_WITH_ALTERED_SEARCH_PATH`) and the host (ClapInstance.h:86, `SEARCH_DEFAULT_DIRS \| DLL_LOAD_DIR`) load DLLs with different search rules, so a plugin can scan OK and then fail to load. `create()` also leaks the module on early failure (no `FreeLibrary`). |
| L6 | monitor speakers | MonitorSpeakers.h:115-117: a NaN from monitor/talkback input (added after the master sanitiser) sticks in the double-precision crossover state until the stage resets. Sanitise the crossover input. |
| L7 | latency params | Automation lanes / EP-2 followers can drive built-in params that change latency (Multiband p30, Gate p8, oversampling, Limiter p3). Each grid cell can then trigger `Fx::reset` and a PDC mismatch. Not memory-unsafe. Refuse those indices in `followSpecError`/`automationProblem` (or in the TS model) if they are not refused already. |
| L8 | engine | `setSampleRate` (RtEngine.h:1187) does not validate its input. Below about 22 Hz, `Bq::w0` (Dsp.h:356) calls `std::clamp` with lo > hi (UB). Callers pass device/render rates, so this is theoretical. Add a range check. |
| L9 | scratch | scratch.ts:265-266: a long filter graph for a sealed scratch run is written as plain `graph-*.txt` in `work`. It is metadata (it can contain drawtext titles), not media, is deleted in `finally`, and follows the existing runFfmpeg pattern. Confirm `work` is the restricted job folder, or pass the graph over stdin. |
| L10 | data disc | burnDataDisc.ts:238,263 accepts `MediaHeuristicallyBlank`. On rewritable media (DVD+RW/BD-RE) whose data Windows does not recognise, that can count as blank. The audio-CD path uses `MediaPhysicallyBlank`. Consider requiring physically blank media, or an explicit confirmation for rewritable media. |
| L11 | interchange paths | src/shared/interchange/paths.ts:66-71: `pathUnderRoot` does not normalise `..`. `mediaRoot` has no production use yet; harden before it does. |
| L12 | maintenance | maintHealth.ts:286: the containment check accepts `resolved === root`. Unreachable today (readdir never returns `..`); make it strict. |

## Scope items: checked and fine
1. **RT/native**: surround panner (fixed `kMaxCh` arrays, NaN to default, non-finite gains zeroed, format range-checked), multiband (ring/look-ahead bounds, params clamped), de-esser, mid/side, oversampling (factor <= 8, tables built on the control thread), PDC (int64 plan, clamped delay ring), sidechain keys, modulation/followers (spec validation, NaN excluded), hardware-insert rings, disk streaming (audio thread uses atomics only, missing block = silence + underrun count, storage never freed while playing), RecEngine (configure/quiesce swap, ring math, record-on-signal thresholds refuse NaN on both sides, punch/loop), Main.cpp handlers for streamClip/streamBudget/monitorSpeakers/recordOnSignal/pdcLowLatency/midiRetro* all range-checked. No allocation, locks or IO found on the audio paths that were read. VCA/macros live on the TS/control side (no RT code).
2. **Security**:
   - Format diffs I ran (`git diff c2f10889c HEAD -- src/main/chunked.ts src/main/crypto.ts src/main/keyring.ts`): only additive batched `sealMany`/`openMany` and vault-handle variants. Same nonce derivation (`nonce(h, index, last)`), same MMENC1/MMENC2 layouts, same `aadOf`/DomainWrap records ("byte-identical format"), same KDF acceptance rules, no re-encryption path. The batched `EncryptedReader.read` still checks `bytesRead` and fails closed (`IntegrityError`).
   - mmenc write: any seek other than to the current position returns EIO; read+write opening is refused; `faststart` and `-f pipe` are refused; the key goes over an fd, never argv, and is zeroed.
   - Derived audio and sampler stream: protected sources are sealed or kept off the disk cache.
   - Vault: dark unless `MM_KEY_VAULT === '1'`; owner-only DACL, first-instance pipe, remote clients rejected, parent-PID check, bounded frames, `SecureZeroMemory`; strict mode default off.
   - Automation: on only with test hooks + `MM_AUTOMATION=1` + an unpackaged build; local pipe; constant-time token check. The 1.6.12 ids (labs.*, timeline.editIndex, playback.shuttle*, music.clipOffline*, music.mixAb, music.meterOptions, music.masteringScopes) all take no params (`NO_PARAMS`), run through the renderer registry with undo, and carry no paths; editIndex CSV export needs a human click; clipOfflineApply uses the sealed derived path and needs `project-writable`. This closes REVIEW-1.6.12 finding 1 (`music.mixAb`).
   - Mix-template store: sealed; protected templates refused in an unencrypted profile (but see M2).
3. **Data safety**: PROJECT_VERSION unchanged (4); new music/montage fields optional, validated only when present; unknown `requires` features open read-only (no save-over); save backs up before a migration. The maintenance centre clears only cache/proxies/thumbnails (keeps custom ones, refuses backups); temp pruning uses an allowlist, 48 h age and containment. Sound-pack removal is confirmed and contained. Nothing found that deletes projects/profiles/keys or locks users out (apart from the M2 visibility problem).
4. **Discs**: the audio CD burn needs physically blank media, never erases (has a test) and closes the disc; no copy-protection circumvention code. Real-disc tests are opt-in under `MM_IMAPI2_TESTS=1` (they build images and list drives, never burn). The variable name differs from the rule's `MM_REAL_DISC_TESTS`; harmless, noted for the follow-up.
5. **Licensing**: CLAP 1.2.10 (MIT) headers only; the vault links bcrypt/advapi32 only; FFmpeg not linked; Ableton Link not linked; every package.json dependency is in docs/DEPENDENCIES.md; no brand names in help pages, oplayer defs or renderer strings except L1.

## Not covered (honest limits)
- PluginHostSupervisor.h / PluginHandoff.h in depth (only their CLAP touch points).
- Dsp.h bodies for delay/reverb/chorus/saturation/utility/convolution (lines ~733-845, 1184-1465); RtEngine.h worker participation, `applyChain`/`setInsert`, `resolveAutomation` (lines 1-290, 940-1210, 1700-1800, 3580-4248 outside reclaim).
- A full hidden-profile leak audit across every picker/menu/count/recent (only the registry design was checked).
- mmencInput.ts, sealedOutput.ts, segmentContainer.ts, protectedPaths.ts, renderAudio.ts, vaultClient.ts, automation server framing limits: read only in part.
- No rt_test/rec_test/ASan run (review only).

## Tasks created
- planning/queue/3716a3-FIX-rt-graph-reclaim-race.md (H1, Status: ready, Opus, runs before 3716c prep).
- planning/queue/3716a4-FIX-REVIEW-1.6.12-full-medium-low.md (M1-M4, L1-L12 in one task, Status: ready). I numbered it before prep because M2 (templates look lost after encryption is turned on) and M3 (silent overwrite of a CD image) are user-data issues worth fixing before release. The manager may move it to queue-hold if the release should not wait.

## Decisions
- H1 rated high although it predates 1.6.12: it is a use-after-free on the audio thread, reachable by normal editing during playback.
- M1 rated medium, not high: no plaintext and no nonce reuse, and the allowed muxers (fragmented MP4 / Matroska live / NUT / TS ...) do not seek back, so reaching it needs a muxer that seeks back and ignores the failure.

Manager: delete — none.
