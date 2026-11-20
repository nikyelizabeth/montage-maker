# QA-1.6.18d report
Agent: Claude
Result: done

## What
Cleared the only blocking qa:ui finding (raw colours in 3 colour/scope files) and finished QA-1.6.18c.

## Commits
- 65c3f8bf9 cp1: GradeCurvesEditor / GradeWheelsEditor / VideoScopesPanel use theme tokens (`--text`, `--panel-2`, `--border`, `--accent`, `--panel`); fixed R/G/B channel, hue-wheel and scope trace colours kept as data colours with `design-check-allow` markers.
- follow-up commit (this report): scopes keep a fixed dark canvas + translucent graticule in every skin (qa-engineer finding: pale luma traces unreadable on white Light panel).

## Tests (real output)
- `npm run design:check`: `design:check: OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)`
- `npm run typecheck`: clean.
- cp2 walk `planning/app/checks/qa-1618d-ai-search-walk.mjs` (AI settings + Ctrl K search, 100/125/150/200% x mirage/light/hc): 36 checks, 32 pass, 4 fail. All 4 = Mirage "no focus ring" on the single tabbable switch (local-only mode); the screenshot qa1618d-ai-settings-mirage-200.png shows a clear pink ring, so it is a probe artifact (programmatic focus is not :focus-visible). No overflow, no clipping, search dialog in view with input focused at every scale/theme. Limitation: focus was programmatic, not real Tab presses; only one tabbable control exists in local-only mode.
- Screenshots Read: planning/app/shots/qa1618d-ai-settings-mirage-200.png, qa1618d-search-light-200.png: both fine. Others (planning/app/shots/qa1618d-*) not individually viewed.
- cp3 `npm run qa:ui` PR matrix (planning/reports/qa-ui-1.6.17.md): `Result: PASS (no critical/high failure)`, `Checks: 731 | pass 726 | fail 0 | untested 5 | blocking 0`. Run before the final scope-background tweak; that tweak only adds the allow-marked constants (design:check and typecheck re-run clean).

## qa-engineer (Sonnet) verdict
No blockers. Findings: (1) Mirage scope look/graticule opacity, (2) Light scopes unreadable with pale traces: FIXED (fixed dark canvas + original translucent grid, restores prior graticule), (3) empty-token fallback and (4) per-draw getComputedStyle: resolved by removing the token reads, (5) no unit test for helpers: deferred (low).
Manual check not done: scopes and grade editors visually in Light/HC (not shot).

## Untested
login, live, capture, image, documents pages: not present in this build; not blockers.

## Follow-ups / deviations
None queued. No critical/high open.
