# FIX-UX-login-keypad-iphone-style-review
Agent: claude-opus
Result: done (review fixes); owner auto-unlock decision moved to follow-up `planning/queue/3495b1c-UX-login-keypad-auto-unlock-setting.md`

## Journey status
Unlock journey (picker → profile click → keypad → wrong PIN → retry) unchanged in behaviour and passing (harness 25/25). No PIN verification, limiter, lockout or hidden-profile code changed.

## What / why
Fixes the 4 medium findings of `planning/reports/UIREVIEW-UX-login-keypad-iphone-style.md`.
1. **Wrong-PIN message position** — `SecretPad.tsx`: the PIN message (`.lock-error.pin-message`, role="alert") is rendered between the dots form and the keypad; password forms keep it under Unlock. Line reserved by the existing `min-height: 1.4em`, so the keypad does not jump on the lock screen. Shared with the Browser unlock card (its empty slot collapses as before).
2. **Dots focus ring keyboard-only** — the hidden PIN input is always focused, so `.pin-entry:focus-within .pin-dots` drew the ring on every state. SecretPad now sets `data-kbd-focus="true"` on the form after a Tab keydown and clears it on any pointerdown; CSS ring rule requires it. High contrast keeps the `--focus` ring for keyboard users.
3. **Look-alike pills** — "Choose another profile" → **"Other profiles"** (data-action `other-profile` unchanged); "Switch user / Home" unchanged. Recorded in planning/design/DESIGN-DECISIONS.md. No help page or helpTopics text quoted the old label (grep).
4. **All themes** — harness extended: pad (2 digits) + wrong PIN in High contrast, Pink, Gray, Studio, Hardware at 1366x768. All read: digits, letters, dots, pills, message, ✓ legible in every theme; nothing needed fixing.
5. **Lows done (cheap):** ✓ glyph at the digits' size (`--font-xxl`, weight 800); keypad hover no longer draws the global accent border (key under the mouse looked selected — seen in the first shots), HC keeps the text-colour border on hover.

## Self-check vs board (images read: board pad/wrong mirage+light 1366, app pad/wrong in all 7 themes, keyboard-focus shot)
| element | board | app | status |
|---|---|---|---|
| Wrong-PIN message | between dots and keypad | between dots and keypad (harness `between: true`, all themes) | fixed |
| Dots frame at rest | none | none after mouse use (harness ring=false, 9 runs) | fixed |
| Dots ring on keyboard focus | — | 2 px `--focus` ring after Tab/Shift+Tab (`pad-keyboard-focus-mirage-1366.png`) | fixed (a11y) |
| Action pills | "Sign in a different way" · "Switch user / Home" | "Other profiles" · "Switch user / Home" (+ "Sign in a different way" when a backup method exists) | fixed (distinct labels); board's first pill MISSING by design — harness profile has no backup method (manager decision) |
| Themes | Mirage + Light | Mirage, Light, HC, Pink, Gray, Studio, Hardware shot and read | fixed (evidence) |
| ✓ glyph | large bold | digits' size, bold | fixed |
| Key hover | darker fill | darker fill, no accent border | fixed |
| Avatar | pink→violet gradient | magenta gradient (ProfileAvatar `gradient`) | MISSING — low, avatar colour comes from the shared ProfileAvatar palette; polish v5 |
| Name block | name + "Enter your PIN" | lock icon, name, "Protected profile", "Enter your PIN" | kept (manager decision) |
| Brand | mark only | inline lockup | kept (brand rule) |
| Menu row | shown | none | kept (owner rule: no menu row on Login) |
| Footer version | 1.6.10 | 1.6.8 | mockup text only |
| Username-form footer / in-session tile font / "+ Add profile" radius | — | unchanged | not done (low, optional) → polish v5 via next review |

Side-by-sides: `planning/reports/fidelity/FIX-login-keypad-{pad,wrong}-{mirage,light}-1366.png`.

## Per-theme readability (1366x768, pad + wrong)
| theme | shots | readable | fixed |
|---|---|---|---|
| Mirage | pad-mirage-1366, wrong-mirage-1366, pad-keyboard-focus-mirage-1366 | yes | — |
| Light | pad-light-1366, wrong-light-1366 | yes | — |
| High contrast | pad-hc-1366, wrong-hc-1366 | yes (white key borders, white digits) | hover border kept text colour |
| Pink | pad-pink-1366, wrong-pink-1366 | yes | — |
| Gray | pad-gray-1366, wrong-gray-1366 | yes | — |
| Studio | pad-studio-1366, wrong-studio-1366 | yes | — |
| Hardware | pad-hardware-1366, wrong-hardware-1366 | yes | — |
(The 5 extra themes are shot on the in-session lock → own tile → keypad, the same component, because in the test profile a restarted process does not accept the correct PIN, so the attempt counter could only be reset inside the setup process. Not investigated further: test-environment keyring behaviour, outside this task.)

## Tests (real output)
- `npm run typecheck` → clean.
- `node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx test/loginPickerButton.test.ts test/lockSession.test.ts test/profilePrivacy.test.ts` → tests 26, pass 26, fail 0. New assertions: message between form and keypad; `data-kbd-focus` off after mount, on after Tab, off after pointerdown; "Other profiles" label ≠ "Switch user / Home".
- `npm run build` → ok.
- `node planning/app/checks/ux-login-keypad.mjs` → `RESULT: all 25 passed`.
- `npm test` (full) → tests 3641, pass 3636, fail 0, skipped 5.
- `npm run docs:map:check` was stale → `npm run docs:map` regenerated (1628 files).

Harness changes: devtools targets filtered to app pages (a Browser web page — https://www.google.com — is now a target and was picked first); wrong-PIN poll instead of a fixed 120 ms wait; extra-theme runs; mouse-vs-keyboard ring checks.

## Commits
See CODEX-LOG line / task Output.

Note for the reviewer: `ux-login-keypad-picker-light-1366.png` is identical to the mirage one — the launch picker has used the neutral pre-unlock look since FIX-seamless-handoff-review (bc4b64fa) and no longer follows the emulated colour scheme. Picker untouched by this task.

## Not done / follow-ups
- Owner decision 21:25/21:26 (auto-unlock setting, PIN length metadata, ✓ stays): needs a new Preferences setting and PIN-length metadata in `security.ts` (Must-not-touch here, and security-sensitive → senior review) → `planning/queue/3495b1c-UX-login-keypad-auto-unlock-setting.md`, coordinated with lane B's `3481a13c-UX-browser-pinpad-auto-unlock` (shared SecretPad: one implementation).
- Lows left: avatar gradient colours, username-form footer, in-session tile lockup font/spacing, "+ Add profile" radius → next review sends them to queue-hold (polish v5).
- Review: `planning/queue/3495b1b-UIREVIEW-UX-login-keypad-iphone-style.md` (last review; review-loop cap).
