## STATE (updated 2026-11-14T18:30 by claude-opus)
Last commit: (this commit) acoustic space cp2: space presets, encrypted IR save, IPC; cp1 = ceb6121af
Done: cp1, cp2 (model + save path + IPC). cp3 (op, picker, wizard UI, help, harness, UIREVIEW) moved to queue/3705c-FEATURE-acoustic-space-designer-ui.md
Next action: none in this task (Status done, Result partial); continue in 3705c.
Failing: see report "Full suite"
Files in progress (uncommitted): none

# Task

Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: FEATURE-acoustic-space-designer
Release: 1.6.12 (owner approved 2026-11-11 19:24 PT)
Lane: A
Size: medium
Depends: FEATURE-convolution-reverb
Owns: native/audio-service (IR capture/deconvolution), src/shared + renderer (space presets), test/, docs/help
Must-not-touch: native/third_party

## Goal
Acoustic Space Designer on top of the convolution reverb (3591): measure a real room with the user's interface (sine sweep out -> mic in, deconvolve to an impulse response; reuse hw.ps1 round-trip measurement ideas), or import an IR, then trim/fade/normalise/reverse/EQ it and save it as a named **space preset** usable from Music Studio, Video Studio (dialogue/foley room matching) and Combined Studio. Space presets are project or library items, encrypted like other media in protected projects.

## Checkpoints
1. Sweep generation + capture + deconvolution (native, offline, not on the RT thread). Done when a synthetic test room (known IR convolved with the sweep) is recovered within tolerance.
2. Space preset model + library + use from the convolution reverb in all studios. Done when save/restore + encrypted-project tests pass.
3. UI (measure wizard: level check, sweep, result preview) + UIREVIEW; help page; report. Real-hardware run is optional (Scarlett loopback via hw.ps1 if HW-LOCK free), otherwise label hardware unverified.
