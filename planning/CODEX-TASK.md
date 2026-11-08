## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX export estimate chip + AI button)
Done: checkpoints 1, 2 (chip in bar, AI button, tests, qa:ui 1366x768@100 baselines)
Next action: take mirage/light/hc 1440x900 shots of Video advanced, Combined, Music, Home and add the AI button to the help page.
Failing: none known (LoginTiles lint fixed after last qa:ui run, not re-run)
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-export-estimate-visible-and-ai-button
Release: 1.6.9
Lane: A
Size: small
Depends: none
Owns: src/renderer/src/components/Header.tsx (studio bars), ToolbarEstimate, BrandMark/brand tokens use, the studio-bar CSS block, tests
Must-not-touch: export estimate calculation (main estimateExport), Assistant logic/permissions (assistantShown rule stays), src/main

# Goal
Owner 2026-11-08 14:53 PT:
1. "I want the export estimate to still show up on the UI, same styling as everything else." In the advanced studio bar (Header.tsx ~386-420) the estimate (`ToolbarEstimate`) was moved into the "Â·Â·Â·" More menu as "Export estimateâ€¦". Put the live estimate back IN the bar on every studio bar that has Export (Video advanced, Combined, Music if it exports; quick mode already shows it â€” check): a compact chip right before the Export button, e.g. "â‰ˆ 1 min 20 s Â· 184 MB" (whatever ToolbarEstimate already computes, short form), styled like the other bar controls (same height/radius/border/tokens as the Quick|Advanced segmented and Search box; numbers in the mono font like the transport), status colour only for the warning states it already has (e.g. low disk = amber/red). Click opens the estimate details (p.onEstimate) as today. Keep "Export estimateâ€¦" in the menu as well. On narrow windows (<1100 px) it may collapse to the icon + time only; never disappear entirely.
2. "Create a button/logo for Assistant instead of the 3 dots that says 'AI', same colour as the MIRAGE part of the brand name â€” same colour gradient." Replace the "Â·Â·Â·" More button at the right end of the studio bars (Header.tsx ~520-530 and the barMore menu button) with an "AI" button when the assistant is available (assistantShown): text "AI" in bold, filled/outlined with the same gradient as the MIRAGE wordmark (the brand tokens --brand-a â†’ --brand-b used by .brand-wordmark-mirage; no new hex), rounded like the other bar buttons, aria-label "Assistant", aria-pressed when the panel is open, tooltip "Assistant (AI)". Clicking toggles the Assistant panel (p.onAssistant). The remaining More items (Quick/Advanced on narrow windows, Export estimateâ€¦, Library fallback) move to a small "More" menu kept right next to it ONLY if items remain; when the assistant is not available, no AI button is shown (honest UI). Use the same AI button in the Home top bar where "Assistant" is a text button today, so it is one consistent control.

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole. Tokens only (design-check), no raw hex. qa:ui controls allowlist must not grow (use the shared Button/Menu).

## Checkpoints
1. Estimate chip in the bar + tests (renders with a fixture estimate; click calls onEstimate; narrow layout).
2. AI button + tests (shown only when assistantShown; toggles; aria-pressed; gradient class uses brand tokens).
3. Shots mirage/light/hc at 1440x900 of Video advanced, Combined, Music, Home; `npm run qa:ui -- --matrix=pr --only=1366x768@100` (refresh only rows changed by this, stated cause, then `node planning/app/restore-baselines.mjs`); `npm test`, `npm run build`; commit; report planning/reports/UX-export-estimate-visible-and-ai-button.md with the shots listed.
