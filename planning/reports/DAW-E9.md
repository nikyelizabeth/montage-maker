# DAW-E9 time-stretch and pitch shift (report)

Agent: claude-opus · Result: done (scope items delivered; measurement/warp-UI/command remainder in follow-up 3580b) · 2026-11-12

## Journey status
Music Studio audio-clip editing journey gains a new stage: select a clip → Clip tab → Stretch / Pitch / Quality → Apply → the clip plays the stretched audio in playback and Mix as WAV; Undo is one step. No existing journey stage regressed (full npm test green, in-app check pass).

## What and why
- **Licence step first** (owner decision 2026-11-06 §3): npm registry metadata read 2026-11-12: `signalsmith-stretch` 1.3.2 MIT (no deps), `soundtouchjs` 0.3.0 LGPL-2.1, `rubberband-wasm` 3.3.0 GPLv2 (commercial licence from Particular Programs/Breakfast Quay, terms not fetched, no contact, no purchase). Written in docs/spec/time-stretch-comparison.md, docs/THIRD-PARTY-AUDIO.md (4 rows) and docs/adr/2026-11-12-time-stretch-backend.md. Rubber Band slot recorded in planning/roadmap/DEFERRED-FEATURES.md.
- **Codex decision (backend):** ship our own implementation now (backend id `mirage`, pure TS, no third-party code) behind the replaceable `StretchBackend` interface. Reason: licence-safe without bundling anything unverified; Signalsmith (MIT) is the measured candidate in 3580b because installing/measuring it here was beyond this session; Rubber Band stays a slot.
  - Draft: WSOLA, ~21 ms frames, coarse search on a 1/8 decimated mono guide (same splice points for all channels), linear resampler.
  - Normal: WSOLA, ~43 ms frames, wider search, 8-zero windowed-sinc resampler.
  - High: phase vocoder, ~85 ms frames, 75 % overlap, identity phase locking, 16-zero windowed-sinc. No formant preservation (stated in the UI tooltip and help).
  - Pitch = stretch by 2^(st/12) along the time map, then resample → output length is exact.
- **Codex decision (render path):** non-destructive OFFLINE render into a derived source, the same path as Reverse (DAW-C12): the clip's original range is rendered by the DAW-B8 job into memory, stretched in memory (stepwise, yields to the event loop), written once to the DAW-C9 destination (plain WAV, or MMENC2 for a protected profile, registered before the file exists). Real-time playback and export both play that file → **offline and real-time share one processor configuration; difference: none** (documented in the ADR/comparison). Reason: keeps the RT audio thread free of the stretcher (owner RT rule) and guarantees preview = export.
- **Clip model:** `clip.stretch = { ratio, semitones, quality, warp?, base: {media, sourceStart, length}, key }` validated in `readMusic`; one command `setClipStretch` (one undo step; start/gain/anchor kept, fades and gain envelope scaled). Cache = `source.stretchKey` (FNV-64 of original source id + content hash + range + rate + settings): same settings reuse the made source, any parameter change → new key → new render. Re-stretch always starts from `base` through the inverse time map (works after trim/split). Reset = back to the original, no render.
- **Basic beat warp:** warp markers `{src, dst}` in the model, validated per segment (0.25x–4x), rendered as a piecewise time map by every mode (tested). No marker editing UI yet (3580b).
- **UI:** Music Studio › Clip tab › Stretch (× length), Pitch (semitones), Quality (Draft · Low CPU / Normal · Medium CPU / High · High CPU), Apply stretch, Reset, summary line. Shared `TextField`/`Select`/`Button`; IPC in `store/clipStretch.ts` (UI-layer rule). Main: `audio:derive:stretch` (same gate/refs/protected-destination rules as `audio:derive:clips`).

