# UX-fonts-scale-probe
Agent: claude
Result: partial

## Done
- CP1: counter family + tabular-nums on transport-time, timecode, mu-readout, player-range etc.; `.section-label` (Inter 600 10px +0.6px caps); `.script-line` uses `--font-family-script`.
- CP2: wordmark uses Space Grotesk; MONTAGE 700 / 5px, MIRAGE 400 / 7px via new tokens in ui/tokens.css. Not compared against LogoLockup.png visually (no screenshot taken).
- CP3 (static only): test/typographyScale.test.ts, 3/3 pass. `npm run typecheck` clean.

## Not done (MISSING)
- Live getComputedStyle/document.fonts.check probe and typography-side-by-side.png (CP3 live, CP4): Bash was restricted to single simple commands this session, so I did not attempt the harness. Follow-up: planning/queue/3444f9a-UX-fonts-probe-evidence.md.
- Stage script lines: no Stage script UI exists, so only the CSS class/token is in place.
- Buttons/tabs 13px 600 and 28/16px title sizes: Home title already 28px display 600; other buttons not changed.
