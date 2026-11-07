# UX-ui-qa-gate report
Agent: Claude
Result: partial (gate built and wired; its first run found real blockers; drivers and fixes queued as 3435h5b-UX-ui-qa-gate-b)

## What
`npm run qa:ui` (scripts/qa-ui/run.mjs) is the permanent UI gate. Stages:
- lint: design-token ratchet (existing `design:check`, high), new one-off-control ratchet (raw button/select/input/textarea outside `ui/`, scripts/qa-ui/control-allowlist.json, `--update-controls`).
- functional: inventory reachability + shortcut map vs frozen fixture (test/uiReachability.test.ts, critical).
- harness (planning/app/checks/qa-ui-harness.mjs, isolated app per size x scale via MM_TEST_WINDOW_SIZE/MM_TEST_DPR): per theme and surface, screenshot vs baseline (scripts/qa-ui/png.mjs decoder + diff, tolerance 8/255, 0.2% medium, 2% high; baselines test/ui/baselines, 87 PNGs), axe-core (serious = high, critical = critical), fixed elements inside viewport, no clipped toolbar, controls named + focus ring.
- Report planning/reports/qa-ui-<version>.md with severities; exit 1 on critical/high fail or untested. `--static` leaves the harness "untested" (high), so it can never pass a release alone. Matrices: pr (Mirage/Light/High-contrast x 1366x768, 1920x1080 x DPR 1, 1.5), nightly (8 themes x 3 sizes x 2 scales), smoke.
- Wired into the queued QA-1.6.8 to QA-1.6.11 tasks; PLAN-generated QA tasks inherit it from CURRENT-RULES.

## Evidence
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts`: 5 tests, 5 pass. `npm run typecheck`: clean.
- `npm test`: tests 2688, pass 2687, fail 0 (test/ui/*.test.ts added to the glob).
- `npm run build` ok. Static run: 3 pass (design tokens, controls, reachability).
- Harness pr matrix with `--update-baselines` (hw.ps1): "harness: 435 results, 34 fail, 45 untested" (the fails are the real findings below and missing-baseline-at-first-pass items from the smoke run; not a release pass).
- Click-count evidence (manager 2026-11-07): last measured 32 -> 22 clicks, 31.3% fewer (commit 7854eb89), above 25%; making it an automatic qa:ui stage is checkpoint 6 of the follow-up.

## Real findings from the first run (all block release until fixed)
Critical axe: `aria-required-attr` .tl-grip-y; `image-alt` library thumbs; `aria-required-children` .browser-tabs. High axe: color-contrast on `.primary` buttons and "Show every item" button; `label-content-name-mismatch` on Studio switch and `.estimate-btn`; `nested-interactive` .browser-tab. Full list: planning/app/shots/qa-ui/results.json.

## Not done (follow-up 3435h5b-UX-ui-qa-gate-b)
Unreached surfaces (Home, Ctrl K dialog, Login, Live, Capture, Image, Documents, Player, Settings; Music/Combined only at 1920), pop-out/dock/restore and undo/redo drivers, taskbar workArea check, uiScale 150, flake double-run, automatic click-count stage, accessibility fixes. Baselines were taken once; a second identical run (flake check) has not been done.

## Deviations / decisions
- Scale = device scale factor 1.5; surfaces not reachable are "untested" medium, never pass.
- A static-only qa-ui-1.6.7.md was written earlier by a `--static` run; I could not delete it (rm refused); it is superseded by the first full run.
- Dirty on entry and not committed: planning/app/checks/ux-click-count.mjs, Testing/.
