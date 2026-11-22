# 4924-CA-K9-runtime / 4924-CA-K9-runtime-followup report
Agent: cursor
Result: done

## Journey status
Captions J2 path unblocked for **non-protected** Library speech: opt-in local whisper.cpp download → Transcriber registration → indexer can attach transcripts. Protected-media STT deferred (fail-closed refuse of protected paths kept).

## What / why
Finish K9 local captions runtime that was blocked on publisher digests. Pinned whisper.cpp `b5907` Windows CPU zip + HF `ggml-base.bin`, extended zip extract for `Release/` prefix, WhisperHost registers `registerTranscriber` only when both packs are installed, Captions settings under Preferences → Advanced.

## Codex decisions
1. **Engine:** whisper.cpp MIT + OpenAI Whisper MIT weights (ggml-base multilingual). No GPL.
2. **CPU only for this cut:** CUDA zip (~700 MB) deferred — recorded in DEFERRED-FEATURES.md.
3. **Protected STT:** keep indexer refuse of `isProtectedPath` (no plaintext to CLI); sealed pipe deferred.
4. **Opt-in:** download via Captions model dialog = turn-on; no download at app start; lock/decoy clears Transcriber + cancels downloads.
5. **UI IPC:** Captions settings live in `LocalAiControlsSection.tsx` so the UI-layer allowlist does not grow.

## Pins (verified 2026-11-22)
| Asset | Size | SHA-256 |
|---|---:|---|
| `whisper-bin-x64.zip` @ b5907 | 9168428 | `ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b` (GitHub digest) |
| `ggml-base.bin` @ `5359861c739e955e79d9a303bcbc70fb988958b1` | 147951465 | `60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe` (HF x-linked-etag) |

## Commits
- `388f9e597` 1.8.3 captions: 4924-CA-K9-runtime whisper.cpp pins + local STT host (cursor)
- `51b00c7dc` 1.8.3 captions: keep CaptionsSettings IPC on LocalAiControls allowlist (cursor)
- (final) report/STATE/log

## Tests (verbatim)
- `npm run typecheck` — clean
- `node --import ./test/ts-hooks.mjs --test test/whisper.test.ts` — **7/7 pass**
- `node --import ./test/ts-hooks.mjs --test test/models.test.ts` — pass (with whisper)
- Full `npm test` #1 — **6959 tests, 6947 pass, 0 fail**
- Full `npm test` #2 — **6959 tests, 6946 pass, 1 fail** (flaky, unrelated): `native processors: all headless tests pass` → `FAIL: no denormal slowdown on a 30 s silent tail` (`dsp_test.cpp:1317`). Not caused by K9 files.
- `npm run build` — ok (electron-vite)

## Fixtures covered (cp2)
Tamper hash, offline host refuse, cancel mid-download (`cancelAll`), bounded retry on hash mismatch, WhisperHost clear on lock, stripPrefix extract, prepare refuse when packs missing.

## Docs
- `docs/DEPENDENCIES.md` captions catalogue rows + refresh log
- `docs/help/settings/captions.md` + README link; `npm run help:offline:gen`
- `docs/MAP.md` regenerated
- DEFERRED: CUDA GPU runtime; protected sealed STT pipe

## Hardware / benchmarks
CPU/GPU transcription timing **not measured** this session (no full model download in CI). Label: hardware unverified.

## Follow-ups
None required for task Status done; deferred rows already in DEFERRED-FEATURES.md. Manager: delete optional thin re-export file if desired (`CaptionsSettingsSection.tsx` is a one-line re-export).

## Not done
- Real end-to-end transcription timing on GPU/CPU with downloaded packs
- Protected-media sealed STT
- CUDA pin
