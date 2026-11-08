# UX-app-wide-design-standard-c
Agent: Claude
Result: partial (code done, harness screenshots deferred to queue file 3435h1cb)

## What
Media surfaces moved onto shared tokens/components; visuals only, behaviour unchanged.
- cp1 Library card status badges on the shared Badge.
- cp2 Player timecode uses Mirage counter tokens; transport on the shared Toolbar; queue rows on the shared ListRow.
- cp3 Browser nav and tools bars on the shared Toolbar (ToolbarItem gained optional testId); Private badge on the shared Badge ("Private Browsing"). The tab strip stays custom because it needs drag/tear-off.
- cp4 Jobs: progress uses the shared ProgressBar; ErrorNotice already used in Convert/Jobs; this session Continue on CPU / Pause / Cancel in `JobsPanel.tsx` now use the shared Button (primary / secondary / danger). Other plain buttons in that row (Resume, Retry, Open folder, Show problems) are unchanged.

## Checks (real output)
- `npm run typecheck`: passes, no errors.
- `npm test`: tests 2669, pass 2668, fail 0 (one skipped).
- `npm run build`: built main, preload and renderer, no errors.
- Browser tests: 27 pass (earlier session).

## Not done
- Harness screenshots (Mirage + Light) for cp1-cp4: no screenshot check exists in planning/app/checks for these surfaces (the ui-gallery check was deleted from the working tree). Follow-up: planning/queue/3435h1cb-UX-app-wide-design-standard-c-screenshots.md.
- cp5 reachability test 3435f3 was not run separately; it is part of the full `npm test` above.

## Commits
See `git log` for "UX-app-wide-design-standard-c" commits (Claude).
