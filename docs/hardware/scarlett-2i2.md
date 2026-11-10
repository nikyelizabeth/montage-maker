# Focusrite Scarlett (owner's QA interface) - inventory

Measured 2026-11-10 01:35 PT, read-only, Windows 11 Home 10.0.26300.
Source command for every row below: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 devices` (JSON: PnP devices + DEVPKEY driver props, installed software, `HKLM\SOFTWARE\ASIO`, sound devices, audio endpoints).

## MISMATCH - read first
The owner says the interface is a **3rd gen Scarlett 2i2**. The connected USB device does **not** report as a 2i2:

| Item | Expected (3rd gen 2i2) | Actually reports |
|---|---|---|
| USB VID/PID | VID_1235 PID_8210 | **VID_1235 PID_8211** |
| Name | Scarlett 2i2 USB | **"Scarlett Solo USB"** (`FriendlyName` and `BusReportedDeviceDesc`) |

PID 0x8211 is the 3rd gen **Solo** (2i2 3rd gen is 0x8210). The Windows audio adapter id (`FOCUSRITEUSB\AUDIO&ADAPTER\...\ID:0000000012358211`) agrees. Generation is 3rd gen by PID family (0x82xx) and the "USB" naming with Focusrite Control 3.x; the model is a Solo, not a 2i2. Possible explanations: the connected unit is a Solo, or a different Focusrite unit is also owned. **Needs the owner to confirm** which unit should be the QA device. Until then QA-MATRIX lists it as "Scarlett Solo 3rd gen (reported)".

The Windows endpoints are "Analogue 1 + 2 (Focusrite Usb Audio)" (capture) and "Speakers (Focusrite Usb Audio)" (render): one mic/line input pair and one stereo output, consistent with either model at the endpoint level (a Solo has one mic + one line/inst input shown as a stereo pair). Serial `Y7WEVMF0AADBE5` is the USB device serial (identifies the unit).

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

Re-check these versions at the start of every Scarlett test run (driver updates change results).

## Supported formats and buffers
| Item | Result |
|---|---|
| WASAPI endpoints | capture "Analogue 1 + 2 (Focusrite Usb Audio)" `{0.0.1.00000000}.{015C0C8C-EBAA-465D-8D20-7F3A54B4E777}`; render "Speakers (Focusrite Usb Audio)" `{0.0.0.00000000}.{0BCC8557-921A-439C-9852-010B333E9E17}` (`audioEndpoints`) |
| Mix format, shared/exclusive IsFormatSupported at 44.1/48/88.2/96/176.4/192 kHz x 16/24/32-bit, WASAPI device period range | **not measured yet (needs 3488 real-device plan)**; requires a native probe, to run in QUIET mode |
| ASIO sample rates / buffer sizes | **ASIO: pending 3513 (internal build)**; not measured |
| Focusrite driver own buffer setting | not read |

Per the Scarlett rules: measurements run in QUIET mode, identify generation and driver first, never change driver/firmware/device settings without approval.
