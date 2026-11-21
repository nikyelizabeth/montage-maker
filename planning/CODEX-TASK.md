## STATE (updated 2026-11-20T00:00 by claude-opus)
Last commit: (this commit) 3715c1b-FIX-insert-editor-device-backend-rate
Done: cp1, cp2, cp3
Next action: none; UI review 3715c1b1 is queued.
Failing: none
Files in progress (uncommitted): none

# 3715c1b FIX: pass the open device's backend and rate to the insert editor (shared-mode icon before the first ping)

Status: done
Output: (this commit; see CODEX-LOG)
Model: opus
Agents: claude-opus
Id: 3715c1b-FIX-insert-editor-device-backend-rate
Release: 1.6.12 follow-up (not a release blocker)
Lane: A
Size: small
Depends: 3715c1a
Owns: src/renderer/src/components/music/InsertStrip.tsx (InsertEditor props only), a small read-only renderer hook/store for the open device state if none exists (src/renderer/src/components/music/useOpenDevice.ts), test/hardwareInsertEditor.test.tsx, docs/help/music/hardware-insert.md (Limits line), docs/help/music/images/hardware-insert*.png, planning/app/checks/hw-insert-shared-warning.mjs, planning/app/shots/hw-insert-*, planning/reports/3715c1b-*.md
Must-not-touch: native/audio-service/**, src/main/audioDevices.ts, the ping logic (3715c1a), device/driver settings

## Why
3715c1a added `deviceBackend` to InsertEditor (warning icon + tooltip for wasapi-shared, Tooltip + Icon from the shared library). InsertStrip passes neither `deviceBackend` nor `deviceRate` (the latter predates 3715c1a), so today the icon shows only after the first successful ping in shared mode, and the "measured at another rate" warning never fires in the app.

## Checkpoints
1. InsertStrip passes `deviceRate` and `deviceBackend` from the open device state (window.api.audio.onState / the existing device state source; read only, no device opened, nothing at app startup; video-only projects never start the audio service). Done when: a jsdom test renders InsertStrip (or the hook) with a fake state 'wasapi-shared' 48000 and the hardware insert editor shows fx-hw-shared-warning before any ping; 'asio' shows none.
2. Harness shot of the hardware insert editor with the shared-mode icon focused (tooltip visible) in Mirage + Light + HC at 1366x768 (null device can be reported as wasapi-shared only via an existing test hook; if none exists, take the shot after a ping on the real device in 3715c1c and say so). Help page Limits line updated (remove "after the first Ping"). Done when: shots Read and listed in the report; help text matches the app.
3. Full npm test + build before the commit.

A UI review `3715c1b1-UIREVIEW-3715c1b.md` follows this task (queued with it).

## Manager decisions (already made in 3715c1a)
- Warning icon uses the shared `help` Icon in `ui-hint ui-tone-warn`, wrapped in the shared Tooltip, focusable (tabIndex 0, aria-label = tooltip text); no new control or icon added to the library.
- Device backend prop wins over the backend reported by the last ping.
- Shared mode stays the default backend; hardware inserts are never hidden there.
