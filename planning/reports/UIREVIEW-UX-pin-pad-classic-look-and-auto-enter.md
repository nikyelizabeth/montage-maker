# UIREVIEW-UX-pin-pad-classic-look-and-auto-enter (1.6.9)

Agent: claude-opus (independent reviewer; did not build this screen)
Result: done
Verdict: **FAIL** (0 high, 1 medium, 7 low). Fix task queued: planning/queue/3451yh1a-FIX-UX-pin-pad-review.md, followed by review 3451yh1b.

## Journey status
Unlock journey (lock screen → PIN profile → keypad/keyboard → unlock or "Wrong PIN."): no regression visible in the shots; builder harness (ux-login-profile-chooser all PASS) and unit tests reported, not re-run here (review-only task, no product change).

## Images read (checkpoint 1, all opened with Read by the reviewer)
- Board: planning/designs/concept/Login.png
- planning/app/shots/fixtures/login-pin-empty-{mirage,light,hc}-1440x900.png (3)
- planning/app/shots/fixtures/login-pin-two-{mirage,light,hc}-1440x900.png (3)
- planning/app/shots/fixtures/login-pin-error-{mirage,light,hc}-1440x900.png (3)
- planning/app/shots/fixtures/login-pin-empty-{mirage,light,hc}-1366x768.png (3)
- planning/app/shots/fixtures/login-pin-two-{mirage,light,hc}-1366x768.png (3)
- planning/app/shots/fixtures/login-pin-error-{mirage,light,hc}-1366x768.png (3)
- planning/app/shots/fixtures/login-keypad-{mirage,light,hc}-{1440x900,1366x768}.png (6)
- Old look: `git grep cf9c6545^ -- src/renderer/src/components/LockScreen.tsx` (pin-dots, 3x4 keypad, ⌫/✓ labels "Delete last digit"/"Unlock", titles with "(Backspace)"/"(Enter)", no Unlock button for PIN). No pre-rebuild keypad screenshot exists.
- Current source checked for labels: LockScreen.tsx:133 (lock glyph), :279-335 (PIN label, input, keypad labels/titles); LoginParts.tsx:16-30 (footer theme label).

Not counted as differences (owner/manager decisions): PIN field replaced by dots + keypad (14:44/15:48 PT); no Unlock button for PIN, ✓ submits (manager); no Private Browsing / + Add profile before unlock (14:15 PT); auto-enter inactive because the PIN length is not exposed (manager decision pending, builder report). Fixture data (profile names Ben/Ann, avatar colours, "Version 1.6.8") is fixture, not UI.

## Table 1: board / old look vs app
| element | board / old look | app | difference | severity |
|---|---|---|---|---|
| Card header lock icon | board: small outline padlock in the accent pink, same weight as the title | OS colour emoji 🔒 (orange/yellow, LockScreen.tsx:133) in all three themes | Off-palette, platform-dependent emoji instead of a design-system icon; the only non-brand colour on the screen; looks the same in HC/light where it should follow the theme | **medium** |
| Space under keypad (no error) | board: links sit ~20 px under the primary action; old: message line only when there is one | ~50 px empty band between the keypad and "Switch user / home" in every no-error state (reserved for "Wrong PIN.") | Card looks bottom-heavy and the link floats detached; reserving a line avoids a jump but the reserve is about twice one text line | low |
| "Wrong PIN." position | board: n/a; rest of the card body is centred on the keypad axis | left-aligned at the card padding (x≈530 at 1440) while label, dots and keypad are centred | Error not on the same axis as what it describes | low |
| ✓ key glyph | board primary: gradient button with bold dark "Unlock"; old: ✓ key | thin dark ✓ text glyph (~14 px) on the gradient in mirage/hc; white in light | Primary action reads as smaller/thinner than the digits; colour of the glyph differs between themes | low |
| ⌫ / ✓ tooltips | old: "Delete the last digit (Backspace)", "Unlock with this PIN (Enter)" | "Delete the last digit", "Unlock with this PIN" | Keyboard shortcut hints dropped from the tooltips (minor regression vs old look) | low |
| Keypad aria-labels | old: "Delete last digit", "Unlock" | "delete last digit", "unlock", "digit 1" (lower case) | Screen readers read fine; inconsistent capitalisation with every other label | low |
| Footer "Theme:" | board: "Theme: Mirage" | "Theme: Mirage" in light and HC shots too (reads `dataset.skin`, LoginParts.tsx:17) | In light/HC the footer names the skin, not what the user sees; pre-existing, not part of this task's diff | low |
| Dots, label, keypad grid, opacity, pressed/hover, HC borders | old: max(4, typed) outline dots filled per digit; opaque 3x4 keypad | matches: 4 outline dots, 2 filled after two digits, opaque `--panel-2` keys, HC keys with visible borders, light keys grey with dark digits | none | — |
| Tiles, brand, footer layout, centring | board | unchanged; column centred at 1440x900 and 1366x768, footer visible | none (spacing between tiles and card is tight at 1366, ~10 px, but fits) | — |

## Table 2: UX check (ADDENDUM-UX-DESIGN-PHILOSOPHY)
| check | finding | severity |
|---|---|---|
| Duplicate controls | none: the Unlock button is gone for PIN, ✓ is the single submit; keyboard Enter uses the same submit | — |
| Look-alike buttons, different behaviour | ⌫ and digits share the key style; standard keypad convention, ⌫ glyph distinct | — |
| Primary action prominence | ✓ is the only gradient key, bottom-right as in phone/OS keypads; glyph thin (see T1) | low (in T1) |
| Unclear labels/icons/tooltips | "Enter your PIN" clear; "Switch user / home" clear; lock emoji (T1 medium); lower-case aria labels (T1 low) | see T1 |
| Keyboard / focus | focus ring drawn on the dot row in every shot (hidden input focused); builder harness: Esc returns to own tile, Tab order via keys; digits/Backspace/Enter on the hidden input | — |
| Screen reader | hidden input labelled "PIN", aria-describedby live text "n of 4 to 8 digits entered" (builder tests); dots aria-hidden | — |
| 1366x768 fit | whole column + footer visible without scroll in all three themes, keys ≥ 44 px | — |
| Wrong-PIN feedback | dots cleared + red "Wrong PIN." in all themes (mirage 1440 shot is the shake frame, card offset ~4 px); left alignment (T1 low) | low (in T1) |

## Verdict
FAIL on one medium: the emoji padlock in the unlock card header does not follow the board's accent outline icon or the design system (and does not change with theme). Everything the owner asked for (classic opaque keypad, dots that fill per digit, no Unlock button for PIN) is present and consistent across the three themes and both sizes. The lows are batched into the same fix task so it is one pass.

## Follow-ups
- planning/queue/3451yh1a-FIX-UX-pin-pad-review.md (fix, Opus), then planning/queue/3451yh1b-UIREVIEW-FIX-UX-pin-pad-review.md (independent re-review).
- Reviewer decision: the parent task file is no longer in planning/queue, so the fix task's Owns line is taken from the builder report's "Touched modules" list.
- Manager: the auto-enter / PIN-length decision is still open (builder report "Needs manager decision"); not part of this review.
