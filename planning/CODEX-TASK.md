## STATE (updated 2026-11-21 by claude-opus)
Last commit: (this commit) 3715c1b1aa: Tooltip side="above" for the hardware-insert shared-mode icon, --state-warning-text token
Done: 1, 2, 3, 4
Next action: none; task done. UIREVIEW 3715c1b1b is queued next.
Failing: none (first full npm test run exited 1 with truncated output; re-run 6521 pass / 0 fail)
Files in progress (uncommitted): none of this task's files

# Task

Status: done
Model: opus
Agents: claude-opus
Id: 3715c1b1aa-FIX-hw-insert-tooltip-side-warn-contrast
Release: 1.6.12 follow-up (not a release blocker)
Lane: A
Size: small
Depends: 3715c1b1a-FIX-3715c1b-review
Owns: src/renderer/src/ui/Popup.tsx (Tooltip: one optional prop only), src/renderer/src/components/usePopoverPlace.ts (optional preferred side, default unchanged), src/shared/popover.ts (placePopover optional preferred side, default unchanged), src/renderer/src/components/music/fx/InsertEditor.tsx (shared-mode icon Tooltip in the ping row only), src/renderer/src/ui/tokens.css (one `--state-warning-text` token per theme block), src/renderer/src/ui/ui.css (`.ui-tone-warn` only), test/popover*.test.ts, test/hardwareInsertEditor.test.tsx, test/ui/*contrast*.test.ts (add the warn-text row), planning/app/checks/hw-insert-shared-warning.mjs, planning/app/shots/hw-insert-*, docs/help/music/images/hardware-insert*.png, planning/reports/3715c1b1aa-*.md, docs/MAP.md if regenerated
Must-not-touch: native/audio-service/**, src/main/audioDevices.ts, src/shared/audioRoundTrip.ts, the ping logic, device/driver settings, any qa:ui baseline, planning/reports/fidelity/SIGNOFF.md, the Tooltip/placePopover DEFAULT placement for every other caller

# Goal
Finish the two items of UIREVIEW-3715c1b that 3715c1b1a could not fix inside its Owns (both measured in 3715c1b1a, see planning/reports/3715c1b1a-FIX-3715c1b-review.md):
- D3: the shared-mode tooltip opens below the icon and covers the "Measured at 44.1 kHz; the device runs at 48 kHz" line (harness: `tooltip covers rate warning = true` in Light and HC at 1366x768 100 % and 150 %). The shared Tooltip has no placement option.
- D6: warn text in Light is 3.47:1 (rgb(154,91,0) on the insert panel color(srgb 0.80 0.81 0.83)); Mirage 4.59:1, HC 5.18:1. No warn-text token exists (`--state-warning: var(--warn)` only; error has `--state-error-text`).

## Platform fit
- Reuses: shared `Tooltip`, `usePopoverPlace`/`placePopover`, token set.
- Registers: nothing.
- Specialised: none.
- New shared pattern?: no. An optional `side` preference on the existing Tooltip (default 'below' unchanged) and one status text token mirroring `--state-error-text`.
- Tests: popover placement unit test, hardwareInsertEditor, contrast test, typecheck; full `npm test` before the commit (tokens/CSS, manager rule 2026-11-10 00:50); `npm run qa:ui -- --matrix=smoke` for the warn-text change.

## Checkpoints
1. D3 placement: `placePopover` takes an optional preferred side ('below' default, 'above'); 'above' places above the anchor when it fits and falls back below otherwise; still clamped to the window/work area. `usePopoverPlace` and `Tooltip` pass it through as an optional prop. Done when: a unit test covers above-fits, above-does-not-fit (falls back below) and the unchanged default.
2. Use `side="above"` for the shared-mode icon Tooltip in InsertEditor. Done when: the harness check turns the D3 INFO line into a check `tooltip does not cover the rate warning` that PASSes in Mirage, Light and HC at 1366x768 100 % and 150 % (the tooltip must open in Mirage too; the 3715c1b1a run read it as null in Mirage at measure time, re-focus before measuring).
3. D6 contrast: add `--state-warning-text` (dark/mirage: `var(--warn)`; Light block: a darker mix like `--state-error-text`, e.g. `color-mix(in srgb, var(--warn) 55%, black)`, tune to >= 4.5:1 on the insert panel and on `--panel`) and make `.ui-tone-warn` use it for text. Done when: the harness check gates warn contrast >= 4.5:1 in Mirage, Light and HC, the contrast unit test has a warn-text row on every surface, and Read the Light shot to confirm the amber still reads as a warning.
4. All themes (owner 2026-11-09 rule): `ui-tone-warn` is used elsewhere, so run `npm run qa:ui -- --matrix=smoke` and Read Light + Gray + Pink shots of one other screen with a warn line; no unexplained diff. Refresh docs/help/music/images/hardware-insert-shared-warning.png via `npm run help:shot`. Then typecheck, full `npm test`, `npm run build`, `npm run docs:map`, commit.

A new UI review `3715c1b1b-UIREVIEW-3715c1b1a.md` is already queued after this task and covers both 3715c1b1a and this task.

## Manager decisions (already made)
- From 3715c1b1a: the Tooltip default stays 'below' for every caller; only the hardware insert icon asks for 'above'.
- From 3715c1b1a: a warn TEXT token mirrors the existing `--state-error-text` pattern (small compliant token addition, no gate); the warn fill/icon colour `--state-warning` stays as is.
- Review-loop cap: this is still the one fix round of UIREVIEW-3715c1b (split only because of Owns); further differences go to queue-hold.
