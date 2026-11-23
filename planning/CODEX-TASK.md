# Task

Status: done
Id: FIX-instrument-discoverability-shots
Release: 1.8.4b
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: FIX-instrument-discoverability
Owns: planning/app/ harness check for Arrange instrument/drum tracks + shots planning/app/shots/instrument-button-*; small CSS fixes in the track-header files changed by FIX-instrument-discoverability
Must-not-touch: native/; project format; stable data; mixer files

## Goal
FIX-instrument-discoverability shipped code + tests but took no harness shots (report: no existing check creates instrument/drum tracks).
1. Add one hw.ps1 check (run in the background or on a second desktop) that:
   - opens Music > Arrange;
   - adds an instrument track and a Drum / Pads track via the existing commands;
   - shoots the headers;
   - opens the Instrument popover and shoots it.
   Shoot Mirage and Light at 1920x1080 and 1366x768.
2. Read every shot. It is done when:
   - the Instrument button is visible on the instrument track and shows the current sound name;
   - the drum track button is visible;
   - track names are not truncated worse than before;
   - the popover shows search, presets and the Sampler / zones entry, and is not clipped at 1366.
3. Add a component test: clicking the header button opens the picker, and choosing a preset dispatches the same command as the â‹¯ menu path (one undo step).
Report planning/reports/FIX-instrument-discoverability-shots.md, Status: done.
