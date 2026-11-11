# UIREVIEW-UX-login-keypad-iphone-style — independent UI review
Agent: claude-opus
Result: done
Reviewed commit: 58431667 (UX-login-keypad-iphone-style), board commit 4ba6746d.

## Verdict: FAIL (0 high, 4 medium, 7 low)
The owner's request is met in substance: keypad hidden until a profile is clicked, "Sign in with username and password" pill on the launch picker, round semi-opaque keys with no card behind, dots kept, action rows are pill buttons. Four medium differences remain (wrong-PIN message placement, always-on focus ring around the dots, two look-alike pills with near-identical labels, no evidence for themes other than Mirage/Light). One fix round queued: `planning/queue/3495b1a-FIX-UX-login-keypad-iphone-style-review.md`, then review `3495b1b-UIREVIEW-...`.

## Images read (all, with the Read tool)
- Mockups (16): `planning/mockups/login-keypad/login-keypad-{launch,pad,wrong,user}-{mirage,light}-{1366x768,1920x1080}.png`.
- App (12): `planning/app/shots/ux-login-keypad-{picker,user-form,pad,wrong}-{mirage,light}-1366.png`, `ux-login-keypad-pad-{mirage,light}-1920.png`, `ux-login-keypad-in-session-{tiles,pad}-mirage-1366.png`.
- Code read to confirm one finding: `src/renderer/src/styles.css:2340` (`.pin-entry:focus-within .pin-dots { outline: 2px solid var(--focus) }`).

## Standing rules
| rule | status |
|---|---|
| No menu row on Login/lock (mockup shows one) | OK — app has none; mockup error, not a difference |
| PIN keypad stays (1-9, delete, 0, enter; dots fill per digit) | OK |
| No Private Browsing before unlock | OK — none on picker, form or pad |
| Hidden profiles never shown | OK — picker shows Ann, Nicole, Guest only; hidden profiles only via the username form |
| Brand lockup (A1 mark + MONTAGE MIRAGE) | OK — lockup on every screen (inline compact on pad/form, stacked on pickers) |
| Login column centred vertically | OK at 1366x768 and 1920x1080 |

## Mockup vs app
| element | mockup | app | difference | severity |
|---|---|---|---|---|
| Wrong-PIN message | "Wrong PIN." between the dots and the keypad, where the eye is | below the keypad (under 0), between keypad and pills | error moved away from the dots; reads as belonging to the pills | **medium** |
| Dots at rest | plain dots, no frame | pink/red 2 px rounded outline around the dots on every pad shot (`:focus-within`, hidden input is auto-focused) | always-on ring reads like an error/field outline; mockup has none; red-pink in Light looks like a validation error | **medium** |
| Action pills | "Sign in a different way" · "Switch user / Home" | "Choose another profile" · "Switch user / Home" | the two pills say almost the same thing (choose profile vs switch user) but do different things (back to tiles vs leave to picker/Home) — see UX table | **medium** |
| Themes | Mirage + Light boards | only Mirage + Light shot | High contrast, Pink, Gray, Studio, Hardware not evidenced; keys are tinted from the text colour, so contrast must be checked (all-themes gate, owner 2026-11-09 15:03) | **medium** |
| ✓ enter key glyph | large bold ✓ (~28 px) | small thin ✓ (~16 px), dark on the gradient | glyph undersized vs the digits; weak at a glance | low |
| Avatar | pink→violet gradient | flat magenta | colour style only | low |
| Name block | name, "Enter your PIN" | 🔒 name, "Protected profile", "Enter your PIN" | extra line (builder kept existing info; accepted) | low |
| Brand on pad | mark only | inline lockup (mark + small wordmark) | brand rule wins; at 1920 the wordmark is very small (~11 px caps) | low |
| Username form | watermark M behind, footer (version · encrypted · theme) | no watermark, no footer; inline lockup instead of stacked | picker window is a plain page; footer info missing here only | low |
| Picker extra button | tiles + username pill | tiles + "+ Add profile" (square-cornered) + username pill (round) | two secondary buttons with different shapes stacked; existing feature kept | low |
| In-session tiles | (no board; uses launch board) | lockup in a different, tighter font; "Choose a profile" sits tight under MIRAGE; selected tile pink vs violet on launch picker | launch picker and in-session picker look like two different screens | low |
| Footer version | 1.6.10 | 1.6.8 | matches package.json 1.6.8; mockup text only | none |

## UX check
| check | finding | severity |
|---|---|---|
| Duplicate controls | none on the pad (one ✓, one delete). Launch picker: one username route. | — |
| Look-alike buttons, different behaviour | "Choose another profile" (back to tiles in this window) and "Switch user / Home" (leave to the picker / Home) are identical pills with near-synonymous labels; a user cannot predict which one keeps them on this screen. Suggest "Back" (or "Other profiles") + "Switch user / Home", or one control. | medium |
| Priority tier | Primary: keypad + ✓. Secondary pills under it. Correct. | — |
| Unclear labels | see above; "Sign in a different way" only appears with a backup method (accepted, explained in the builder's decisions). | (above) |
| Next step obvious | Picker: yes ("Choose a profile" + tiles). Pad: yes. Wrong PIN: the message is far from the dots (above). | (above) |
| Small window | 820x620 picker: tiles, Add profile and username pill all visible without scrolling (in-app check: button inside 581 px viewport). 1366x768 pad: keypad + pills + footer fit. | OK |
| Keyboard/focus | Focus ring present (good) but shown permanently around the dots even with mouse use; should be keyboard-only (`:focus-visible` on the input / `:has(:focus-visible)`) or a subtler token. Keys keep aria-labels (builder test). | medium (above) |
| Themes readable | Mirage + Light readable: digits, letters, dots, pills all legible. Light key fill is a pinkish grey with dark text: fine. HC/Pink/Gray untested. | medium (evidence) |

## Fix task
`planning/queue/3495b1a-FIX-UX-login-keypad-iphone-style-review.md` (Opus, lane A). Review-loop cap: this is the one fix round; review `3495b1b-UIREVIEW-UX-login-keypad-iphone-style` follows it. Lows are listed there as optional; anything left after that goes to queue-hold (visual polish v5).

## Tests
Review only; no product code changed, no tests run (none needed for a report-only commit).
