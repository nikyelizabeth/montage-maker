# Task

Status: queued
Model: opus
Id: UIREVIEW-FIX-mixer-owner-pass-review
Release: 1.8.4b
Lane: A
Size: small
Depends: FIX-mixer-owner-pass-review
Owns: planning/reports/UIREVIEW-FIX-mixer-owner-pass-review.md, planning/design/DESIGN-DECISIONS.md (append only)
Must-not-touch: src/, native/, stable data

## Goal
Independent review (template planning/templates/UIREVIEW-TEMPLATE.md) of FIX-mixer-owner-pass-review. Read MixerV2.png and the shots planning/app/shots/mixer-owner-{docked,undocked}-{mirage,light,hc}-{1920x1080,1366x768}.png. Check: docked tools capped (about 35% of the page) so strips keep a full fader, the M/S/R + output row and the Master foot at both sizes; floating "More tools" panel shows Speakers (Solo mode Alt/AFL/PFL), Main trim readout and Cue mix without horizontal clipping; dock row shows "Tools" with an info tip, not a help line. Check all themes.

## Rules
Review-loop cap: one review; further differences go to queue-hold. Do not queue another review.

## Manager decisions
Mixer V3 redesign items stay out of scope; D3-D6 of UIREVIEW-mixer-owner-pass are accepted low.
