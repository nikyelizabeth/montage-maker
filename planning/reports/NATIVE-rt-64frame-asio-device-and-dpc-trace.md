# NATIVE-rt-64frame-asio-device-and-dpc-trace

Agent: claude-opus
Result: waiting (dependency: DAW-ASIO2b-real-driver-roundtrip-channels-shots, queue/3513b)

Journey status: no product code changed; no journey affected.

## Why waiting
Depends lists DAW-ASIO2-device-buffer-latency (3513). 3513 ended **partial** (commit a80839d8): the ASIO backend exists in the internal build, but the real-driver open on the owner's Scarlett Solo 3rd gen ("Focusrite USB ASIO") was moved to queue/3513b checkpoint 1, still `Status: queued`. Checkpoint 1 here says "only after 3513 is done"; the 64-frame device path on this PC exists only through that ASIO driver. Running the internal ASIO build + first real driver open here would duplicate 3513b and edit its Owns (DeviceSession.h, audioAsioNative test).

Checkpoint 2 (wpr DPC/ISR trace) runs only if the real device misses > 10/h or no device exists; a device exists (Scarlett), so it waits for checkpoint 1's verdict.

## Evidence gathered this session (list only, no soak, not QUIET-dependent)
`node --import ./test/ts-hooks.mjs --test test/native/audioRtDeviceSoak.test.ts` (MM_RT_DEVICE_SOAK_S=0):
```
RTDEVICE offer: wasapi-exclusive "Odyssey G95SC (NVIDIA High Definition Audio)": rates 48000, buffers 144/160/192/.../2048
RTDEVICE offer: wasapi-shared "Odyssey G95SC (NVIDIA High Definition Audio)": rates 48000, buffers 480
RTDEVICE result: untested at 64 frames: device offers only wasapi-exclusive ... buffers 144/...; wasapi-shared ... buffers 480
ℹ tests 1  pass 1  fail 0
```
The Windows default output is the monitor's HDMI audio; WASAPI exclusive minimum there is 144 frames. No WASAPI path offers 64 frames; the ASIO driver is the only candidate.

## Not done
- Checkpoint 1 (ASIO 64-frame 600 s / 1 h soak on Scarlett Solo 3rd gen), checkpoint 2 (wpr trace), checkpoint 3 (test:rt/test:native): blocked on 3513b.
- No tests besides the list run; no commits other than this report/STATE/log.

## Codex decision
Safest option: wait rather than duplicate 3513b's first real ASIO driver open (ASIO4ALL crashed its host on load in 3513; the real-driver open belongs to the task that owns DeviceSession). Re-run this task after 3513b is done.

## Session 2 (2026-11-11, claude-opus)
Re-promoted with the dependency unchanged: `planning/queue/3513b-DAW-ASIO2b-real-driver-roundtrip-channels-shots.md` (and its review 3513b1) are still in queue/, so 3513b is not done. Nothing new to run: no soak, no wpr trace, no test. Result: waiting again (second time; per manager 2026-11-10 12:18 the runner moves this task to queue-hold until 3513b lands). No follow-up queue file: the task itself is unchanged and resumes at checkpoint 1.

Dirty planning/ paths present on entry (not committed): CODEX-LOG-C.md, CODEX-TASK-C.md, CODEX-TASK.md (STATE only, mine), CURRENT-RULES.md, MANAGER-DECISIONS/G1, adr/ADR-001, app/*.mjs, app/checks/*, app/shots/*, deleted ALERT-A-stray-thumbRefreshBus.md.
