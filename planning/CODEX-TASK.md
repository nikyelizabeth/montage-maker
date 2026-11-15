## STATE (updated 2026-11-15 by claude-opus)
Last commit: (this commit) FIX-R12b-strip-sidechain-review: Key source readable when not playing
Done: 1, 2, 3
Next action: none — task done (no second UIREVIEW, review-loop cap)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: FIX-R12b-strip-sidechain-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-strip-sidechain-finish
Owns: src/renderer/src/components/music/fx/InsertEditor.tsx, src/renderer/src/components/music/insertStrip.css, test/stripKeySource.test.tsx, planning/app/checks/strip-sidechain-key.mjs, planning/app/checks/uireview-strip-sidechain-key.mjs, planning/app/shots/strip-sidechain-*.png, planning/reports/FIX-R12b-strip-sidechain-review.md
Must-not-touch: native/**; src/shared/** (keyRouting logic is correct); stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c
Patent: none known
Output: (this commit)
Tests: node --import ./test/ts-hooks.mjs --test test/stripKeySource.test.tsx; npm run typecheck; FULL npm test before the commit (CSS change, manager rule 2026-11-10); harness shots (desktop mode)

# Goal
Fix the findings of planning/reports/UIREVIEW-R12b-strip-sidechain-finish.md in the Key source picker of the compressor/gate insert editor.

# Findings to fix
1. MEDIUM â€” a stored key that does not play shows "Missing t" in the closed select (label "Missing track (not playing)" clipped by the 93 px cell at 1366x768 and 1440x900, all 7 themes); no warning styling, reason only in the tooltip. Evidence: planning/app/shots/strip-sidechain-review-gate-missing-*-{1366x768,1440x900}.png.
2. LOW (same cell) â€” the select ends 4 px before the "Key high-pass" label; its focus ring nearly touches the label (strip-sidechain-review-focus-*.png).

# Manager decisions (already made by the reviewer)
- Keep the shared ui `Select` and the stored key (never drop it); keep the tooltip + aria-description reason.
- Make the not-playing state readable in the closed control: e.g. give the Key source cell more width (span 2 like `.fx-param[data-wide]`) and/or a short closed label such as "<name> â€” not playing", plus a warning style from existing tokens (e.g. the field's error/warning state of the shared component) on the select while `data-problem` is set. Pick the variant that fits both sizes without clipping; no new raw colours.
- No second UIREVIEW (review-loop cap: this is not a blocking/major defect). Self-review with shots instead.

# Checkpoints
1. Picker cell readable. Done when: `node --import ./test/ts-hooks.mjs --test test/stripKeySource.test.tsx` has a case asserting the not-playing control carries the warning state (data-problem + the shared component's warning/invalid attribute) and the full not-playing text, passes; `npm run typecheck` clean.
2. Shots. Done when: `planning/hw.ps1 check planning/app/checks/uireview-strip-sidechain-key.mjs 1366x768` and `1440x900` both `passAll: true`, the check additionally asserts the closed select shows its whole label (`scrollWidth <= clientWidth` or measured text fits) and the gap to "Key high-pass" is >= 8 px; Read gate-missing in mirage, light, hc at both sizes and confirm "not playing" is fully visible.
3. Full `npm test` passes; report planning/reports/FIX-R12b-strip-sidechain-review.md with a before/after table; one commit ending `(Claude)`.
