## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) UIREVIEW-MIX-v3-pin-search-nav: FAIL medium (help page missing)
Done: 1, 2, 3
Next action: none; fix task planning/queue-hold/2160a03a-FIX-MIX-v3-pin-search-nav-review.md waits for the manager.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Kind: uireview
Model: opus
Agents: claude-opus
Id: UIREVIEW-MIX-v3-pin-search-nav
Release: mixer-v3
Lane: A
Size: small
Depends: MIX-v3-pin-search-nav
Owns: planning/reports/UIREVIEW-MIX-v3-pin-search-nav.md, planning/reports/fidelity/ (review images only), planning/queue-hold/ (ONE fix file only if FAIL medium+)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md, baselines, product code

# Goal
Independent UI review (owner 2026-11-08). You did NOT build this screen.
Targets: MixerV3.png, MixerV3-inspector.png, MixerV3-vocal.png.
Evidence: shots listed in planning/reports/MIX-v3-pin-search-nav.md. Read board PNGs and app shots yourself.

UX check: duplicate controls; wrong priority tier; unclear labels; missing command registry; clutter; 1366x768; keyboard/focus. Protected-tier board deviations = high.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot (Read images).
2. Write planning/reports/UIREVIEW-MIX-v3-pin-search-nav.md: PASS/FAIL + table element|board|app|difference|severity. List MISSING with reason.
3. If high/medium: write ONE fix task planning/queue-hold/2160a03a-FIX-MIX-v3-pin-search-nav-review.md (Status: queued, Model: opus, Lane: A, Depends: UIREVIEW-MIX-v3-pin-search-nav, Owns from parent) listing each difference + done-when (re-shoot + compare) + require follow-up review 2160a03b-UIREVIEW-MIX-v3-pin-search-nav-fix.md (copy this structure). Cap: one UIREVIEW â†’ one FIX â†’ one re-review.
4. If PASS: Status done. Manager SIGNOFF.

Never change product code. Commit report with git add -f.

## Clip content must stay visible (owner 2026-11-23 02:52: "I like how on the video editor you can see what is in clips and on music you can see the track waveform"):
- video clips keep their filmstrip thumbnails;
- audio clips keep their waveforms (readable at every track height, scaled with zoom);
- MIDI clips keep their note previews;
- drum clips keep their step/hit previews.
A mockup that draws clips as plain colour bars is a simplification and does not change this. Never remove or hide thumbnails/waveforms. New colours and badges sit ON TOP of the content, and track colour only tints the clip header/edge.
