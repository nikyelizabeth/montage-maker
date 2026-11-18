# FIX-REVIEW-1.6.13-ml

Agent: cursor  
Result: done  
Release: 1.6.13

## What / why
Closed the medium and low findings from REVIEW-1.6.13 before PREP-1.6.13: live record-safe / record-on-signal sync to an armed strip (M1), main-side protection OR for track presets and mix templates (M2), shuttle K-held only from physical keydown + blur clear (L1), omit `recordOnSignal` while recording on arm (L2), music-analysis restore cache (L3), seal damaged plaintext stores on encrypt (L4), preload midiRetro comment (L5).

## Changes
- **M1 / L2** (`musicRecord.ts`, `recordSafe.ts`): `recTrackLiveSettingsPayload` + `pushArmedRecordSettings` after set/undo/redo; `recTrackArmPayload` omits `recordOnSignal` when the service is recording (reads `getRecStrips` when callers omit the flag).
- **M2** (`trackPresetStore.ts`, `mixerSnapshotTemplateStore.ts`, `index.ts` deps): inject `mainProtected`; OR with renderer `protectedProject`.
- **L1** (`PreviewPlayer.tsx`, `shuttle.ts`): K-held set only on keydown; cleared on keyup / blur / visibilitychange; command `run` no longer latches.
- **L3** (`musicAnalysis.ts`): cache only a non-null restore.
- **L4**: `convertTrackPresets` / `convertMixTemplates` seal damaged plaintext aside when turning encryption on.
- **L5** (`preload/index.ts`): comment lists only `state` | `capture`.

## Tests
- `npm run typecheck`: clean.
- Targeted: `recordOnSignalWiring`, `shuttle`, `trackPresetStore`, `mixerSnapshotTemplates`, `musicAnalysisFinder` → **tests 41, pass 41, fail 0**.
- Full `npm test` (once, before this commit): **tests 5877, pass 5867, fail 0, cancelled 0, skipped 10**.

## Follow-ups
None. No Manager decisions needed.

## Commits
(see this commit subject)
