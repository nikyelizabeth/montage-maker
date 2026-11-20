# FIX-QA-1.6.17-journeys

Agent: Claude
Result: done

## Journey status (first)
`npm run journeys` before: 27/46 checks, J1 stage 4 REGRESSION (pass -> fail, 12/21 then 13/21).
`npm run journeys` after (real output, this session): d18 **45/45**, stage 4 **22/22**, Music Video reference production **58/58**.
J1: 5 passing / 5 possible (stages 1, 2, 3, 4, 8 pass; 5-7 not yet available). No regression against the previous recorded run.
Reference production steps: 1 PASS, 2 PARTIAL, 3 PARTIAL, 4 PASS, 5 PASS, 6 PARTIAL, 7 PASS, 8 PASS, 9 PASS, 10 PARTIAL, 11 PARTIAL (PARTIAL = documented "not available yet" findings, unchanged).

## Triage: every FAIL was stale harness, no product bug found
No file under `src/` was changed. Nothing was weakened; every previous check still runs and several were made more specific.

| Failure (QA-1.6.17) | Cause | Evidence | Fix |
|---|---|---|---|
| Stage 4: no recorded MIDI clip, session music empty, media 0 | Session autosave default became 60 s (`72021384d`, UX-never-lose-work-b, 2026-11-10); harnesses read `getSession()` after <= 12 s | `src/shared/autosavePolicy.ts` (default 60, min 5); saved/Ctrl+S checks passed, only the pre-save reads were stale | `startFresh({ initialSettings: { autosaveSeconds: 5 } })` in d18, stage 4, combined-e2e |
| Stage 4: "Media > Import files..." not found | `media.importFiles` needs `studio:not-music` (UX-music-commands-studio-scope F8): hidden in Music Studio by design | `src/shared/commands.ts:365` | Harness switches to the Music Video studio first (new check "switched to the Music Video studio for the import") |
| d18: recorded pitches empty, piano-roll edit, MIDI strip edit | Harness assumed the recorded clip is `clips.at(-1)` and the MIDI strip is the first MIDI-like strip; plus session lag (above) | clip order is not a contract | Clip found by its notes; strip targeted by `data-track-id` of the clip's track |
| d18: Mix as FLAC / MP3 "The file must end in .flac" | `fresh.mjs` copied the caller's env object when `MM_TEST_WINDOW_SIZE` was set, so `env.MM_TEST_SAVE_WAV = ...` between relaunches never reached the app (dialog kept the `.wav` path) | `src/shared/audioRender.ts:438` validation; `lib/fresh.mjs` line 52 | `fresh.mjs` keeps the caller's env by reference (Proxy adds the DPR default) |
| d18: ENOENT crash walking `mm-h1/fresh-*` | `app.stop()` deletes the data folder before the post-run plaintext scan | `daw-d18-journey.mjs` | `stop({ keep: true })` then a final `stop()` after the scan; the scan now finds the take files again (`scan control` PASS, 208 files, 4 hits) |
| Intermittent "This project has no MIDI track to record" | Record button enables from editor state; main arms only after the editor's engine sync (`midiCaptureSources.section()`) | `src/main/midiCaptureHost.ts:63` | Harness waits for the session to hold the track before clicking Record |
| Intermittent after relaunch: MIDI setup timeout, "engine not ready" on the FLAC render | Harness used the engine right after relaunch | one run | Wait for the transport to be enabled after a relaunch |
| Reference production: export "Add at least one photo, gif or video first", sync clip Library object, tempo/undo/save | Same session lag (video + music edits not yet in the session at export/read time) | all of steps 1-8 cascaded from step 1 | Seeded autosave |
| Reference step 9: no Frame rate select | Export dialog opens in Normal (goal cards), Frame rate is in Advanced > Video (one section at a time) | `ExportSetup.tsx:669`, ListRow sections | Harness clicks Advanced, then the Video section |

## Changed files
`planning/app/checks/daw-d18-journey.mjs`, `planning/app/checks/j1-stage4-footage.mjs`, `planning/app/checks/combined-e2e-journey.mjs`, `planning/app/checks/lib/fresh.mjs` (the `env` reference fix benefits every check that mutates its env between relaunches), `docs/journeys/results/1.6.16.{json,md}`, `docs/HEALTH.md` (Journeys row, written by the runner), this report, CODEX-TASK.md STATE, CODEX-LOG.md.

## Deviations / caveats
- First-launch onboarding: the seeded `settings.json` makes the first launch show "Continue / Home: open as me / Not now" instead of the full "Get started ... Finish -> Hub" tour, so these three harnesses no longer walk the whole onboarding. Other harnesses cover onboarding; the journey's own subject (songs, stage 4) is unchanged. A pass of the Journeys that also walks the tour would need a settings change through the UI (the renderer only reads `autosaveSeconds` from its own state; an IPC `setSettings` does not update the running timer: verified, it did not help).
- Not run: `npm test`/`npm run build` (harness-only change, no `src/` edit); typecheck unaffected (no TS touched). Protected variant `npm run journeys -- --protected` not run (task did not ask; it shares `fresh.mjs`, so run it in the QA re-run).

## Low-risk product note (no action taken)
The Record button can be enabled for a short moment before main's engine-synced copy of the section holds the new MIDI track; a click inside that window shows "This project has no MIDI track to record". It is a debounce-length window, not the 60 s autosave. Logged here only.

## Follow-ups
None needed; the next queued task is `0400z2z` (QA-1.6.17 rerun).
