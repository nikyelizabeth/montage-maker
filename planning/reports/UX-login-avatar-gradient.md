# UX-login-avatar-gradient report

Agent: claude
Result: done
Lane: A
Commit: f280c8b (develop) — "1.6.8 UX: UX-login-avatar-gradient ..."

## What / why
Login tile avatars looked flat because the per-profile `hsl()` fill was the only colour and the CSS overlay was too faint.
Chose approach (a): `ProfileAvatar` takes an optional `gradient` prop that sets `--avatar-color` (the same per-profile hue). CSS `.profile-avatar.gradient` builds `linear-gradient(135deg, var(--avatar-color), color-mix(in srgb, var(--avatar-color), var(--accent-2) 45%))`. Unlock gradient/title and hidden-profile handling untouched.

## Files
- src/renderer/src/components/HomePage.tsx (ProfileAvatar + login-tile call site)
- src/renderer/src/components/LoginTiles.tsx (call site passes `gradient`)
- src/renderer/src/styles.css (replaces `.login-profile .profile-avatar` overlay rule with `.profile-avatar.gradient`)
- planning/reports/fidelity/login.png (side-by-side with planning/designs/concept/Login.png)

## Checks (actual output)
- `npm run typecheck`: no output (clean).
- `npm run design:check`: `design:check: OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)`
- `npm run build`: built (electron-vite, main/preload/renderer), exit ok.
- `node planning/app/checks/ux-login-profile-chooser.mjs`: 8 PASS lines (3 tiles listed, hidden/unlisted not shown, own tile selected + unlock card, ArrowRight focus, Esc focus, shots login-chooser / -light / -hc).
- `npm run fidelity:compose -- ...`: `wrote planning/reports/fidelity/login.png (2896x900)`. Visually checked: avatars show a visible two-tone diagonal fill (Nick, Ben, Ann), closer to the board than before. Board colours are more saturated; left as-is per "visible two-tone" acceptance.

## Not done / deviations
- Full `npm test` not run: this is a single small CSS/prop change, not a stage's last commit (per checks rule).
- planning/CODEX-TASK.md Status and planning/CODEX-LOG.md / CODEX-REPORT.md were NOT edited or committed: they were already dirty in the worktree on entry (with many other planning files) and CURRENT-RULES says not to commit dirty paths. Task status should be set to `done` by the runner/owner.
- Commit message initially said 9/9 PASS; amended to 8/8 (local, unpushed).
