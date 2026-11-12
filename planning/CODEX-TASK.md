# Task

Status: done
Model: sonnet
Id: 3511y9d-FIX-QA-music-engine-state-hook
Release: 1.6.10
Lane: A
Size: small
Depends: 3511y9c-FIX-QA-music-engine-state
Owns: src/main/audioIpc.ts, planning/app/checks/qa-ui-harness.mjs, test/ (one small audioIpc test), planning/reports/
Must-not-touch: stable 1.2.0, product CSS, health baseline, native service, any non-test code path
Overlap-ok: no

## Goal
Make the qa:ui music rows independent of the machine's native audio engine (see reports/3511y9c-FIX-QA-music-engine-state.md): the page cannot override `window.api` (contextBridge), so add a test-hook-gated env switch in the main process.

## Checkpoints
1. In `musicAudioService()` return `{ error: 'engine stopped' }` (no process spawned) when `testHooks()` is true and `process.env.MM_TEST_NO_AUDIO_SERVICE === '1'`. Never active in packaged builds (`testHooksOn` already requires unpackaged). Done when: a small unit test shows the switch returns the error under test hooks and is ignored when hooks are off; `npm run typecheck` passes.
2. Set `MM_TEST_NO_AUDIO_SERVICE: '1'` in the env of the music-row `startFresh` call in planning/app/checks/qa-ui-harness.mjs (the one with `MM_FLAG_MUSIC_STUDIO`, ~line 164). Done when: two consecutive `npm run qa:ui -- --only=1366x768@100` runs give identical music rows and they pass against the existing baselines (no refresh expected).
3. If the text of the error differs from the baseline ("Audio: unavailable. engine stopped"), adjust the error string, not the baseline. Run `node planning/app/restore-baselines.mjs` if any baseline was touched.

## Manager decisions
- Product change limited to one test-hook-gated early return; no threshold change; the audio/RT path, protected media and the native service are untouched.
