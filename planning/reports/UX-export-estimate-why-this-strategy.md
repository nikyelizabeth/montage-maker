# UX-export-estimate-why-this-strategy (3514nab) — report

Agent: claude-opus
Result: done

## Journey status
Video / Music Video export after a sound-only change: the Export window's Estimate details now say **How it’s made: Reused picture** with the planner's reason behind the "i", and the time is short ("up to 2 s"). No journey stage regressed (full npm test green, in-app check 7/7 at both sizes).

## What / why
3514na gave each export output a `strategy` ('copy' | 'remux' | 'full') and one `reason` sentence, but the Export window did not show it. Now the estimate summary (`ExportEstimatePanel`, `<dl class="estimate-summary">`) has a row **How it’s made** right after Export time:
- label per output: copy "Joined from rendered scenes", remux "Reused picture", full "Rendered" (`STRATEGY_LABELS`);
- the reason sentence is the planner's own text (`exportStrategy` in src/shared/estimate.ts), shown only in the shared `InfoTip` popover (owner rule: explanations behind a small "i"/"?");
- several outputs: "a.mp4: Reused picture (i) · b.webm: Rendered (i)", each with its own popover;
- older reply without `strategy`: no row at all (`strategyItems` returns []).
No CSS was added: the row uses the existing dl/`muted` styles and tokens, so every theme inherits legible text (checked in shots).

Touched modules: renderer components (ExportEstimate.tsx only: `STRATEGY_LABELS`, `strategyItems`, `EstimateStrategy`, one summary row), docs/help, scripts/ui-audit/inventory.ts (one phrase of the hand-maintained paragraph), docs/MAP.md (regenerated).

## Commits
- 63cc0f4a cp1: strategy row + test/exportEstimateStrategy.test.tsx
- (this commit) cp2/cp3: help section + images, in-app check script + shots, inventory line, MAP, report

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/exportEstimateStrategy.test.tsx`: tests 4, pass 4, fail 0
- `npm run typecheck`: clean (`tsc --noEmit`, no output)
- `npm test` (full, before the last commit): tests 3761, pass 3758, fail 0, cancelled 0, skipped 3
- `npm run build`: ok (electron-vite, main/preload/renderer built)
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts"
- `npm run docs:map:check`: was stale -> `npm run docs:map` regenerated (1665 files)

## In-app check
`planning/app/checks/ux-export-estimate-strategy.mjs` via hw.ps1, isolated data. Photo project + mix A exported through the Export window (estimate "Rendered", reason "The picture is new or changed…"), then only the music changed to mix B, reopened: "Reused picture", reason "The picture is unchanged: it is reused and only the sound is added, nothing is re-encoded.", popover pinned and read.
- 1366x768: 7/7 PASS; 1440x900: 7/7 PASS (planning/app/shots/ux-export-strategy-1366x768.json, -1440x900.json)
- Shots: planning/app/shots/ux-export-strategy-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png, ux-export-strategy-full-mirage-<size>.png (first export, "Rendered"), ux-export-strategy-popover-mirage-<size>.png (reason popover)
- Read: mirage-1366, light-1366, hc-1440, popover-mirage-1440: row legible in each, "i" visible, popover inside the window, no clipping.
- `npm run qa:ui`: not run — no baseline row covers the Estimate details section (it is collapsed by default in every qa:ui page), so no baseline is touched.

## Board comparison (ExportV2.png vs app)
| element | board | app | status |
|---|---|---|---|
| strategy line | not on board (board has only "Estimated size · about N min" footer) | "How it’s made: Reused picture (i)" inside Estimate details | addition, Flexible tier, as planned in task ("Deviations: none expected") |
| footer estimate | "Estimated size 1.2 GB · about 3 min on this PC" | "≈ 94.3 KB · up to 2 s · 29.3 GB free · Estimate details" | unchanged by this task (3511c1a) |
| rest of the window | 3-column export page | Normal/Advanced export window | unchanged by this task; outside Owns |

## Help
docs/help/video/export-estimate-and-assistant.md: new "Why is this export quick?" section (three labels, several files, MKV/WebM and equal parts always render — verified `pictureFamily` = mp4/mov/m4v only and `keepsPicture` requires !split; overlay projects estimated as Rendered but may finish quicker) with images estimate-strategy-reused-{mirage,light,hc}.png and estimate-strategy-reason-popover.png copied from the harness shots via `npm run help:shot`.

## Deviations
- scripts/ui-audit/inventory.ts is outside Owns: one phrase added to its hand-maintained "Surfaces outside the registry" text (the generated UI-FEATURE-INVENTORY.md is rewritten from it, so editing only the .md would be lost). Text-only.
- Codex decision: row placed in the summary `dl` after Export time (not in the stages table) so it reads as the answer to "why this time"; one row for all outputs rather than a new column in the "Each file" table, so a single-output export (the common case) also shows it.

## Follow-ups
- 3514nab1-UIREVIEW-UX-export-estimate-why-this-strategy.md (already queued) runs next.
