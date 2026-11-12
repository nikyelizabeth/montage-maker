# FIX-seamless-handoff-review — picker -> "Opening…" -> keypad reads as one screen

Agent: claude-opus
Result: done
Commit: see CODEX-LOG line (one commit for the whole task)

## Journey status
Profile sign-in (picker -> click profile -> keypad) works, no regression; window mechanics unchanged and still pass (0 gap samples,
±0 px, 49-95 ms overlap). New: at the swap the brand, avatar, name, status line, font, background and footer are identical (0 px,
colour difference 0) at 1100x700, 1440x900 and in Mirage / Windows light / Windows high contrast; only the keypad fades in. The way
back (Choose another profile) and the error path (refused start -> notice on the tiles) now have harness evidence and pass.

## What and why
- Root cause of every medium item: the picker's pages were a hand-copied look (system font, purple accent, own geometry), so they
  drifted from the lock screen. Fix: ONE CSS source (owner addition 2).
  - `src/main/loginLook.ts` (new): reads the renderer's own built stylesheet (the one `out/renderer/index.html` links), inlines
    the login fonts (Inter, Space Grotesk; latin + latin-ext; 400/600/700) as `data:` URLs, drops every other `url()`, and escapes `<`.
    Cached per process; '' if the build output is missing.
  - `src/main/pickerPage.ts`: the chooser and the hand-over page are built from the lock screen's own classes
    (`lock-screen login-screen login-stage-tiles|pad`, `login-brand(-compact)`, `brand-lockup`, `login-who`, `profile-avatar large
    gradient`, `login-card-title` + lock icon, `login-card-kind`, `login-footer`) on `<html data-theme data-skin data-accent data-daw>`
    of the pre-unlock appearance (DEFAULT_APPEARANCE). CSP gains only `font-src data:`; still no script. Mark SVG has the same optical
    sizes as BrandMark.tsx. The hand-over shows initials like the keypad (no image) and "Opening…" in the keypad's
    "Protected profile" line. Other picker forms (username, sign-up, admin choice) get the pre-unlock tokens (Mirage accent instead
    of purple) but keep their own layout (out of scope).
  - `src/main/pickerRole.ts`: passes the look; harness-only `MM_TEST_PICKER_SIZE=WxH` (only with test hooks on).
  - `LockScreen.tsx` + `styles.css`: the keypad body is wrapped in `.login-pad-body`, whose min-height reserves the PIN keypad's
    height (4 key rows + 3 row gaps with the keypad's own clamps + a measured remainder: 182 px, 174 px under 800 px high; includes a
    second row of action pills for profiles with "Sign in a different way"). The hand-over page draws the same empty box, so the
    avatar/name sit where the keypad screen puts them.
- Harness `planning/app/checks/fix-seamless-handoff.mjs`: new `--size`, `--look=light|hc` (CDP media emulation on every page),
  `--paths`; element-rect comparison (<= 2 px), computed fonts + `document.fonts.check`, background sampled at 8 points with sharp
  (tolerance 6 per channel), way back (window samples) and error path. Setup fixed for the current first-run screen (it no longer
  dismissed onboarding, so the PIN was not set) and page targets exclude the browser view (`https:`).

