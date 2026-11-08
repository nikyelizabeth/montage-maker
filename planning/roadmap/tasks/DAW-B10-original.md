# Task

Status: blocked
Model: haiku
Id: DAW-B10-journey1-partial

## Goal
Prove journey 1 as far as 1.6.5 builds it (create, play, render, reopen) with an automated end-to-end test and an in-app run, fix what it finds, and **only if it passes** turn the `musicStudio` flag on by default. If it does not pass, leave the flag off and report Result: partial with the failures.

## Scope
- Journey 1 (addendum 0D.1), the 1.6.5 slice: first launch (fresh isolated profile) -> Home -> New Music Project -> audio device status -> import an audio file -> arrange two clips -> play -> adjust fader/pan -> render WAV -> open in Player -> close app -> reopen directly into Music Studio with tracks, clips, tempo, device choice and panel layout restored. Parts of journey 1 that need recording, MIDI, FLAC/MP3/stems and plugins are **not** in 1.6.5: the report lists them as `planned` (1.6.6, 1.6.7, 1.6.9, 1.6.8), not failed.
- Automated: a Node/Playwright-style script in `planning/app/checks/` (same pattern as the existing fresh.mjs checks) plus a unit-level headless scenario `test/musicJourney1.test.ts` using the headless service.
- Failure drills: kill the service during playback (restart, state restored, no project change); unplug device (dialog state); corrupt music section (project opens, music disabled, raw data kept); newer music version (read-only notice); app crash between edits (autosave recovery restores the music edit); profile lock while playing (playback stops cleanly, nothing plaintext left) and while rendering (render to a protected destination finishes or fails cleanly; defined by the lifecycle spec's protected-save rule).
- Flag decision: set `FLAGS.musicStudio = true` in `src/shared/startup.ts` only when everything above passes on this machine; update tests that assumed false (`startup`, `workspaceMode`, `navModel`, `commands`, preset tests) to cover both values; keep a documented kill switch (settings/env) to disable music UI.
- Update `docs/DAW-FEATURE-MATRIX.md` (final statuses for the 1.6.5 rows), `docs/CHECKLIST.md` (1.6.5 stage) and `docs/HANDOFF.md` ("1.6.5 DAW foundation complete" or what remains), and `docs/spec/` DAW notes about what 1.6.6 may assume.
- Video-only regression: journey 2 (video project, import media, edit, export) still passes with the flag on; no device probe, plugin scan or service start at video-only startup (assert via service spawn counter).

## Acceptance criteria (copied from the addendum)
- "First launch -> choose New Music Project -> choose input/interface/instrument -> record MIDI and audio -> edit Piano Roll -> mix and export WAV/FLAC/MP3 and stems -> close app -> reopen directly into Music Studio with all edits, devices, panels and plugins restored appropriately. No video creation required." (1.6.5 covers the create, device, arrange, play, mix-lite, WAV export, reopen part.)
- "Video-only must retain existing behavior and must not block on DAW plugins/devices" and journey 2 "No mandatory DAW startup, plugin scanning delays or confusing music-specific UI."
- "Never falsely claim something is implemented, supported, or tested." / "Maintain a real feature matrix showing implemented/tested/partial/planned and never label a mock or placeholder as a complete feature."
- "Recover interrupted recordings and autosaved sessions; no loss of source files or protected data." (autosave part now; recording part 1.6.6)
- "Treat failures involving recording loss, encryption leakage, plugin security or corrupt projects as release blockers."
- Owner principle: ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK: a Music project can later gain video and a video project can gain music (the add actions are 1.6.9; the model already allows it); a Video->Music->Video switch loses nothing; switching during playback/render disturbs neither; independent timelines with synchronized transport and sample/frame conversion are model-ready (task 3250) and become user-visible in 1.6.9.
- Old projects (v1-v4, SH1/SH1b files) open, edit and export unchanged (journey 7 slice).

## Tests
`test/musicJourney1.test.ts`; the in-app script with screenshots `planning/app/shots/165-b10-*.png`; full `npm test` and `npm run build` once (this is the last feature commit of the release work); copy exact counts into the report.

## Security notes
Re-run the protected-media playback/render temp-scan tests from 3280/3285 on the final build; no key or protected path reaches the service.

## Rules (every 1.6.5 task)
Full text in `planning/queue/3210-DAW-B0-engine-adr.md`; read it. In short: addendum + workspace principle as acceptance; no mocks; video-only unchanged; reuse existing systems; commit `DAW 1.6.5: DAW-B10 journey 1 partial and Music Studio enabled`, update matrix/CHECKLIST/HANDOFF; never touch master, tags, stable data; write `planning/REPORT.md`.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
