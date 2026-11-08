# UX-login-chooser-polish report

Agent: claude
Result: partial (gaps 2 and 3 fixed; gap 1 avatar gradient still not matching the board, follow-up 3444f9a-UX-login-avatar-gradient.md queued)
Lane: A (develop)

## Changes
- `src/renderer/src/components/LockScreen.tsx`: the unlock card title now uses the same name as the selected tile (chooser registry name for the own profile, falling back to the settings name). Gap 3.
- `src/renderer/src/styles.css`:
  - `.brand-wordmark, .login-screen` now both define `--brand-a` / `--brand-b` (same two existing values, token scope only, no new hex). `--brand-b` was undefined on the lock screen, so `.login-unlock` fell back to light pink `--accent-2`. `.login-unlock` now uses `var(--brand-a)` → `var(--brand-b)`. Gap 2.
  - `.login-profile .profile-avatar` gets a `background-image` overlay: `linear-gradient(135deg, transparent 20%, color-mix(in srgb, var(--accent-2) 70%, transparent))` on top of the inline per-profile colour. Gap 1, partial.
- Deviation from the task text: the task said to build the avatar gradient from the tile colour; the colour is an inline `hsl()` set by `ProfileAvatar` in HomePage.tsx (not in Owns), so CSS cannot reference it. The overlay is the in-scope option. It is too faint.

## Tests and checks (actual output)
- `npm run typecheck`: `tsc --noEmit`, no errors.
- `npm run design:check`: `design:check: OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)`.
- `node --import ./test/ts-hooks.mjs --test test/loginChooser.test.ts test/a11yKeyboard.test.tsx test/ui/qaUi.test.ts`: `ℹ tests 18`, `ℹ pass 18`, `ℹ fail 0`.
- `npm run build`: built (`✓ built in 584ms` for renderer), run twice (before and after the overlay tweak).
- `node planning/app/checks/ux-login-profile-chooser.mjs`: all PASS, including `🔒 Unlock Nick` in the card text; shots login-chooser.png, -light.png, -hc.png written.
- `npm run fidelity:compose -- planning/designs/concept/Login.png planning/app/shots/fixtures/login-chooser.png planning/reports/fidelity/login.png`: `wrote planning/reports/fidelity/login.png (2896x900)`.
- Full `npm test` not run (task text asks only for the targeted tests; this is a UI-only diff). Not claimed.

## Visual check
- Unlock button: pink → purple, matches the board.
- Title: "Unlock Nick" matches the selected tile.
- Avatars: still close to flat; the overlay is not enough. Not claimed as fixed.

## Follow-ups
- `planning/queue/3444f9a-UX-login-avatar-gradient.md`: make the avatar gradient visible (optional tone prop on `ProfileAvatar` or stronger overlay), re-run the harness and the side-by-side.
- Not in scope, noted: the app shows 3 profile tiles (Nick, Ben, Ann) against the board's 4 (Nick, Studio, Client work, Guest). That is profile data, not this task.

## Git
- Working tree was already dirty on entry (many planning/app/shots PNGs, deleted planning/queue files, and other planning files from other sessions). Those were not committed. Only this task's paths were staged.
