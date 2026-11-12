# FIX-UIREVIEW-FEATURE-timeline-interchange (queue 3514gb1a)

Agent: claude-opus
Result: done
Journey status: Video Studio → other editor (export timeline / send to Resolve) still passes end to end in the harness at 1366x768 and 1440x900; no journey stage regressed.

## What / why
Fixes the UI review findings of `planning/reports/UIREVIEW-FEATURE-timeline-interchange.md` (FAIL, 1 medium + lows). Only fix round (review-loop cap).

Touched modules: renderer store `src/renderer/src/store/timelineInterchange.ts` (result text, `TimelineApp.format`, `timelineAppDetail`, `NO_TIMELINE_APPS_TEXT`), component `src/renderer/src/components/SendTimelineDialog.tsx` (secondary line, first-row focus), harness check `planning/app/checks/timeline-interchange.mjs` (new assertions), help `docs/help/video/timeline-for-other-editors.md` + 3 re-copied images. Main (`src/main/interchange/`) unchanged: `interchange:apps` already returned `format`. Shared `ListRow` / `src/renderer/src/ui/` unchanged (secondary text uses the existing `muted small` classes).

## Comparison (element | review | now | fixed?)

| # | Element | Review | Now | Fixed? |
|---|---|---|---|---|
| 1 (medium) | Export timeline result next step | "Open it in your editor; …" (vague, no menu) | "Import it in your editor (DaVinci Resolve: File › Import › Timeline…; Premiere Pro: File › Import…). The media files are linked where they are now." — new next step is 2 lines in the dialog at 1366x768 (whole message 3 lines incl. "Saved …") | fixed (harness asserts the text) |
| 2 (low) | Send row secondary text | Only "DaVinci Resolve"; hint only in hover title | "DaVinci Resolve  OTIO file · starts DaVinci Resolve" (muted, small); hover title kept. Readable in mirage, light and hc (shots read) | fixed (harness asserts `^(OTIO|FCP 7 XML|EDL) file · starts …`) |
| 3 (low) | Send dialog initial focus | Focus ring on Cancel | Focus ring on the first editor row once the list loads; Cancel via Tab, Esc closes (shared Dialog trap unchanged) | fixed (harness asserts `document.activeElement` = first row) |
| 4 (low) | Result title "Export timeline" | accepted as is | unchanged | accepted (manager decision) |
| 5 (low) | "None found" text | "Use Export › Timeline for other editors to save…" | "Use File › Export › Timeline for other editors… to save a file for any editor." | fixed (harness string assertion; this PC has Resolve so the state itself can't be shot) |
| 6 (low) | Help page arrows | "→" | "›" everywhere; page also mentions the import menus in the result and the row text/keyboard in Send to | fixed |
| 7 (low) | File › Home tooltip on menu open | out of Owns | unchanged | not in scope (manager decision) |

New observation (not fixed, outside Owns): because focus now starts on the editor row, the app's shared focus tooltip shows the row's hover title ("Then in DaVinci Resolve: File › Import › Timeline…") under the row and visually overlaps the Cancel button in the send shots (Cancel still reachable by Tab/Esc; tooltip goes when focus/mouse moves). Same mechanism as review item 7 (tooltip on focus-on-open), which is in Must-not-touch ("menu tooltip behaviour", `src/renderer/src/ui/`). Codex decision: keep the hover title as the task asks; recorded for the tooltip owner (suggest: tooltips on programmatic initial focus should not open, or only for `:focus-visible` after a key press).

## Shots (read and compared)
- `planning/app/shots/timeline-interchange-result-{mirage,light,hc}-{1366x768,1440x900}.png`
- `planning/app/shots/timeline-interchange-send-{mirage,light,hc}-{1366x768,1440x900}.png`
- `planning/app/shots/timeline-interchange-send-result-*.png`, `…-menu-*.png` (re-shot, unchanged areas)
- Help images re-copied: `docs/help/video/images/timeline-interchange-{result,send,send-result}.png` (from mirage 1366x768). Glob confirms all four images linked by the page exist.

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no errors).
- `node --import ./test/ts-hooks.mjs --test test/interchange.test.ts`: tests 12, pass 12, fail 0.
- Harness `planning/hw.ps1 check planning/app/checks/timeline-interchange.mjs 1366x768`: 21 PASS, 0 FAIL, `"pass":true`; `1440x900`: 21 PASS, 0 FAIL, `"pass":true`. Result message measured 3 lines.
- `npm run build`: built (main, preload, renderer) without errors.
- Full `npm test`: tests 3887, pass 3884, fail 0, cancelled 0.

## Commits
See CODEX-TASK.md Output line.

## Deviations / follow-ups
- Focus tooltip overlapping Cancel (above): for the shared tooltip owner; no queue file (fix task of a review loop; manager decides).
- No second UI review (cap); manager writes SIGNOFF.
