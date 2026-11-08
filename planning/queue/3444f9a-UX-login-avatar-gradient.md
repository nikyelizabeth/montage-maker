# Task

Status: queued
Model: haiku
Id: UX-login-avatar-gradient
Release: 1.6.8
Lane: A
Size: small
Depends: UX-login-chooser-polish
Owns: src/renderer/src/styles.css (login avatar rules only), src/renderer/src/components/HomePage.tsx (ProfileAvatar only, if needed)
Must-not-touch: src/main, src/preload, src/shared/loginChooser.ts, registry format, crypto, hidden-profile handling, PIN/password verification, auto-lock

# Goal
Follow-up from UX-login-chooser-polish (partial). Login.png avatars are visible two-colour diagonal gradients; the current app avatars (`.login-profile .profile-avatar`) still look nearly flat because the per-profile colour is an inline `hsl()` background from `ProfileAvatar` (HomePage.tsx), and the CSS overlay is too faint.

# Checkpoints
1. Pick one approach: (a) add an optional `tone` / `gradient` prop to `ProfileAvatar` that sets a CSS variable (`--avatar-hue`) so CSS builds `linear-gradient(135deg, <colour>, color-mix(in srgb, <colour>, var(--accent-2) 45%))`; or (b) keep the overlay and raise its strength. Prefer (a) for Login.png fidelity. No raw hex.
   Done when: `npm run typecheck` and `npm run design:check` pass.
2. `npm run build`, then `node planning/app/checks/ux-login-profile-chooser.mjs`, then `npm run fidelity:compose -- planning/designs/concept/Login.png planning/app/shots/fixtures/login-chooser.png planning/reports/fidelity/login.png`. Look at the PNG: avatars must show a visible two-tone gradient like the board.
   Done when: the harness passes and the new login.png is committed with `git add -f`.

# Manager decisions
- Keep the per-profile hue (it is the tile colour); the gradient only adds the diagonal second tone.
- Do not touch the Unlock gradient or title (fixed in UX-login-chooser-polish).
