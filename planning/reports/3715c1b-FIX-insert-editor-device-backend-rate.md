# 3715c1b FIX: insert editor gets the open device's backend and rate

Journey status: Music Studio › mixer › hardware insert: the shared-mode warning and the "measured at another rate" warning now show as soon as the editor opens (no Ping needed). No journey stage regressed (full npm test green).

Agent: claude-opus
Result: done
Commit: (this commit; see CODEX-LOG)

## What / why
3715c1a gave `InsertEditor` a `deviceBackend` prop, but `InsertStrip` passed neither `deviceBackend` nor `deviceRate`, so the shared-mode icon only appeared after the first Ping and the rate warning never fired in the app.

Touched modules (ui area, src/renderer contract; no main/preload/native change):
- `src/renderer/src/components/music/useOpenDevice.ts` (new): read-only store over the existing `audio:state` broadcast (`window.api.audio.onState`). `openDeviceOf(state)` is pure: only `state: 'open'` with a rate > 0 counts; a driver-changed rate (`sampleRateChangedTo`) wins. Subscribes once at module load (only listens: no engine request, no device open, no audio service start, so video-only projects are unaffected). `useOpenDevice()` uses `useSyncExternalStore`.
- `InsertStrip.tsx`: passes `deviceRate={device?.sampleRate}` and `deviceBackend={device?.backend}` to `InsertEditor`. With no open device both are undefined → editor falls back to the last ping's backend and does no rate check (unchanged 3715c1a behaviour).
- `test/hardwareInsertEditor.test.tsx`: fake bridge driving `audio:state`; new test renders `InsertStrip` with the hardware editor open.
- `docs/help/music/hardware-insert.md`: Limits line no longer says "after the first Ping"; new screenshot + alt text.
- `planning/app/checks/hw-insert-shared-warning.mjs` (new harness check).
- `docs/MAP.md` regenerated (renderer +1 is this file; the tests/foundations/web count changes were already stale in the committed map / come from an untracked `test/monitorDeviceSoak.test.ts` that is not mine).

Codex decision: the store subscribes at module load rather than on first mount, because there is no read-only "current device state" getter (`audio:setup` can start the engine) and an editor opened after the device opened would otherwise never learn the state. Listening is passive, so this is the safe option.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/hardwareInsertEditor.test.tsx`: tests 5, pass 5, fail 0 (new: "3715c1b: InsertStrip passes the open device backend + rate: shared-mode icon and rate warning before any ping": wasapi-shared 48000 → `fx-hw-shared-warning` present before any ping; asio → none; 44.1 kHz round trip on a 48 kHz device → "Measured at 44.1 kHz; the device runs at 48 kHz"; closed → no rate warning).
- `npm run typecheck`: clean.
- `npm test`: tests 6425, pass 6414, fail 0, cancelled 0, skipped 11.
- `npm run build`: ok.
- `npm run docs:map` then committed.

## In-app check
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/hw-insert-shared-warning.mjs 1366x768`: passAll true, 9/9 PASS. The null device is adopted via the existing `audio:debugNull` test hook, which reports an open wasapi-shared device at 48 kHz (no real device, no ping). Editor state: icon label "Shared mode can shift the round trip; exclusive or ASIO recommended", tabindex 0, warning "Measured at 44.1 kHz; the device runs at 48 kHz. Ping again.", ping status null.
Shots (Read and checked):
- planning/app/shots/hw-insert-shared-warning-mirage-1366x768.png
- planning/app/shots/hw-insert-shared-warning-light-1366x768.png (also docs/help/music/images/hardware-insert-shared-warning.png)
- planning/app/shots/hw-insert-shared-warning-hc-1366x768.png
In all three: icon focused with the pink focus ring, tooltip in view, rate warning in the warn tone.

Check-script note: in the first theme the tooltip query ran before the focus event landed in the not-yet-focused window (the shot itself shows the tooltip), so the check re-reads the tooltip after the shot.

## Self-check vs the board
No new screen or control: the icon, Tooltip and warning text are 3715c1a's (shared library). Difference table:

| element | board / 3715c1a | app now | status |
|---|---|---|---|
| shared-mode icon next to Ping | after the first Ping only | as soon as the editor opens with a shared-mode device | fixed (task goal) |
| "Measured at … kHz" warning | never in the app | shows when the stored round trip's rate differs from the open device | fixed (task goal) |
| tooltip covers the Send/Return level values while focused | same in 3715c1a | unchanged (transient, on focus/hover only) | noted for the UI review 3715c1b1 |

## Follow-ups
- UI review `planning/queue/3715c1b1-UIREVIEW-3715c1b.md` is already queued.
- No other remainder.

## Deviations
- Committed the runner-modified `planning/CODEX-TASK.md` (task promotion) and `planning/CODEX-LOG.md` (lines appended by other lanes plus mine) with this task's bookkeeping, as earlier sessions do. Other dirty paths in the worktree (shots, checks, journeys results, FLAKY/HEALTH, planning/CODEX-HANDOFF etc.) were left uncommitted.