## Codex decisions
- Theme (checkpoint 3): before unlock both processes show the neutral pre-unlock appearance (Mirage skin + Mirage accent). The
  keypad already did (main/appearanceState.ts: a locked profile's choice is never shown); the picker followed the Windows light/dark
  base with a purple accent and a dead light palette. Safest option: the picker uses exactly the same neutral look; no profile
  theme is ever shown before unlock. So "Light" = Windows light mode emulated (both stay Mirage), "High contrast" = Windows forced
  colours emulated (both follow it identically). Evidence: after-light-*, after-hc-*.
- Reserve for the PIN keypad on the keypad screen: password/other-method profiles get empty space under their actions (column
  sits a little higher than before). Accepted so the avatar never jumps; banners (password required, lockout) still grow the card.
- Hand-over avatar = initials (as the keypad draws it), even if the tile shows a custom image: the swap is the moment that matters.
  Follow-up idea (not done): let the keypad screen show the registry avatar image too.
- Error path evidence uses a start the picker refuses (Guest turned off after the tiles were drawn): the same `go -> onError ->
  home(notice)` path as a failed launch. A real launch failure was not forced.

## Tests and checks (real output)
- `npm run typecheck`: clean.
- Targeted: `node --import ./test/ts-hooks.mjs --test --test-reporter=dot test/loginLook.test.ts test/appearance.test.ts
  test/loginPickerButton.test.ts test/accounts.test.ts test/pickerPage.test.ts test/windowHandoff.test.ts test/profilePrivacy.test.ts
  test/theme.test.ts test/a11yKeyboard.test.tsx` -> 80 dots, no failure.
- Full `npm test`: `ℹ tests 3615 / ℹ pass 3610 / ℹ fail 0 / ℹ cancelled 0 / ℹ skipped 5`.
- `npm run build`: ok. `npm run docs:map` regenerated (check was stale after the new module).
- New `test/loginLook.test.ts`: font inlining / url drop / `<` escape; picker + hand-over use the pre-unlock attributes, the look,
  `font-src data:`, the lock-screen classes (and LockScreen.tsx still has them); the reserve uses the keypad's exact clamps.
- Harness (after `npm run build`), verbatim result lines:
  - `node planning/app/checks/fix-seamless-handoff.mjs after --paths` -> `RESULT after: all 15 passed`
    (geo `{"lockup":0,"mark":0,"wordmark":0,"avatarCentre":0,"avatarSize":0,"nameCentre":0,"statusLine":0,"footer":0}`,
    background `pickerVsKeypad":0,"handoverVsKeypad":0`, way back `{"profile":[4012,692,1116,708],"picker":[4012,692,1116,708],"longestGapRun":0,"profileGone":true}`,
    error `{"notice":{"text":"Guest sessions are turned off.","role":"alert","stage":"tiles"},"samples":201,"pickerAlways":true,"otherWindow":false}`)
  - `... after --size=1440x900` -> `RESULT after-1440x900: all 12 passed` (geo all 0)
  - `... after --look=light` -> `RESULT after-light: all 12 passed` (geo all 0, background 0)
  - `... after --look=hc` -> `RESULT after-hc: all 12 passed` (geo all 0, background 0; black forced-colour canvas on all three)
  - Measurement runs (before the reserve) at 1100x760 and 1600x1000 confirmed the formula: body 419.3 px predicted 419.4; 467.8 px
    at 1000 high with the same constant as 900.

Shots (planning/app/shots/): seamless-handoff-after-{0-picker,0b-handover,1-keypad,2-back-picker,3-error-notice}.png and
-samples.json / -back-samples.json; seamless-handoff-after-1440x900-*, -after-light-*, -after-hc-* (0-picker, 0b-handover, 1-keypad).
Measurement-only shots m1-*/m2-* are scratch (Manager: delete).

## Difference table (Read: Login.png, after-0-picker, after-0b-handover, after-1-keypad, after-hc-0b/1, after-3-error-notice)
| element | board / intent | app now | status |
|---|---|---|---|
| Brand lockup at the swap | same in both | identical rect (0 px) at 1100x700 and 1440x900 | fixed |
| Avatar at the swap | stays put | centre 0 px, size 0 px | fixed |
| Name at the swap | same place/type, lock icon | same rect, Inter 600 18px, lock icon on both | fixed |
| Status line | — | "Opening…" in the line that becomes "Protected profile" (same y) | fixed |
| Font (picker, hand-over, keypad) | one app font | Inter / Space Grotesk loaded on all three (`document.fonts.check` true) | fixed |
| Background tint | same | 8 sampled points: difference 0 (Mirage, light, hc) | fixed |
| Picker wordmark | one geometric face, tight | Space Grotesk stacked lockup from the app CSS (same as the lock screen tiles stage) | fixed |
| Footer | Version · encrypted · Theme | same three items, same y on hand-over and keypad | fixed (low) |
| Selected tile border | pink | Mirage accent pink | fixed (low) |
| Themes (Mirage/Light/HC) | picker = keypad skin | neutral pre-unlock look on both; OS light: both Mirage; OS HC: both forced colours | fixed (Codex decision) |
| Error path | notice on tiles, picker stays | harness PASS + shot | fixed (evidence) |
| Way back | picker in place, no gap | harness PASS (±0 px, 0 gap) + shot | fixed (evidence) |
| Board unlock card always visible / Private Browsing button / 4 tiles | board | keypad only after a click; no Private Browsing before unlock; 3 test profiles | MISSING by owner decision (CURRENT-RULES 2026-11-08) |
| Tile subtitles "Protected / Shared" | board | "Last used / Profile" (picker cannot read lock state before unlock) | MISSING (no backing data pre-unlock) |

## Not done / follow-ups
- Review 3495a21b-UIREVIEW-FIX-seamless-handoff-review queued (review-loop cap: remaining differences go to queue-hold).
- Keypad screen could show the profile's registry avatar image (hand-over and tile would then match for image avatars).
- LockScreen.tsx: the wrapped block keeps its old indentation (no formatter in the test gate); reformat when next touched.

## Manager: delete
planning/app/shots/seamless-handoff-m1-*.png, seamless-handoff-m1-*-samples.json, seamless-handoff-m2-*.png, seamless-handoff-m2-samples.json (measurement scratch).
