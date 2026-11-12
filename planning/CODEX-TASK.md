## STATE (updated 2026-11-11T21:10 by claude-opus)
Last commit: (this commit) FIX-UX-jpeg2000-master-export-review cp3 (cp1+cp2 = 4e490dba)
Done: cp1, cp2, cp3 (keyboard walk, Audio PCM line, Done dialog names folder/.mxf + folder actions for a sequence)
Next action: cp4 self-check table + help page images/text (Quality/Save as labels, reason sentence, result line), full npm test + build, report; cp5 queue 3514mb1b review.
Failing: none
Files in progress (uncommitted): none (native/audio-service/src/Main.cpp dirty on entry, not this task's, not committed)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-UX-jpeg2000-master-export-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-FEATURE-jpeg2000-master-export
Owns: src/shared/exportFormats.ts (J2K entry only), src/shared/jpeg2000.ts, src/main/render.ts (final J2K step only), src/main/encoderArgs.ts (J2K args only), src/main/jpeg2000Export.ts, src/main/estimate.ts (pass request.j2k into the J2K size estimate only), src/renderer/src/components/ExportSetup.tsx (Advanced view J2K options only), docs/help/video/jpeg2000-masters.md, docs/help/README.md (one link), planning/app/checks (j2k check scripts), test/jpeg2000*.test.ts, planning/reports
Must-not-touch: existing export defaults (mp4-h264 stays default), argument lists of every existing format, project format (G4), public-safe allow-list (jpeg2000 stays private), Normal export view, shared `.field`/SegmentedControl styles for other formats (change only via J2K-scoped classes or the design-system component if a variant is truly missing), planning/reports/fidelity/SIGNOFF.md, any baseline
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/jpeg2000Export.test.ts (+ estimate test if one covers J2K); harness planning/app/checks/j2k-master-export.mjs 1366x768 and 1440x900

# Goal
Fix every difference from planning/reports/UIREVIEW-FEATURE-jpeg2000-master-export.md (Video studio â€º Export video â€º Advanced â€º "JPEG 2000 master"). Reference: existing Advanced view (planning/app/shots/ux-export-video-advanced-mirage-1366x768.png), boards planning/designs/concept/ExportV1.png / ExportV2.png, docs/spec/ux-guidelines.md.

## Differences to fix (from the review)
1. (medium) Field labels "Bit depth" / "Picture files" wrap to two lines and the three selects (Bit depth, Colour, Picture files) start at different x. Make them one J2K options grid: labels on one line, controls left-aligned in one column (like the single "Quality" row), at 1366 and 1440.
2. (medium) Under "Cinema colour Xâ€²Yâ€²Zâ€²" the locked Bit depth and Picture files selects look enabled. Use the design-system disabled state (dimmed, not-allowed cursor, `disabled` attribute / aria-disabled) so they are visibly locked in every theme.
3. (medium) The two segmented controls are unlabelled. Give each a label in the same label style as the selects: "Quality" (Lossless / Visually lossless) and "Save as" (Image sequence / MXF file) â€” wording may be adjusted, never "DCP"/"DCI-compliant". Keep them the shared SegmentedControl.
4. (medium) Estimate chip ignores the J2K options (always â‰ˆ 88.2 MB for the test project). Pass `request.j2k` into the J2K size estimate in src/main/estimate.ts so quality (lossless vs visually lossless â‰ˆ 0.6Ã—, from the measured cp3 numbers) and bit depth change the estimate. Add a small unit test.
5. (medium, evidence) Shoot the export result message for an image-sequence export (names the `<name>_j2k` folder) and an MXF export (names the `.mxf`), and the Audio section with the fixed PCM 24-bit line. If the result message does not name the folder/file, fix it (J2K-scoped).
6. (low) Reason line: one sentence, e.g. "Cinema colour (Xâ€²Yâ€²Zâ€²) always uses 12-bit .j2c files (a .jp2 header would label it RGB)." Keep `j2kProblem` as the single source of the text (update its test).
7. (low) Optional: put the segmented pair and the selects in one tidy two-column grid; only if it stays inside the existing Advanced layout.
8. (low) Keyboard walk: Tab from the format radio through both segmented controls, the selects, "Show technical summary", Export; focus ring visible (1 harness check, mirage + hc).

## Checkpoints
1. Fix #1, #2, #3, #6 in ExportSetup.tsx (J2K-scoped) + j2kProblem text. Done when typecheck + test/jpeg2000Export.test.ts pass and the harness j2k-master-export.mjs passes at 1366x768 and 1440x900 (all 7 themes). Commit.
2. Fix #4 (estimate). Done when a unit test shows visually lossless < lossless and 8-bit < 12-bit for the same project, and the harness shot shows the chip change. Commit.
3. Evidence #5 and #8: shots of the result message (sequence + MXF), Audio PCM line, keyboard focus walk. Done when the shots exist under planning/app/shots/j2k-*. Commit.
4. Self-check: Read the reference shot ux-export-video-advanced-mirage-1366x768.png AND the new j2k shots (normal + xyz, mirage/light/hc, 1366 + 1440), write the difference table (element | reference | app | fixed/MISSING-with-reason) in planning/reports/FIX-UX-jpeg2000-master-export-review.md, update the help page images if the options look changed. Full npm test + build before this last commit (CSS rule). Commit, Status: done.
5. Queue the review `planning/queue/3514mb1b-UIREVIEW-FIX-UX-jpeg2000-master-export-review.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md). Review-loop cap: this is the only fix round; any remaining differences after 3514mb1b go to queue-hold (visual polish), not another fix task.

## Manager decisions (already made by the reviewer)
- Labels "Quality" and "Save as" for the two segmented controls (wording may be refined, never DCP).
- Estimate fix is in scope here (src/main/estimate.ts, J2K pass-through only); it was the parent's own follow-up.
- No board exists for this option: the reference is the existing Advanced view; do not redesign the dialog.

## Platform fit
- Reuses: shared SegmentedControl, `.field` select pattern, design-system disabled state, inline reason line.
- Registers: nothing new.
- Specialised: J2K option grid inside the Advanced view only.
- Tests: jpeg2000Export unit, estimate unit, harness j2k-master-export.
- New shared pattern?: no.
