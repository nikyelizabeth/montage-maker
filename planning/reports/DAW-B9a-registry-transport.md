Task: DAW-B9a-registry-transport · Result: blocked (needs a design decision on IPC for detached windows; no code changed)

See planning/REPORT.md for the full report (same content).

Blocker: a detached transport window needs IPC access that view windows do not have. `audio:*` invokes are editor-only (`ipcGuard.guardedHandle`, `windows.ts` view allowlist), and `audio:transportState` / `audio:state` are not in `DELIVERY`. Enabling the kind without that would create an empty or dead window.
