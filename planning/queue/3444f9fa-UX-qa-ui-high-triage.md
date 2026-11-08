Status: queued
Model: sonnet
Id: UX-qa-ui-high-triage
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-fidelity-video-gaps
Owns: src/renderer (BrandMark.tsx, styles.css token fixes, aria labels), scripts/qa-ui/, planning/reports/
Must-not-touch: native/, export pipeline, project data format

## Goal
Triage the 121 high findings from `npm run qa:ui` (planning/reports/qa-ui-1.6.7.md, run 2026-11-08) and fix the cheap, real ones.

## Checkpoints
1. Design-token lint: BrandMark.tsx 2 raw colours, styles.css 1 raw colour and 22 raw font sizes -> tokens. Done when `npm run qa:ui` lint line passes (or only the allowlist remains).
2. Axe label-content-name-mismatch on `.home-search` and `.studio-bar-title`: accessible name must contain the visible text. Done when axe lines for these are gone.
3. Check why video/music/combined/convert/split/jobs/browser are "not reachable" at 1366x768 in the qa:ui harness and why the run sits ~7 min after 169 screenshots; fix the harness if it is the harness. Done when those surfaces are tested or the reason is documented.
4. Visual diffs over 2% (Home, Library, Settings, Profile, Player, Gallery): list which are stale baselines vs real board mismatches; do not weaken the 2% limit. Done when the report lists each with a verdict.

## Manager decisions
- Never loosen thresholds to pass. Baseline refresh only for screens whose fidelity sign-off exists.
