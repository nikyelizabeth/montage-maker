# UX-accent-matched-branding-and-avatar
Agent: Claude
Result: partial

## Done
cp1-cp5 (derive helper, Appearance option + live brand tint, avatar storage/crop, lock screen/home/account-menu avatar, Add-a-profile picture step, help text).
This session: runner autocheck failure (lint:boundaries) was already clear on current HEAD (exit 0, only WARNs). Full `npm test` then showed one failure: `controls: raw controls outside ui/` (AppearanceSettings 7>6, AvatarCropper 5>0, ProfileManagerDialog 43>37). Fixed by using shared Checkbox, Button and Slider; the native file input carries a `qa-ui-allow` mark (no shared file control). UI feature inventory regenerated (`npm run ui:inventory`: no missing menu items or shortcuts).

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts`: pass 13, fail 0.
- `npm test`: tests 5452, pass 5444, fail 0.

## Not done (follow-up UX-accent-matched-branding-and-avatar-b-library-and-qa.md)
Harness screenshots and qa:ui across all themes; Library picture source (no library listing reachable from the dialog, hidden).
Not mine, left uncommitted: test/j2kProbe.scratch.test.ts, test/tmpMeasureFrameDrift.test.ts.
