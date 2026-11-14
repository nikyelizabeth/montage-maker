# SEC-suspend-wipe-harness-and-theme-check
Agent: Claude
Result: done (real-hibernate harness written and verified to skip; not yet run on hardware, owner-attended by design)

## What
- `planning/app/checks/sec-disk-encryption-themes.mjs`: opens Settings > Privacy & security > Overview, unlocks, then for each of Mirage, Studio, Hardware, Light, Gray, Pink, High contrast measures the "Windows drive encryption" row (inside dialog, state-text WCAG contrast >= 4.5, focus ring on "Open Windows setting" after real keyboard-modality focus) and screenshots it.
- `planning/app/checks/sec-real-hibernate.mjs`: opt-in `MM_REAL_HIBERNATE_TESTS=1`; suspends the PC, asserts lock screen + `power:resume` after wake. Without the variable: prints SKIP, exit 0 (verified).
- `docs/SECURITY.md` (suspend section) documents both; help page `docs/help/settings/sleep-and-drive-encryption.md` now shows `images/drive-encryption-row.png` (copied with `npm run help:shot`).
- No source (src/) change; MAP unaffected.

## Tests
- Theme check (hw.ps1 check): final run `{"pass":true}`, all 3 setup checks + 7 themes x 4 checks PASS. Contrast ratios: mirage 14.21, studio 14.5, hardware 15.59, light 16.66, gray 10.24, pink 14.68, high-contrast 19.75. State text in harness is "unknown" (no admin).
- Earlier runs failed only on Mirage focus ring: `hasFocus:false` (OS window not foreground right after launch, `:focus-visible` needs it). Harness fix: a warm-up screenshot first. Not an app defect (other themes passed in the same run).
- `npm test`: tests 4746, pass 4740, fail 0, cancelled 0, skipped 6.
- `npm run build`: succeeded.

## Difference table (screenshots read: mirage, light, high-contrast; the rest verified by the measurements above)
| Element | Expected | Observed | Status |
|---|---|---|---|
| Row label/state text | readable | readable in all themes, ratio >= 10.24 | ok |
| Open Windows setting button | visible focus ring | 2px accent outline in all 7 themes | ok |
| Row inside dialog, no clipping | yes | yes, wraps hint under the row | ok |
| Gap between state text and button | small space | "unknown" and the button touch (the `{' '}` collapses next to the button's padding-less edge) | minor, deferred: needs a CSS margin outside this task's Owns |

Screenshots: `planning/app/shots/disk-encryption-{mirage,studio,hardware,light,gray,pink,high-contrast}.png`.

## Not done / follow-ups
- Real hibernate run on hardware (owner must be present to wake the PC); uses the unpackaged harness build, not the packaged dev app.
- Cosmetic spacing between the state text and the button.
