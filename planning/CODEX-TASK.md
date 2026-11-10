## STATE (updated 2026-11-10T00:00 by claude-opus)
Last commit: d06c7f51 checkpoint 1; final commit = checkpoints 2-3 (this commit)
Done: 1, 2, 3 (status strip notice, harness real 63/63 + 58/58, shots Mirage/Light/HC, help, full suite 3101/0 fail, report)
Next action: none: task done; UI review 3462ic11 is next in the queue.
Failing: none
Files in progress (uncommitted): none (docs/MAP.md left uncommitted, see report)

# Task

Status: done
Output: d06c7f51 + final commit
Model: opus
Agents: claude-opus
Id: FIX-music-video-device-disconnect-notice
Release: 1.6.9
Lane: A
Size: small
Depends: QA-reference-production-real-device (done)
Owns: the Music Video (combined) studio component(s) in src/renderer/src (find with Grep for the combined studio root), src/shared/music/engineStatus.ts (read/reuse only unless a small shared helper is needed), test/ (one small test), docs/help (the Music Video audio/device help section), planning/reports, planning/app/checks/combined-e2e-journey.mjs
Must-not-touch: native/, src/main/audio* (device/engine logic), Scarlett drivers/firmware/settings, stable data, any qa:ui baseline not deliberately changed by this task

# Goal
Real-device finding from QA-reference-production-real-device (planning/reports/QA-reference-production-real-device.md, step 10): when the audio device is disconnected while the song plays in the Music Video studio, the engine reports state `disconnected` (reason "device removed (simulated)") and reopens on replug, but the Music Video studio shows NOTHING: no audio status line, no toast, no "Disconnected"/"unavailable" text. The standard status line (`data-testid="audio-status"`, `statusLabel(fromDeviceState(state))` from src/shared/music/engineStatus.ts) exists only in the Music studio (src/renderer/src/components/music/MusicWorkspace.tsx:289) and the device setup dialog (AudioDeviceSetup.tsx:293).

# Platform fit
Reuses: `fromDeviceState` + `statusLabel` (engineStatus.ts), `window.api.audio.onState`, the shared `Notice` component from `../../ui` (or the same status element as the Music studio). Registers: nothing new. Specialised: none. New shared pattern: no (if the status line is lifted into a shared component, Music studio and Music Video studio must both use it â€” one implementation).

# Checkpoints
1. Show the device state in the Music Video studio: while the device state is `disconnected` (or `closed` after having been open), show the standard status text ("Audio: unavailable. <reason>") with `role="status"` and `data-testid="audio-status"`, using the shared Notice/status component and tokens; it clears when the state is `open` again. No new explanation paragraphs (CURRENT-RULES "Help text stays out of the way"). Done when: a small test covers the state â†’ text mapping used here (or reuses the existing engineStatus test) and `npm run typecheck` passes.
2. Harness: in planning/app/checks/combined-e2e-journey.mjs step 10 (real-device mode) the check "Music Video studio tells the person about the disconnect" passes. Done when: QUIET mode run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/combined-e2e-journey.mjs --real-device=Focusrite` shows 63/63 (or the step 10 checks all PASS with evidence), and the run without `--real-device` still passes 58/58.
3. UI evidence: shot of the Music Video studio during unplug (harness `shot('unplugged')`) in Mirage, Light and High contrast; Read the images; help page line updated. Full `npm test` before the last commit (CSS/token rule 2026-11-10 00:50). Report + STATE + log; commit.
A UI review `3462ic11-UIREVIEW-FIX-music-video-device-disconnect-notice.md` follows this task (already queued).

# Manager decisions (made by claude-opus in QA-reference-production-real-device)
- The notice is the SAME standard status text as the Music studio (statusLabel/fromDeviceState), not a new wording; no Reconnect logic is added in the Music Video studio (the engine reopens on replug; device setup keeps its Reconnect button).
- Do NOT detour into the Music studio in the harness to read its status: mounting the Music studio starts its own device open and loads the song into the engine, which changes steps 10/11 (observed: engine tracks 0 â†’ 5, status "Audio: startingâ€¦").
- Engine `tracks: 0` from the Music Video studio stays the 1.6.12 Combined finding; not part of this task.

# Commit rule
One commit per completed checkpoint group, subject `1.6.9 FIX-music-video-device-disconnect-notice: ... (<agent>)`, STATE updated before each commit.
