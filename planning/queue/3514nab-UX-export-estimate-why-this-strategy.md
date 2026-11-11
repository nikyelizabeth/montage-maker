# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UX-export-estimate-why-this-strategy
Release: 1.6.11
Lane: A
Size: small
Depends: PERF-export-picture-stream-cache-remux (3514na, done: ExportEstimate batches carry `strategy` + `reason`)
Owns: src/renderer/src/components/ExportEstimate.tsx (strategy line + "?" popover only), its stylesheet rules for that line (tokens only), docs/help/video/export-estimate-and-assistant.md (+ images), test/exportEstimateStrategy*.test.tsx (new), planning/app/checks/ (one shot script), planning/reports
Must-not-touch: src/main/, src/shared/estimate.ts (strategy logic is done), export defaults, project format, encoder args, preview/export parity tests, any other Export window section, baselines other than the rows this change touches

# Goal
3514na added a per-output plan to the export estimate: `batches[i].strategy` ('copy' | 'remux' | 'full') and one plain
`reason` sentence (e.g. "The picture is unchanged: it is reused and only the sound is added, nothing is re-encoded.").
The Export window does not show it yet. Show it where the estimate already is, so the user sees why an export is quick
(or not), without adding explanation paragraphs (owner rule 2026-11-08: explanations go behind a small "?" popover).

## Platform fit
- Reuses: the existing ExportEstimate breakdown rows and the shared InfoTip/"?" popover component; design tokens only.
- Registers: none (display only; no new command).
- Specialised: none (the estimate component is shared by every studio that has Export).
- Tests: unit (render the three strategies from a fixture estimate: label + reason in the popover; nothing shown when `strategy` is absent in an older reply); one in-app shot of the Export window after a sound-only change (strategy "Reused picture") in Mirage, Light and High contrast at 1366x768 and 1440x900; `npm run qa:ui` rows touched only.
- New shared pattern?: no.
- Workflow: Video / Music Video export: change only the music, open Export, see "Reused picture, nothing re-encoded" and the short time.
- Priority tier: Secondary (one short line in the estimate breakdown; the sentence lives in the "?" popover).
- Map: UI-FEATURE-INVENTORY row for the estimate's strategy line (npm run ui:inventory).
- Deviations from the board: none expected (ExportV2.png has no strategy line; Flexible-tier addition inside the estimate block).

# Checkpoints
1. Strategy line: per output, a short label from the strategy ('copy' "Joined from rendered scenes", 'remux' "Reused picture", 'full' "Rendered") with the `reason` sentence in the "?" popover; several outputs list each. Absent `strategy` (older reply) shows nothing. Done when: test/exportEstimateStrategy.test.tsx covers the three strategies and the absent case.
2. Help: docs/help/video/export-estimate-and-assistant.md gains a short "Why is this export quick?" section (picture reused after a sound-only change; MKV/WebM and equal parts always render; overlay projects are estimated as a full render but may still finish quicker) with a real harness screenshot (`npm run help:shot`). Done when: the page and image exist and the screenshot shows the line.
3. Screens: shots in every theme required by the all-themes gate at 1366x768 and 1440x900; Read ExportV2.png and the shots, list differences in the report table; full `npm test` (CSS change) + `npm run build` before the last commit. Then the review task 3514nab1-UIREVIEW-UX-export-estimate-why-this-strategy.md runs.

# Manager decisions (made in 3514na)
- Wording comes from `exportStrategy` in src/shared/estimate.ts; the UI never invents its own reason.
- Overlay projects: the estimate stays conservative ('full') because overlay images are only drawn during the export; the help page says so. Do not change that here.
- Hide-over-expose: if a theme cannot show the line legibly, fix the tokens, never hide the line for that theme only.
