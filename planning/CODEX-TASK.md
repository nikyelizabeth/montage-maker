## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (IMG-core-d, Claude)
Done: 1, 2, 3, 4 (harness checks ALL PASS; command-binding bug fixed; help + offline help; full tests 6846/0 fail; build OK)
Next action: none (task done; see planning/reports/IMG-core-d.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: IMG-core-d
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: IMG-core-c
Owns: planning/app/checks/image-studio*.mjs, docs/help/image/*, help screenshots, offline help
Must-not-touch: stable checkout/data; runner/release scripts; queues; second image pipeline; docs/automation/exposed-commands.json; src/ (unless the harness shows a real bug)
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/image-studio*.test.ts; full npm test + build before final
Patent: none

# Goal
Finish IMG-core-c checkpoint 2: a working harness check with real screenshots, help images, offline help.

# Checkpoints
1. Fix `planning/app/checks/image-studio-ui.mjs` (exists, currently FAILS in navigation, not in the app). With `MM_FLAG_IMAGE_STUDIO=1` + `MM_TEST_HOOKS=1` flags are on (`window.api.flags()` shows imageStudio:true) and the page list contains "Image", but synthetic `click` events on `nav.home-tabs` buttons and on Ctrl K option rows do NOT run their command (the page stays Home; Enter in Command Search runs the first row, "Burn to discâ€¦"). Use real CDP input (`Input.dispatchMouseEvent` as in `planning/app/checks/lib/fresh.mjs` ~l.149) or ArrowDown+Enter to the "Image" row, then navigate to Library the same way. Done when the check prints ALL PASS: Image empty state; Library right-click (`.card` with `contextmenu`) > "Edit in Image Studio" opens `[data-testid="image-preview"]`; shots in 2 themes (mirage, light) saved under `planning/app/shots/image-studio-*.png`. Remove the DIAG lines.
2. Player entry: in the same check (or a second one) open a picture in the Player (`openPlayer`), Actions menu shows "Edit in Image Studio" (`[data-action="editInImageStudio"]`) with the flag on, and not with the flag off.
3. Copy shots with `npm run help:shot -- <planning/app/shots/x.png> docs/help/image/images/x.png`, reference them from `docs/help/image/image-studio.md`, regenerate offline help, run the MAP check.
4. Full `npm test` + `npm run build` once before the last commit; fidelity/UI self-check does not apply (dev-flag shell, no board).

# Manager decisions
- Capture has no still result (records video/audio only): no Capture entry point; do not add one.
- Export drops all metadata; slim shell only; no layers.
