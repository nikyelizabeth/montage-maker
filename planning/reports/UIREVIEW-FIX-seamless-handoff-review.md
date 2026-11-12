# UIREVIEW-FIX-seamless-handoff-review — profile picker -> "Opening…" -> keypad

Agent: claude-opus (independent reviewer; did not build this)
Result: done
Verdict: **FAIL (3 medium, all picker/HC styling)** — the hand-over -> keypad swap itself PASSES: it reads as one screen and only the keypad fades in.
Review-loop cap: this is the second review of this screen, so no fix task. The medium items are in planning/queue-hold/3495a21c-POLISH-seamless-handoff.md (visual polish v5).

## What I looked at (Read myself)
- Board: planning/designs/concept/Login.png (read with the owner decisions: keypad only after a click, PIN keypad stays, no Private Browsing before unlock, hidden profiles never shown).
- App, 1100x700 Mirage: seamless-handoff-after-0-picker, -0b-handover, -1-keypad, -2-back-picker, -3-error-notice.
- App, 1440x900 Mirage: seamless-handoff-after-1440x900-0-picker, -0b-handover, -1-keypad.
- App, Windows light emulated: seamless-handoff-after-light-0-picker, -0b-handover, -1-keypad.
- App, Windows high contrast emulated: seamless-handoff-after-hc-0-picker, -0b-handover, -1-keypad.
- Builder harness output in planning/reports/FIX-seamless-handoff-review.md (geometry 0 px, background diff 0, way back 0 gap, error path PASS). I did not re-run the harness; all 14 shots exist.

## UX judgement
- **Swap reads as one screen: yes.** Hand-over and keypad shots are pixel-identical above the "Protected profile"/"Opening…" line in all three looks and both sizes (brand, avatar, name + lock icon, footer). Only the status text changes and the PIN dots + keypad + actions appear. This was the main goal and it is met.
- **"Opening…" state: good.** Sits in the exact line that becomes "Protected profile"; calm, no spinner jump. In high contrast the reserved keypad card border is already drawn, so the hand-over shows a tall empty bordered box (see table).
- **Way back: good.** after-2-back-picker is identical to after-0-picker (same tiles, same selection), harness 0 gap / ±0 px.
- **Error path: acceptable.** Red one-line notice under "Choose a profile", role=alert, picker stays. It pushes the tiles 12 px down (layout shift) and has no icon; low.
- **Click on a tile (picker -> hand-over):** the layout changes stage (stacked brand + tiles -> compact brand at the top + one avatar). This is the same tiles -> pad stage change as the in-app lock screen and the keypad is too tall to sit under the tiles like the board's card, so it is not a hand-over defect; low.
- **Keyboard/focus:** no shot shows a focus ring on the picker or the keypad; builder ran test/a11yKeyboard.test.tsx only. Not evidenced (low; add a focus shot in the polish task).
- **Small windows:** smallest evidence is 1100x700; keypad column 38–615 px, footer clear. Fine. Nothing smaller evidenced (low).

## Difference table
| element | board | app | difference | severity |
|---|---|---|---|---|
| Picker vertical rhythm / scale | Lockup ~195 px wide, ~25 px gap to "Choose a profile", ~35 px gap to tiles; tiles ~130x145 | Lockup ~125 px (1100) / ~145 px (1440) wide; "Choose a profile" ~10 px under MIRAGE, tiles ~15 px under it; at 1440x900 the group looks small and packed in a large empty screen | noticeably tighter and smaller than the board at both sizes | medium |
| Picker secondary buttons | one secondary style (rounded rect, "+ Add profile" next to Private Browsing) | "+ Add profile" = filled 8 px-radius button; "Sign in with username and password" = lighter outlined pill directly below it | two different secondary button styles stacked in one column (shared-component/ux-guidelines consistency) | medium |
| HC hand-over | — (intent: calm "Opening…" moment) | forced-colours draws the reserved keypad card border, so "Opening…" sits at the top of a tall empty bordered box (360–740 x 103–660) for the whole profile start | reads as a broken/empty page in high contrast (matches the keypad frame, which is the point, but empty) | medium |
| Brand lockup at the swap | — | identical rect on hand-over and keypad (all looks, both sizes) | none | — |
| Avatar / name / lock icon at the swap | — | same place and size; "Opening…" -> "Protected profile" in one line | none | — |
| Footer | Version · encrypted · Theme | same three items, same y on all pages | none (version text differs by build) | — |
| Background | dark Mirage with large M motif | same motif, identical on all three pages | none | — |
| Picker wordmark weight | lighter, very wide tracking | bolder MONTAGE, tighter tracking (app's shared brand-lockup CSS) | weight/tracking | low |
| Picker -> hand-over stage change | tiles stay, card appears below | tiles go, brand becomes compact at the top | stage layout change on click (same as the in-app lock screen; keypad cannot fit below tiles) | low |
| Selected tile border | pink | Mirage pink on "Last used" tile | none | — |
| Keypad digits "1" and "0" | — | glyph sits high (space for letters reserved, none drawn) | optical vertical centring | low |
| Keypad actions | "Forgot PIN?" / "Use password instead" links | "Choose another profile" / "Switch user / Home" pills | labels differ; the pair "Choose another profile" vs "Switch user / Home" is easy to confuse (pre-existing lock screen, not part of this fix) | low |
| Error notice | — | red text, no icon, tiles shift 12 px | layout shift + no icon | low |
| HC avatar | gradient circle | forced colours removes the circle: bare letter on picker tiles, hand-over and keypad | avatar loses its shape in HC (consistent on all pages) | low |
| HC wordmark | — | black backplate boxes behind MONTAGE / MIRAGE on the picker | forced-colour backplate visible | low |
| Light look | — | identical to Mirage (pre-unlock neutral look, Codex decision) | none (by decision) | — |
| Focus rings | — | not shown in any shot | not evidenced | low |

## MISSING (with stated reason; not failures)
- Unlock card visible together with the tiles; the keypad replaces the board's PIN field — owner decisions 2026-11-08 (keypad only after a click, PIN keypad stays).
- "Open a Private Browsing window" button — owner decision 2026-11-08 14:15 (no Private Browsing before unlock).
- Tile subtitles "Protected / Shared" — picker cannot read lock state before unlock (shows "Last used / Profile / Nothing is kept"). Real missing backing data; accepted.
- 4 tiles on the board vs 3 in evidence — test data only.

## Follow-ups
- planning/queue-hold/3495a21c-POLISH-seamless-handoff.md (3 medium + optional low items). No fix task queued (review-loop cap).

## Checks
Review only, no product code changed; no tests run (none apply). Evidence = the 14 shots above plus the builder's quoted harness lines.
