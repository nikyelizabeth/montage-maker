# Task

Status: done
Id: FIX-instrument-button-look
Release: 1.8.4b
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: FIX-instrument-discoverability-shots
Owns: the track-header instrument button component + its css; the harness check from FIX-instrument-discoverability-shots (re-shoot)
Must-not-touch: native/; project format; stable data; mixer files; themes/tokens (owner: no theme changes)

## Why (manager reading instrument-button-headers-mirage-1366x768.png, 2026-11-23 00:03)
The new control works and the popover is good (search, Instrument select, Sampler / zones). But on the track header it reads as plain grey text ("Keys", "Drum Rack") next to the volume. It doesn't look clickable, so it doesn't solve the discoverability problem the owner approved it for.

## Goal
1. Render it with the existing Button/chip component (compact size):
   - an instrument icon (keys / drums glyph from the existing track icon set);
   - the instrument name;
   - a "â–¾" caret;
   - a hover and focus style;
   - the tooltip "Choose instrument / sampler".
   Use only existing theme tokens.
2. Keep the header height and don't truncate the track name. At 1366, the chip may shrink to icon + short name.
3. Re-run the check. Read the Mirage + Light shots at 1920 and 1366. Done when it is clearly a button in every theme.
Self-review (small UI task). Report planning/reports/FIX-instrument-button-look.md.
