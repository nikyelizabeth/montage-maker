## STATE (updated 2026-11-11T15:50Z by claude-opus)
Last commit: (this commit) PROTO-live-frame-sharing-spout: prototype + measurements + design + licence row + gated follow-up
Done: prototype built + measured (1080p/4K 60, direct + NT-handle bridge, CPU readback), design LIVE-FRAME-SHARING.md, docs/legal C9, report, follow-up 3514pb (queue-gated)
Next action: none (task done); 3514pb waits for the manager's helper-process gate
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: PROTO-live-frame-sharing-spout
Release: 1.6.11
Lane: A
Size: medium
Depends: 3514n design (render interface)
Owns: planning/design/LIVE-FRAME-SHARING.md (new), native prototype under planning/app/checks/spout-proto/ (not shipped), docs/legal entry, planning/reports
Must-not-touch: shipped app

# Goal
Owner 2026-11-09 15:15: share Mirage's live picture with OBS / Resolume / TouchDesigner etc. without encoding â€” Spout2 on Windows (BSD-2, verify), Syphon on Mac later. Prototype: send the preview/program output as a Spout sender from the GPU compositor (no CPU copy where possible), measure latency/GPU cost at 1080p/4K 60, receive in OBS (Spout plugin) if installed (install nothing; record what's untested). Audio: plan a synced path (WASAPI loopback / virtual device / NDI later under its licence rules) â€” document options. Deliver design + measured results + recommended release slot (Live Studio). Also note NDI (already planned with licence rules) and how it relates.
