## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (checkpoint 1 commit, login fit CSS + PIN tooltip on label)
Done: 1
Next action: checkpoint 2, extend planning/app/checks/ux-estimate-ai-shots.mjs with a Video project fixture and shoot Video advanced + Combined at 1440x900 mirage/light/hc; fix Header.tsx if the chip is missing.
Failing: none
Files in progress (uncommitted): planning/app/checks/ux-estimate-ai-shots.mjs (not started)

# Task

Status: ready
Model: haiku
Id: UX-login-fit-and-estimate-shots
Release: 1.6.9
Lane: A
Size: small
Depends: UX-login-centering-and-pin-keypad, UX-export-estimate-visible-and-ai-button
Owns: login/lock CSS block (styles.css .lock-screen/.login-*/.keypad), planning/app/checks/ux-estimate-ai-shots.mjs, planning/reports
Must-not-touch: unlock logic, keypad behaviour, PIN verification, src/main

# Goal
Manager review 15:35 PT:
1. Login with PIN keypad: at 1440x2000 it is centred (PASS). At 1440x900 the column (logo + wordmark + tiles + card + keypad + "Switch user") is taller than the window: a scrollbar appears, the card touches the bottom edge and the footer is off-screen. Make it fit without scrolling at 1440x900 and 1366x768 (100 %) by compacting on short windows with height media queries: smaller logo (e.g. 56 px) and wordmark (24-26 px) and gaps when height â‰¤ 950 px, keypad keys 40 px tall (still â‰¥ 40x40 hit area) when height â‰¤ 800 px, tiles 120 px. Footer visible. Scroll only below ~700 px high. Also the PIN field's tooltip ("Your PIN (4 to 8 digits)â€¦") covers the Unlock button while focused â€” move it to `title` only on hover of the "PIN" label or drop it (the keypad explains itself).
2. Export estimate chip: the shots only covered Music, which has no exportable project, so the chip never appeared. Extend planning/app/checks/ux-estimate-ai-shots.mjs with a Video project fixture that has media (reuse an existing fixture from planning/app/checks/lib) and shoot Video advanced and Combined at 1440x900 mirage/light/hc showing the chip before Export and the AI button. If the chip does not show with an exportable project, that is a bug: fix it in Header.tsx.

## Checkpoints
1. Login compact rules + shots 1366x768, 1440x900, 1440x2000 (mirage/light/hc) via planning/app/checks/ux-login-profile-chooser.mjs â€” assert no vertical scrollbar at 1440x900 and 1366x768 (document.scrollingElement.scrollHeight <= innerHeight).
2. Estimate shots (and fix if needed). 3. `npm test`, `npm run build`, commit (`git add -f` shots), report planning/reports/UX-login-fit-and-estimate-shots.md.
