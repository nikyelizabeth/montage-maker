# UX-video-inspector-tabs
Agent: claude
Result: done

Journey status: no journey changed; Advanced clip Inspector regrouped, no section hidden.

## What
- `src/shared/inspector.ts`: `clipTabGroups` / `pickTab`. A selected clip shows Video (Effects, Transform, Layout), Audio, Colour (appears once a Colour section is registered; none exists, not faked), Speed (Media & Timing), More (General, Background, Text, Export, any registered category). Other kinds unchanged.
- `InspectorShell.tsx` uses the groups for kind `clip` (tabs, sections, overview in More, "show section" bus, search).
- `styles.css`: select/number rows in Inspector sections are label-left / value-right via shared tokens.
- Test: `test/inspector.test.ts` (every clip section under exactly one tab).

## Evidence
- typecheck clean; inspector + uiReachability + qaUi 21/21; `npm test` 2858 tests, 2857 pass, 0 fail (1 skipped); build ok.
- Harness: `planning/app/checks/ux-video-inspector-tabs-shot.mjs` -> tabs ["Video","Audio","Speed","More"]; screenshot `planning/reports/fidelity/video-advanced.png` (8 clips selected).
- FIDELITY-GATE.md updated.

## Deviations / follow-ups
- No Smart assists list (manager decision). Colour tab waits for a Colour section.
