# Focusrite Scarlett Solo (3rd gen) — owner's QA interface

Measured 2026-11-10 01:35 PT, read-only, Windows 11 Home 10.0.26300.
Source command for every row below: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 devices` (JSON: PnP devices + DEVPKEY driver props, installed software, `HKLM\SOFTWARE\ASIO`, sound devices, audio endpoints).

**Owner confirmed 2026-11-10 12:09:** the QA interface is a **Scarlett Solo (3rd gen)** (not a 2i2). VID_1235 / PID_8211 matches. I/O: 1 mic/inst preamp + 1 instrument input, 2 outs.

## Confirmed identity
| Item | Value |
|---|---|
| USB VID/PID | VID_1235 PID_8211 (Scarlett Solo 3rd gen; 2i2 3rd gen would be PID_8210 — not this unit) |
| Name | "Scarlett Solo USB" (`FriendlyName` and `BusReportedDeviceDesc`) |
| Model | Scarlett Solo (3rd gen) |
| I/O | 1 mic/inst preamp + 1 instrument input, 2 outs |
| Serial | `Y7WEVMF0AADBE5` (USB device serial) |

The Windows audio adapter id (`FOCUSRITEUSB\AUDIO&ADAPTER\...\ID:0000000012358211`) agrees. Generation is 3rd gen by PID family (0x82xx) and the "USB" naming with Focusrite Control 3.x.

The Windows endpoints are "Analogue 1 + 2 (Focusrite Usb Audio)" (capture) and "Speakers (Focusrite Usb Audio)" (render): one mic/line input pair and one stereo output, consistent with Scarlett Solo (3rd gen) at the endpoint level (one mic + one line/inst input shown as a stereo pair).

## Device and driver
| Item | Value | Source field |
|---|---|---|
| Device | Scarlett Solo USB, class "Focusrite Audio", status OK | PnP `FriendlyName`, `Class`, `Status` |
| Instance id | `USB\VID_1235&PID_8211\Y7WEVMF0AADBE5` | PnP `InstanceId` |
| Driver version / date / provider | 4.65.5.658 / 2020-06-01 / Focusrite Audio Engineering, Ltd. (oem129.inf) | DEVPKEY_Device_DriverVersion/DriverDate/DriverProvider |
| Software root | "Usb Software Root" 4.65.5.658 (`ROOT\FOCUSRITE_AUDIO\0001`) | PnP |
| Installed software | Focusrite Control 3.6.0.1822; Focusrite Usb 4.65.5.658 | uninstall registry |
| Other Focusrite software present | Focusrite Thunderbolt 4.25.0.335 (PCIe Software Root `ROOT\FOCUSRITEPCIE\0000`, not the connected device) | uninstall registry / PnP |
| Firmware | not exposed by any device property read read-only (Focusrite Control shows it in its UI; not read) | - |
| ASIO registration | "Focusrite USB ASIO" `{AC4D0455-50D7-4498-B3CD-9A41D130B759}` (HKLM\SOFTWARE\ASIO and WOW6432Node). Also registered, unrelated: "Focusrite Thunderbolt ASIO" `{429A7462-F176-411E-8DA9-AE6C0A258098}` | `asioDrivers` |

Re-check these versions at the start of every Scarlett Solo (3rd gen) test run (driver updates change results).

## Supported formats and buffers
| Item | Result |
|---|---|
| WASAPI endpoints | capture "Analogue 1 + 2 (Focusrite Usb Audio)" `{0.0.1.00000000}.{015C0C8C-EBAA-465D-8D20-7F3A54B4E777}`; render "Speakers (Focusrite Usb Audio)" `{0.0.0.00000000}.{0BCC8557-921A-439C-9852-010B333E9E17}` (`audioEndpoints`) |
| Mix format, shared/exclusive IsFormatSupported at 44.1/48/88.2/96/176.4/192 kHz x 16/24/32-bit, WASAPI device period range | **not measured yet (needs 3488 real-device plan)**; requires a native probe, to run in QUIET mode |
| ASIO sample rates / buffer sizes | **ASIO: pending 3513 (internal build)**; not measured |
| Focusrite driver own buffer setting | not read |

Per the Scarlett rules: measurements run in QUIET mode, identify generation and driver first, never change driver/firmware/device settings without approval.
