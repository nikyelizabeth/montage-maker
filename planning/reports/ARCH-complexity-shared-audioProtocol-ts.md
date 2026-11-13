# ARCH-complexity-shared-audioProtocol-ts
Agent: Claude
Result: done (health:check still fails on unrelated functions, see below)

## What
`validateEngineRequest` in src/shared/audioProtocol.ts was one 45-case switch. It is now four small switches chained through `default`:
- `validateEngineRequest`: instrumentPrepare, setGraph, setAutomation, setMaster, setInsert, setTrack, transport, setEngineWorkers
- `validateMidiRequest` (new): all `midi*` requests
- `validateRenderRequest` (new): renderBlocks, setClockMaster, setTransportReports, openNullDevice, measureRoundTrip, advanceNull, renderOffline, renderPull, captureStart, bounceArm, bounceRead
- `validateRecRequest` (new): rec*, setNullInput, tuner*, loudness*

The last one falls through to the existing `validateClipOrSlotRequest`. Case bodies were moved unchanged, case labels are unique, and unknown types still reach the same final `return null` / plugin-slot lookup, so behaviour and the public contract are unchanged. No test edits were needed.

## Evidence
- `npm run typecheck`: clean.
- audioProtocol, audioProtocolV2, audioProtocolV5, audioMidiProtocol and audioRecording tests: 27 pass, 0 fail.
- `npm test`: 4305 tests, 4302 pass, 0 fail, 3 skipped.
- `npm run build`: ok.
- `npm run docs:map` then `docs:map:check`: "docs/MAP.md is current."
- `npm run health:check`: the count of high-complexity functions is 42 vs baseline 54. validateEngineRequest#1 is no longer reported. The check still FAILS with 7 regressions, none in audioProtocol.ts:
  - dependency cycle across src/shared (a new cycle in the shared module graph)
  - PluginSlotsDialog.tsx::renderSlot = 60
  - shared/music/model.ts::run 51 -> 58
  - main/audioPluginSlots.ts::doSync = 44
  - PluginBrowser.tsx::PluginBrowser = 42
  - main/settings.ts::normalizeUi = 41
  - main/index.ts::createWindow = 40
  I did not touch the baseline. These come from other work and need their own tasks.

## Review
No independent review was run. The change only moves switch cases and does not alter security, recovery or recording semantics; the validators' own tests pass unchanged.

Not done: a fuller dispatch test across all four groups. The existing request-validation tests already cover each group.

## Follow-ups
Health regressions listed above (separate hot-file tasks).
