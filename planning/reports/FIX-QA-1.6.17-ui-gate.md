# FIX-QA-1.6.17-ui-gate

Agent: cursor
Release: 1.6.17
Result: (in progress)

## What / why

Clear QA-1.6.17 `qa:ui` blocking from `planning/reports/qa-ui-1.6.16.md` (design-tokens ×2, axe waveform zoom ×6, video visual ×12).

## Journey status

Not a journey task. No journey stages changed.

## Checkpoint 1 — design-tokens + axe

| Issue | Fix |
|---|---|
| CreditsEditor.tsx 1 raw colour (`#000000` default background) | Same-line `// design-check-allow: default of saved project data` (matches LayoutPanel / SoundAndTransitions) |
| TimelineView.tsx 1 raw colour (`rgba(...)` past-end wash) | Moved `design-check-allow` onto the colour line (comment was on the previous line, so the checker still counted it) |
| axe `label-content-name-mismatch` on `button[aria-label="Waveform zoom out"]` (and in/reset siblings) | Accessible name now includes visible text: `W− Waveform zoom out`, `W1 Waveform zoom reset`, `W+ Waveform zoom in` |

Evidence:
- `npm run design:check` → `design:check: OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)`
- `npm run typecheck` → exit 0

Commit: `859a73512` (cp1)

## Checkpoint 2 — video visual diffs (cause table)

Read board/app: compared `test/ui/baselines/video-mirage-1366x768@100.png` (pre-refresh HEAD) vs `planning/app/shots/qa-ui/video-mirage-1366x768@100.png` (QA fail shot). Light/hc shots show the same Add-media change.

| Row | Diff (QA) | Cause | Action |
|---|---|---|---|
| video-mirage-1366x768@100 | 10.03% | Deliberate Add-media **Generators** toolbar (Colour bars / Solid / Gradient / Countdown / Credits) from FIX-REVIEW-1.6.17-ml; baseline predated that row | refresh baseline from QA shot |
| video-light-1366x768@100 | 9.38% | same | refresh |
| video-hc-1366x768@100 | 10.09% | same | refresh |
| video-mirage-1366x768@150 | 9.79% | same | refresh |
| video-light-1366x768@150 | 9.13% | same | refresh |
| video-hc-1366x768@150 | 9.87% | same | refresh |
| video-mirage-1920x1080@100 | 5.28% | same (smaller % at larger canvas) | refresh |
| video-light-1920x1080@100 | 4.97% | same | refresh |
| video-hc-1920x1080@100 | 5.33% | same | refresh |
| video-mirage-1920x1080@150 | 5.11% | same | refresh |
| video-light-1920x1080@150 | 4.79% | same | refresh |
| video-hc-1920x1080@150 | 5.15% | same | refresh |
| gallery-mirage-1366x768@100 | 0.20% medium | Borderline / not blocking; no deliberate gallery change attributed | leave HEAD baseline |
| gallery-hc-1366x768@100 | 0.21% medium | same | leave HEAD baseline |

Codex decision: refresh only the 12 high video rows from the QA shots that already show the signed generators UI. CP1 aria-label edits do not change pixels. Do not refresh gallery (medium, unexplained at 0.2% noise).

Baselines updated by copying `planning/app/shots/qa-ui/<row>.png` → `test/ui/baselines/<row>.png` for the 12 rows above.

## Commits

- (pending cp2 baselines + report)

## Tests

- (pending `npm run qa:ui` pr; full `npm test` before last commit)

## Follow-ups

None planned if qa:ui pr blocking is 0.
