# UX-fidelity-login-onboarding

Agent: claude
Result: partial (CP1 done; CP2-CP4 in queue file 3444bbbb-UX-fidelity-login-onboarding-b.md)

## Journey status
Profile chooser -> unlock -> app and first-run onboarding still reachable; no behaviour changed.

## What changed (CP1)
- `HomePage.tsx`: wordmark hero class `home-wordmark`, the tile is marked `selected` (`aria-current`), label "🔒 Locked" -> "Protected" (still "Open" with no lock).
- `styles.css`: `.home-tile.selected` accent border, `.home-wordmark` gradient letter-spaced title using `--accent`/`--accent-2` tokens.

## Checks (real output)
- `npm run typecheck`: clean.
- `test/a11yKeyboard.test.tsx`: tests 7, pass 7, fail 0 (Home focus/Tab, NamePrompt axe, Unlock axe, ProfileDialog, Dialog).
- `npm run build`: OK.
- Harness `hw.ps1 check ux-login-onboarding-shot.mjs`: 5 PASS (onboarding, chooser, lock screen + shots). login.png viewed: wordmark hero, accent border on selected tile, "Protected" label.
- Shots: planning/app/shots/fixtures/login.png, lockscreen.png, onboarding.png.
- Not run: full `npm test`, `npm run qa:ui` (reserved for the last checkpoint, now in the follow-up).

## Differences / deviations
- Only one profile tile exists in this harness; no multi-avatar row, no inline unlock card, no "Private Browsing window" button (no real backing on this page). No logo mark image (no asset).

## Follow-ups
- 3444bbbb-UX-fidelity-login-onboarding-b.md (CP2 unlock card, CP3 onboarding layout, CP4 full checks).
