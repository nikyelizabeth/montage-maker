# UIREVIEW-FIX-UX-pin-pad-review (1.6.9)

Agent: claude-opus (independent reviewer; did not build this screen)
Result: done
Verdict: **PASS** (0 high, 0 medium, 3 low). No fix task queued. Manager writes the SIGNOFF line.

## Journey status
Unlock journey (lock screen → PIN profile → keypad/keyboard → unlock or "Wrong PIN."): no regression visible in any shot. Builder's harness (ux-login-profile-chooser all PASS), full suite (exit 0) and build are reported in planning/reports/FIX-UX-pin-pad-review.md; not re-run here (review-only task, no product code changed).

## Images read (checkpoint 1, every image opened with Read by the reviewer)
- Board: planning/designs/concept/Login.png
- planning/app/shots/fixtures/login-pin-empty-{mirage,light,hc}-1440x900.png (3)
- planning/app/shots/fixtures/login-pin-two-{mirage,light,hc}-1440x900.png (3)
- planning/app/shots/fixtures/login-pin-error-{mirage,light,hc}-1440x900.png (3)
- planning/app/shots/fixtures/login-pin-empty-{mirage,light,hc}-1366x768.png (3)
- planning/app/shots/fixtures/login-pin-two-{mirage,light,hc}-1366x768.png (3)
- planning/app/shots/fixtures/login-pin-error-{mirage,light,hc}-1366x768.png (3)
- planning/app/shots/fixtures/login-keypad-{mirage,light,hc}-{1440x900,1366x768}.png (6)
- Source spot check (labels, not visible in shots): src/renderer/src/components/LockScreen.tsx:135 (`<Icon name="lock" size={18} />`), :338 (aria-labels "Delete last digit" / "Unlock" / "Digit n"), :339 (titles "Delete the last digit (Backspace)", "Unlock with this PIN (Enter)", retry wait text).

Not counted as differences (owner/manager decisions): dots + opaque keypad instead of the board's field (14:44/15:48 PT); no Unlock button for PIN, ✓ submits; no Private Browsing / + Add profile before unlock (14:15 PT); auto-enter inactive (PIN length not exposed). Fixture data (Ben/Ann, avatar colours, "Version 1.6.8") is fixture, not UI.

## Previous review items (UIREVIEW-UX-pin-pad-classic-look-and-auto-enter)
| previous item | severity then | now | status |
|---|---|---|---|
| OS emoji padlock in card header | medium | outline lock icon in the accent colour, pink in mirage, deep pink in light, pink in HC; same weight as the title | fixed |
| ~50 px empty band under keypad | low | ~20 px reserved line, link ~1 line under the keypad (1440: keys end y≈741, link y≈778; 1366: keys end ≈649, link ≈682) | fixed |
| "Wrong PIN." left-aligned | low | centred on the keypad axis in all 6 error shots | fixed |
| thin ✓, white in light | low | dark brand ink ✓ in all three themes, larger than before | fixed (see L1) |
| tooltips lost (Backspace)/(Enter) | low | restored (source :339) | fixed |
| lower-case aria-labels | low | "Digit n", "Delete last digit", "Unlock" (source :338) | fixed |
| footer "Theme: Mirage" in light/HC | low | "Theme: Mirage · Light" / "Theme: Mirage · High contrast" / "Theme: Mirage" | fixed |

## Table 1: board / old look vs app
| element | board / old look | app | difference | severity |
|---|---|---|---|---|
| Card header icon + title | accent outline padlock + "Unlock Nick", "Protected profile" right | same, all themes and sizes | none | — |
| ✓ key glyph (L1) | board primary: bold dark "Unlock" label | dark ✓ on the gradient, ~digit-sized; reads only slightly heavier than the digits at 1366 | Primary still relies on the gradient fill rather than a heavy glyph; acceptable and consistent across themes | low |
| Tile row → card gap at 1366x768 (L2) | board ~35 px between tiles and card | ~10 px (tiles end y≈330, card starts ≈339) | Tight but fits; pre-existing (noted in previous review), not part of this fix | low |
| Error line → link at 1366x768 (L3) | n/a | "Wrong PIN." (y≈662) and "Switch user / home" (y≈682) close together | Slightly cramped in the error state only; readable, no overlap, no layout jump | low |
| Dots, label, keypad grid, key colours, HC borders | old: outline dots filled per digit; opaque 3x4 keypad | 4 dots, 2 filled after two digits; opaque keys; light grey keys with dark digits; HC keys with visible borders | none | — |
| Wrong-PIN state | old: dots cleared + message | dots cleared, red centred "Wrong PIN." (mirage 1440 error frame shows the shake offset ~5 px, expected) | none | — |
| Brand, tiles, footer, centring | board | lockup and A1 mark unchanged; column centred at both sizes; footer visible | none | — |
| Footer theme label | "Theme: Mirage" | follows theme (see above) | none | — |

## Table 2: UX check (ADDENDUM-UX-DESIGN-PHILOSOPHY)
| check | finding | severity |
|---|---|---|
| Duplicate controls | none: ✓ is the single PIN submit; Enter key uses the same submit | — |
| Look-alike buttons, different behaviour | ⌫ shares the key style but has a distinct glyph, standard keypad convention | — |
| Primary action prominence (✓ vs digits) | ✓ is the only gradient key, bottom-right; dark ink readable in all themes (L1) | low |
| Labels / icons / tooltips | design-system lock icon; capitalised aria-labels; tooltips carry the shortcuts | — |
| Keyboard / focus | focus ring on the dot row (hidden input focused) in every shot; digits/Backspace/Enter work (builder tests) | — |
| Screen reader | hidden input labelled "PIN" with live "n of 4 to 8 digits entered" (builder tests); dots aria-hidden; icon aria-hidden | — |
| 1366x768 fit | whole column + footer visible, no scroll, all three themes; keys ≥ 44 px (L2/L3 spacing only) | low |
| Wrong-PIN feedback | dots cleared + centred red "Wrong PIN." in all themes and sizes | — |

## Verdict
PASS: the medium (emoji padlock) and all six lows of the previous review are fixed in every theme and size. Remaining items are three lows (✓ glyph weight, tight tile→card gap and error→link spacing at 1366x768); none needs a fix task. Batch them into a later login polish task if the manager wants them.

## Follow-ups
- None queued (no high/medium). Lows L1–L3 above are for the manager's discretion.
- Builder note carried over: password profile "Unlock" button still uses `--accent-fg` (white in light) on the gradient — outside this PIN screen, not visible in these shots.
