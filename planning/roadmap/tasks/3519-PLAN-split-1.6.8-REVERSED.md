# Task

Status: queued
Model: sonnet
Id: PLAN-split-1.6.8

## Goal
Apply the owner's release cadence (planning/roadmap/OWNER-RELEASE-CADENCE-2026-11-05.txt) to the already-planned 1.6.8 (DAW-E2..E10 = 3520-3585, PQ5 3590-3592, review 3588, QA/prep/release 3597-3599): about 12 implementation tasks. Split into 2-3 releases of 3-6 tasks each, by user-visible slice, for example:
- 1.6.8 plugin scanning + hosting basics (E2 scan/quarantine, E3 hosting, E4 state/missing recovery) + PQ5 3590 safeStorage guard
- 1.6.9 plugin editors + latency/PDC + automation/MIDI learn (E5, E6, E7, E8) + PQ5 Linux/macOS publishing (3591, 3592)
- 1.6.10 time-stretch/pitch + vocal comping (E9, E10)
Each part gets its own REVIEW (if it has haiku tasks), QA, prep and release files with the right Version and the same gate text (copy the 3597 additions, incl. platform quality). Then shift every later UNPUBLISHED version consistently: rename/edit PLAN files 3600 onward (contents and file names, keeping numeric order), docs/roadmap release maps, DAW-TRACEABILITY, feature-inventory, addenda references to version numbers (ADDENDUM-PLATFORM-QUALITY, ADDENDUM-FEATURES, OWNER notes) in planning/roadmap and docs/roadmap. Keep queue file numbers in ascending execution order (use letter suffixes like 3599a if needed). Never touch published versions (<= latest published). Write planning/REPORT.md with the old->new version map; commit only docs/roadmap changes ("Docs: split 1.6.8 per owner cadence").
