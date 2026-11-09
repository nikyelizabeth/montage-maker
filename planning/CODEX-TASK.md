## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) DAW-D16b real-time bounce
Done: 1, 2, 3
Next action: none (task done; UI review queued as planning/queue/3452b1-UIREVIEW-DAW-D16b.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: DAW-D16b
Release: 1.6.9
Lane: A
Size: medium
Depends: DAW-D16
Owns: native/audio-service (real-time bounce path), src/main, src/renderer (bounce dialog), test/, docs/help
Must-not-touch: native/third_party

## Goal
EP-3 in planning/roadmap/ADDENDUM-ENGINE-PRIORITIES-2026-11-07.txt: real-time bounce/freeze for real-time-only plugins and external hardware inserts.

## Checkpoints
1. Bounce dialog option "Real-time (for plugins/hardware that cannot render offline)"; plugins flagged real-time-only force it automatically. Done when: tests for option + auto selection.
2. Real-time path records the output in sync with transport, compensates known latency (and measured round-trip for hardware inserts when present), progress + cancel, no partial file left on cancel; protected profiles write encrypted output only. Done when: tests incl. cancel and protected profile.
3. Parity: real-time bounce of a fixture equals offline bounce within tolerance. Help page; report planning/reports/DAW-D16b.md, Status: done.
