# Hardware QA matrix

Official QA devices (owner-supplied, no purchases). Detection is read-only: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 devices`. Re-check driver versions at the start of every run. Never change drivers, firmware or device settings without approval. Audio measurements run in QUIET mode.

Last detected: 2026-11-10.

| Device | Kind | USB id | Generation / model | Driver | Control software | Firmware | Status | Detail |
|---|---|---|---|---|---|---|---|---|
| Focusrite Scarlett (owner says 2i2 3rd gen) | USB audio interface (WASAPI + ASIO) | VID_1235 PID_8211 | Reports as **Scarlett Solo USB** (3rd gen family); 2i2 3rd gen would be PID_8210 - **mismatch, owner to confirm** | Focusrite Usb 4.65.5.658 (2020-06-01) | Focusrite Control 3.6.0.1822 | not exposed | detected; rates/buffers not measured (needs 3488 plan; ASIO pending 3513) | [scarlett-2i2.md](scarlett-2i2.md) |
| Native Instruments Komplete Kontrol S49 MK2 | MIDI keyboard controller | VID_17CC PID_1610 | S49 MK2 (reported "Komplete Kontrol S49 MK2", MIDI port "Komplete Kontrol MK2 MIDI") | NI Komplete Kontrol MK2 Driver 5.0.0.57; Komplete Kontrol Driver 4.2.0.100 | Komplete Kontrol 3.5.0.0 | not exposed (read-only properties) | detected; no manual playing tests | below |

## Komplete Kontrol S49 MK2 (read-only detection, 2026-11-10)
- Interfaces seen: MI_00 "Komplete Kontrol S49 MK2" (5.0.0.57), MI_02 HID vendor-defined, MI_03 "BD", MI_04 "DFU" (5.0.0.57); MIDI port "Komplete Kontrol MK2 MIDI" (5.0.0.57); "Komplete Kontrol DAW - 1" MIDI ports; "BomeMIDI: Komplete Kontrol DAW - 1 (1)" (driver 2.1.0.44) is a Bome virtual MIDI port, noted because it can sit in the MIDI path.
- Source: `planning/hw.ps1 devices` (`devices[]`, installed software list).
- Note: the NI HID/MIDI ports can be held exclusively by Komplete Kontrol / NI Hardware Connect while those run; close them before any MIDI-input QA.
