## STATE (updated 2026-11-10 by claude)
Last commit: 616f7a45 (task commit pending)
Done: inventory docs (scarlett-2i2.md, QA-MATRIX.md), report
Next action: none; owner to confirm Solo vs 2i2 unit
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Agents: claude, cursor
Id: HW-scarlett-2i2-inventory
Release: 1.6.9 (QA infrastructure)
Lane: A
Size: small
Depends: none
Owns: docs/hardware/scarlett-2i2.md (new), docs/hardware/QA-MATRIX.md (new or update), planning/reports
Must-not-touch: product code, native engine, any driver/firmware/Focusrite software (read only â€” never update, reinstall or change device settings), ASIO SDK files (never commit)
Tests: none (inventory only)

# Goal
Owner 2026-11-09: the owner owns a Focusrite Scarlett 2i2 USB audio interface; it is now an official Montage Mirage hardware QA device (no interface purchase). Identify it exactly BEFORE any testing, read-only:
1. Device: from PowerShell `Get-PnpDevice -PresentOnly | ? FriendlyName -match 'Focusrite|Scarlett'` plus InstanceId (USB VID_1235 + PID). Map PID -> generation (1st/2nd/3rd/4th gen) from the instance id and the device's own reported name/firmware; cite how it was determined. If the device is not connected, write "not connected" with the device list and stop (manager will ask the owner once).
2. Driver: `Get-PnpDeviceProperty` DEVPKEY_Device_DriverVersion / DriverDate / DriverProvider for the audio + USB entries; Focusrite driver / Focusrite Control (or Control 2) installed version from Programs (Get-Package / uninstall registry); ASIO registration under HKLM\SOFTWARE\ASIO (name + CLSID only); firmware version if exposed (Focusrite Control files or device property), else "not exposed".
3. Supported formats: WASAPI â€” enumerate endpoints (input + output), mix format, and probe IsFormatSupported (shared and exclusive) at 44.1/48/88.2/96/176.4/192 kHz, 16/24/32-bit, plus the device period range (GetDevicePeriod / IAudioClient3 GetSharedModeEnginePeriod) via the existing native audio-service device-list/probe path or a throwaway local probe (do not commit throwaway tools outside planning/reports/tools). ASIO â€” only if an internal opt-in ASIO build already exists locally (3512/3513): list sample rates and buffer sizes the driver reports (ASIOGetBufferSize min/max/preferred/granularity, ASIOCanSampleRate); otherwise "ASIO: pending 3513 (internal build)". Also note the Focusrite driver's own buffer setting options if readable.
4. Write docs/hardware/scarlett-2i2.md (generation, PID, driver/control/firmware versions, endpoints, rates, bit depths, WASAPI periods, ASIO buffers or pending, date measured) and add the device row to docs/hardware/QA-MATRIX.md. Re-check versions at the start of every Scarlett test run (driver updates change results).
Done when: the doc lists generation + driver version + rate/buffer table, each with its source command.

## Manager 2026-11-09 23:06
Owner: it is a **3rd gen** Scarlett 2i2 and it is now plugged in. Confirm against the USB instance id (3rd gen 2i2 is expected to report VID_1235 PID_8210; record what it actually reports and flag any mismatch rather than assuming). Device is connected, so do not stop at step 1.

## Owner 2026-11-10 00:50
Also add the owner's Native Instruments Komplete Kontrol S49 MK2 (MIDI controller) to docs/hardware/QA-MATRIX.md as a MIDI device (detect + record driver/firmware read-only; no manual playing tests).

## Manager 2026-11-10 01:36: UNBLOCKED
Use the allowed read-only command: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 devices` — it prints JSON with the Focusrite/NI devices (instance ids incl. VID/PID, driver version/date/provider, firmware if exposed), installed Focusrite/NI software versions, ASIO driver registrations, sound devices and audio endpoints. Derive generation from the PID. For supported sample rates/buffers: use what the native audio service already reports via existing tests/harness (hw.ps1 test-native or a planning/app/checks device listing if one exists); anything not obtainable read-only = "not measured yet (needs 3488 real-device plan)". Do not install or change anything.
