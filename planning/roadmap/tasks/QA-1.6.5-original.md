# Task

Status: blocked
Model: sonnet
Id: QA-1.6.5

## Goal
QA gate before 1.6.5 (DAW foundation). Run the `qa-engineer` agent, then the `senior-engineer` agent (one after the other, never in parallel), over every commit since v1.6.4 (give them the test/typecheck output, the engine ADR, the changed files and the criteria below; they do not run commands). Then run the checks yourself, fix small issues (with tests), and otherwise record `Result: blocked` with the list. Commit `QA: pre-1.6.5 checks`.

## Criteria (addendum section 7, the parts that apply to 1.6.5)
- Every startup mode and the journeys that apply: **journey 1 slice** (create, device, import, arrange, play, mix-lite, render WAV, close, reopen into Music Studio), **journey 2** (video project: import, edit, export, reopen; no DAW startup, no plugin scanning, no device probe, service spawn counter 0), **journey 5 slice** (Library, Player, Browser, Documents open with no project; creating a music/video project without restart; hidden/private assets stay hidden when locked), **journey 6 slice** (detach Mixer-lite, Arrangement and Transport to a second monitor if available, save workspace, relaunch, missing-monitor recovery, shortcut dispatch), **journey 7 slice** (open v1.2-era and 1.6.4-era projects, edit and export unchanged). Journeys 3 and 4 (video+music) are not built: report `planned (1.6.9)`.
- Music-only functions without montage creation; video-only keeps behaviour and never blocks on DAW devices; Combined is not built (`planned`).
- Usability at common window sizes (1280x720, 1920x1080, 100/150/200% DPI), maximised, docked and detached; keyboard focus, shortcut scope collisions (Space, text fields, video trims), overflow navigation.
- Engine: kill the service during playback (restart, state rebuilt), device unplug, xrun counters on a 10-minute headless soak, buffer-size independence, sample-accurate start fixture, renderer-busy playback, offline render equals real-time capture and is deterministic. Timebase fixtures pass on TS and native sides.
- Autosave and recovery of a music edit; corrupt/newer music section does not corrupt or drop data; undo order across interleaved video and music edits; old fixtures byte-identical for video-only.
- **Release blockers** (any one => Result: blocked): recording loss (none exists yet; confirm the service never writes captured input to disk in 1.6.5), encryption leakage (protected audio playback and protected render: temp-folder scan, process arguments/messages inspected, no keys or protected paths reach the service), plugin security (no plugin loading in 1.6.5: confirm the service has no plugin path), corrupt projects.
- Licences: `docs/THIRD-PARTY-AUDIO.md` matches what ships; the ADR's paid-licence prerequisites are listed in the report; no copyleft binds the app; notices needed in About are present or listed as a blocker for **commercial** release (not for this development release if the free/evaluation tier is used, but state it).
- Feature matrix `docs/DAW-FEATURE-MATRIX.md`: every row's status is true; nothing mock is marked implemented; platform columns say tested only for Windows and what was actually run; macOS/Linux "planned, untested".
- Packaging: the built installer contains the service binary, it starts from the packaged layout (smoke start of the built app, then start the service from it), signing/notarisation notes honest.
- Full `npm test`, `npm run typecheck`, `npm run build`.

## Agent briefs
Brief each agent tightly (goal, changed files with symbols, ADR, the criteria above, your question). Record accepted findings and deferred risks in HANDOFF ("Unresolved issues" / Verification log) and in the report.

## Rules (every 1.6.5 task)
Full text in `planning/queue/3210-DAW-B0-engine-adr.md`. Never touch master, tags, the main checkout or stable data; do not publish; screenshots `planning/app/shots/165-qa-*.png`; write `planning/REPORT.md`.

Also: re-run the 1.6.4 player items left open by planning/reports/QP-1.6.4-post-release-checks.md (partial) and the Home Media Player tile (HM1). Read that report first.

Packaging (planner 15:55): the release script runs npm ci, npm test, typecheck and npm run dist:stable in the clean main checkout. Make sure the native audio service is built and shipped: e.g. a package.json predist / predist:stable step running build:native, electron-builder extraResources for mm-audio-service.exe, and the app finding it in resources when packaged; test with a packaged --dir build (npm run dist) that the service starts. If the native build is not ready to ship, the app must still start and work without it (music features hidden).

Architecture addendum (planner 16:35): also verify ARCH-1 (timing authority, protocol v2, null device, pipe ACL current-user only, device-loss fallback), ARCH-2 (analysis/MIDI-visual/automation model, migration of old projects), B8 determinism (byte-identical renders, no device needed), ARCH-3 (specs, benchmark baseline, parity results). Video-only projects must behave exactly as before and must not start the audio service. Any critical/high security or data-loss issue blocks the release.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
