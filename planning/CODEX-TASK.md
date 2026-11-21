## STATE (updated 2026-11-20 by claude-opus)
Last commit: 57a22382b (before this task's commit)
Done: D1, D2, D5, D6-measured, help; D3+D6 fix -> queue/3715c1b1aa; review -> queue/3715c1b1b
Next action: none (task done; 3715c1b1aa then 3715c1b1b run next)
Failing: none (full npm test exit 0 on rerun; first run exit 1, failing test not visible)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: 3715c1b1a-FIX-3715c1b-review
Release: 1.6.12 follow-up (not a release blocker)
Lane: A
Size: small
Depends: UIREVIEW-3715c1b
Owns: src/renderer/src/components/music/InsertStrip.tsx (InsertEditor props only), src/renderer/src/components/music/useOpenDevice.ts, test/hardwareInsertEditor.test.tsx, docs/help/music/hardware-insert.md, docs/help/music/images/hardware-insert*.png, planning/app/checks/hw-insert-shared-warning.mjs, planning/app/shots/hw-insert-*, planning/reports/3715c1b1a-*.md; added by the reviewer for D1-D3: src/renderer/src/components/music/fx/InsertEditor.tsx (shared-mode icon in the ping row only, lines ~456-462), src/renderer/src/components/icons.tsx (add ONE `warning` glyph), test/fixtures/ui-feature-inventory.json and docs/MAP.md if regenerated
Must-not-touch: native/audio-service/**, src/main/audioDevices.ts, the ping logic (3715c1a, src/shared/audioRoundTrip.ts), device/driver settings, any qa:ui baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the UI review findings for the hardware insert ping row (planning/reports/UIREVIEW-3715c1b.md). Function stays as it is; this is only about meaning, hit target and evidence.

## Platform fit
- Reuses: shared `Icon` set, `Tooltip` (ui/Popup), `--hit-target-min`, `ui-tone-warn` tokens.
- Registers: nothing new (no command or panel).
- Specialised: none.
- New shared pattern?: no. One new glyph in the existing icon set (library addition, not a new pattern).
- Tests: test/hardwareInsertEditor.test.tsx + typecheck; full `npm test` before the commit (icons/CSS touch, manager rule 2026-11-10 00:50).

## Checkpoints
1. D1 (medium) warning glyph: add a `warning` icon (triangle with "!", same stroke/size grid as the set) to `components/icons.tsx` and use it for `fx-hw-shared-warning` instead of `help`. Done when: the jsdom test asserts the shared-mode icon renders the `warning` glyph (not `help`), and the shots show a triangle that does not look like the "Custom settings ?" help button in Mirage, Light and HC.
2. D2 (medium) hit target: the focusable icon wrapper is at least `--hit-target-min` (24 px) in both width and height, with no growth of the Ping row height (centre the glyph; use the token, no raw px). Done when: the harness check measures the icon's getBoundingClientRect â‰¥ 24x24 and the Ping row height is unchanged versus a backend with no icon (asio) in the same run; check PASS lines quoted in the report.
3. D3 (low) tooltip placement: the tooltip must not cover the "Measured at â€¦ kHz" warning line (e.g. prefer placement above/right if the shared Tooltip supports it; do not change the Tooltip component's default for other callers). Done when: the harness check asserts the tooltip rect does not intersect the rate-warning element in all three themes.
4. D5 (low, evidence) 150 %: add an optional scale argument to planning/app/checks/hw-insert-shared-warning.mjs (zoom factor via the existing harness pattern used by other checks) and shoot Mirage/Light/HC at 1366x768 150 %. Done when: shots exist, are Read, and the rate warning wraps inside the editor with nothing clipped.
5. D6 (low) Light contrast: measure the warn text colour against the insert panel background in Light (computed styles in the harness). Done when: the ratio is in the report; if below 4.5:1, use the existing `--state-error-text`-style warn text token if one exists, otherwise record it as a follow-up (no new token in this task).
6. Help: update docs/help/music/hardware-insert.md wording if it describes the icon as "?" and refresh docs/help/music/images/hardware-insert-shared-warning.png via `npm run help:shot`. Then typecheck, full `npm test`, `npm run build`, `npm run docs:map` if needed, commit.

D4 (raw status sentence vs `Notice`) is NOT in scope: kept consistent with the existing "Not compensated" line (reviewer decision).

A new UI review `3715c1b1b-UIREVIEW-3715c1b1a.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md) must follow this task; the builder queues it with this commit. Review-loop cap: this is the one fix round; further differences go to queue-hold.

## Manager decisions (already made)
- Reviewer: adding one `warning` glyph to the shared icon set is a small compliant library addition, no gate.
- Earlier (3715c1a/b): Tooltip + focusable icon with aria-label = tooltip text; device backend prop wins over the last ping's backend; shared mode stays the default backend; hardware inserts never hidden in shared mode.