Touched modules: core (src/shared/music/stretchDsp.ts, clipStretch.ts, model.ts), services (src/main/derivedAudio.ts, stretchAudio.ts, audioPlaybackIpc.ts), bridge (src/preload/index.ts), ui (ClipStretchControls.tsx, MusicInspector.tsx, store/clipStretch.ts), tests, docs.

## Commits
- 3322c7a7 cp1 licence step + replaceable backend + DSP
- 890e0b2c cp2+cp3 clip model + render path
- (this commit) cp4 IPC + UI + help + in-app check + report

## Tests (real output)
- `test/timeStretch.test.ts` 9/9: 440 Hz 2x → exact 2x length, pitch −0.05 / 0.00 / 0.00 cents (draft/normal/high); +12 st → 880 Hz within 5 cents in every mode; level within 1 dB; deterministic; warp map; refusals. Timing (2 s stereo → 4 s): draft 48–73 ms, normal 104–144 ms, high 233–432 ms.
- `test/clipStretch.test.ts` 6/6: command/undo shape; cache reuse + every parameter changes the key (5 distinct keys); re-stretch of a trimmed stretched clip uses original 500..1000; refusals + hostile stored stretch → corrupt; **render through the job from a real WAV file: 2x exact sample count (48000 → 96000 frames), pitch within 5 cents, source file SHA-256 unchanged after both renders, +12 st render differs (different content hash) and is 880 Hz**; **protected: only `<id>.wav.mmenc` with MMENC2 header, no RIFF bytes, no temp files; locked profile makes nothing; stretch without transform refused.**
- Regression: derivedAudio + musicModel + timeStretch 31/31; architectureScaffolding + ui/qaUi 19/19 (after moving IPC to store and using shared fields — first full run failed on exactly those two ratchets, fixed).
- Full suite (`node --test ... --test-reporter=dot test/*.test.ts test/*.test.tsx test/ui/*.test.ts`, same as `npm test`): exit 0, no failed tests listed.
- `npm run typecheck` ok; `npm run build` ok; `npm run ui:inventory` complete (no missing menu items or shortcuts); MAP regenerated.

## In-app check
`planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs` (1366x768, Mirage, fresh isolated profile): `"lengthBefore": "Length 2 s"`, `"summary": "Stretched 2.000 s → 4.000 s (192000 samples)."`, `"lengthAfter": "Length 4 s"`, job `"Stretch clip"` `"done"`, `"lengthAfterUndo": "Length 2 s"`, `"pass": true`. Screenshot planning/app/shots/daw-e9-stretch.png → docs/help/music/images/clip-stretch.png.

## Mockup self-check
No board exists for the Clip tab stretch controls. Compared with the neighbouring Clip fields in the same shot: element | expected | app | status — field layout | inline label like Clip gain | stacked shared TextField/Select | deviation kept: shared components are required by the UI rule; noted for the UI review (35801). Summary line | visible after apply | visible at 1366x768 after scroll | ok. Only the Mirage theme was shot (all-themes shots → 35801 / 3580b).

## Readiness check (Track B)
- Licence: own code; nothing new bundled; candidates' licences recorded from registry metadata (not legal advice).
- RT safety: no change to the native engine or audio thread.
- Data: originals never written; new optional clip field validated with bounded caps (64 markers, ratio 0.25–4, ±24 st, 300 s input); unknown keys preserved; older builds keep `stretch` as an unknown key and play the derived source (correct audio).
- Security: protected profiles get encrypted derived files only; no source path logged (errors carry no paths).

## Follow-ups / not done
- 35801-UIREVIEW-DAW-E9 (UI review, all themes).
- 3580b-DAW-E9b: objective quality corpus + Signalsmith measurement, warp-marker editing UI, Ctrl K/menu command, all-themes shots.
- HANDOFF/CHECKLIST not edited (no stage boundary; DAW-FEATURE-MATRIX rows A and G updated).
- Deviation: comparison measured only the own backend on this PC (Signalsmith not installed; SoundTouch/Rubber Band licence-excluded).
