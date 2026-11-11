# Visual polish v5 note: profile picker / seamless hand-over (from UIREVIEW-FIX-seamless-handoff-review)

Status: hold
Model: opus
Agents: claude-opus
Id: POLISH-seamless-handoff
Release: next private build
Lane: A
Size: small
Depends: FIX-seamless-handoff-review
Owns: src/main/pickerPage.ts, src/main/loginLook.ts, src/renderer/styles.css (login-* rules only), planning/app/checks/fix-seamless-handoff.mjs, planning/reports/POLISH-seamless-handoff.md
Must-not-touch: native/, the hand-over/keypad geometry contract (brand, avatar, name, status line, footer must stay 0 px apart between hand-over and keypad), main/appearanceState.ts pre-unlock rule
Source review: planning/reports/UIREVIEW-FIX-seamless-handoff-review.md (verdict FAIL, 3 medium, picker/HC styling only; review-loop cap means no fix task)

## Medium items
1. **Picker vertical rhythm and scale.** On the board the lockup is ~195 px wide with ~25 px to "Choose a profile" and ~35 px to the tiles (tiles ~130x145). The app picker is smaller (~125 px lockup at 1100x700, ~145 px at 1440x900) and packed: subtitle ~10 px under MIRAGE, tiles ~15 px under the subtitle. Use the board spacing (via spacing tokens) and let the lockup/tiles scale up on larger windows, column still centred.
   Done when: harness measures gap(MIRAGE bottom -> subtitle top) >= 20 px and gap(subtitle bottom -> tiles top) >= 28 px at 1100x700 and 1440x900, and the 1440x900 lockup is >= 180 px wide; existing geometry checks between hand-over and keypad still 0 px.
2. **One secondary button style on the picker.** "+ Add profile" (filled, 8 px radius) and "Sign in with username and password" (outlined pill) are two different secondary styles stacked in one column. Use the shared secondary button for both (design-system component, no one-off CSS); put them on one row if they fit, else stack with the same width.
   Done when: harness asserts both buttons have the same computed border-radius, background and border colour; shot at 1100x700 and 1440x900 Mirage + hc.
3. **High-contrast hand-over shows an empty bordered box.** In forced colours the reserved keypad card border (.login-pad-body / card) is drawn on the hand-over page, so "Opening…" sits at the top of a tall empty frame for the whole profile start. Keep the reserved height (geometry must not change) but do not draw the card border on the hand-over page until the keypad exists, OR draw it on both but show a centred "Opening…" progress line inside; pick the option that keeps the hand-over -> keypad swap reading as one screen in HC.
   Done when: `node planning/app/checks/fix-seamless-handoff.mjs after --look=hc` still passes (geo 0) and a Read of the new hc 0b-handover shot shows no empty bordered frame (or a frame with a visible progress element).

## Low (optional)
- Keypad digits "1" and "0" sit high (letter space reserved but empty): centre them optically.
- Error notice: add the shared alert icon and reserve its line so the tiles do not shift 12 px.
- HC: avatar loses its circle (forced colours) — add a `forced-colors` outline; wordmark backplates on the picker (`forced-color-adjust` on the lockup text).
- Picker wordmark weight/tracking vs board (shared brand-lockup; only if the shared component changes everywhere).
- Keypad action labels "Choose another profile" vs "Switch user / Home" are easy to confuse; clarify wording (pre-existing lock screen).
- Evidence gaps: add one focus-ring shot (Tab to a tile, Tab to a keypad key) and one 1024x768 run.

## Manager decisions already made
- Separate processes stay; the picker hides only after the profile says "shown"; window mechanics pass (0 gap samples, ±0 px).
- Before unlock both picker and keypad use the neutral pre-unlock look (Mirage skin + accent); a profile's own theme is never shown before unlock. Windows light changes neither; Windows HC applies to both.
- One CSS source: picker pages use the renderer's built stylesheet and the lock screen's class names; the keypad body reserves the PIN keypad height.
- MISSING by owner decision: unlock card with tiles, Private Browsing before unlock, "Protected/Shared" tile subtitles (no pre-unlock data).
- Review-loop cap: this note is the only follow-up; no further UIREVIEW for this screen unless the manager re-queues it.
