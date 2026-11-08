## Owner decision (2026-11-06 17:05 PT): Option A approved

Approved remedy: a **bounded pre-revocation flush** of pending MIDI events on *intentional* profile lock, logout and application shutdown, target maximum 250 ms. This is the explicit owner approval required above; it is limited to Option A and does not approve a native encryption subsystem (Option B) or any other architecture change.

Required behaviour:
1. On intentional lock/logout/quit, drain pending MIDI events, encrypt them with the existing protected-profile path and commit them durably (fsync before ACK) **before** the key is destroyed.
2. Deadline: target <= 250 ms. If the flush cannot complete in time, or encryption/commit fails, **fail closed**: lock securely, destroy keys as required, mark the recording `interrupted`, and never write or expose plaintext MIDI (disk, TEMP, cache, logs, IPC to another profile).
3. Never block, wait, allocate or do IPC in the native real-time audio callback; the flush runs on the control/main side and only reads what the RT side has already handed off.
4. Intentional locks are distinguished from crashes, power failure and unexpected system sleep, which cannot guarantee a final flush; those keep the existing interrupted/recovery semantics and must be documented as such in help.
5. Automated tests: successful lock flush, interrupted (deadline) flush, encryption failure, timeout, and recording recovery after each; plus protected disk/TEMP plaintext scans.
6. Minimal, compatible with the existing audio architecture. Option B only if testing demonstrates Option A is inadequate, and then only after a new owner decision.
7. Once validated, MIDI recording in protected profiles is enabled through the normal REVIEW/QA/release gates (no gate relaxation).
