# HW-scarlett-2i2-inventory
Agent: claude
Result: done (inventory; rate/buffer measurements deferred per manager unblock text)

## What
Read-only inventory via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 devices` (run 2026-11-10 01:35 PT). Wrote docs/hardware/scarlett-2i2.md and docs/hardware/QA-MATRIX.md (Scarlett row + Komplete Kontrol S49 MK2 MIDI row). No product code, drivers or settings touched.

## Findings
- **MISMATCH (needs owner):** the connected Focusrite reports `USB\VID_1235&PID_8211`, name "Scarlett Solo USB". 3rd gen 2i2 expected PID_8210. So it is a 3rd-gen-family Solo, not a 2i2 (or the 2i2 is not the unit plugged in). Owner to confirm which unit is the QA device.
- Driver Focusrite Usb 4.65.5.658 (2020-06-01); Focusrite Control 3.6.0.1822; ASIO "Focusrite USB ASIO" {AC4D0455-50D7-4498-B3CD-9A41D130B759}; firmware not exposed.
- Komplete Kontrol S49 MK2: VID_17CC PID_1610, driver 5.0.0.57, firmware not exposed. A BomeMIDI virtual port is present.
- Not measured: WASAPI formats/periods (needs 3488 real-device plan, QUIET mode), ASIO buffers (pending 3513).

## Tests
None (inventory only). Checks: none run.

## Follow-ups
Owner: confirm Solo vs 2i2. Measurements belong to the 3488 plan.
