# Task

Status: queued
Model: opus
Agents: claude-opus
Id: POLISH-jpeg2000-master-export
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-FIX-UX-jpeg2000-master-export-review
Owns: src/renderer/src/components/RenderDialog.tsx, src/renderer/src/styles.css (export dialog / j2k selectors only), src/shared/notifications.ts, src/shared/jpeg2000.ts, test/notifications.test.ts, test/jpeg2000Export.test.ts, planning/app/checks/j2k-master-export.mjs, planning/app/checks/j2k-result.mjs, docs/help (J2K export page only), planning/reports/POLISH-jpeg2000-master-export.md
Must-not-touch: native/, src/main/, encryption/protected-media paths, export defaults, FFmpeg build, any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Visual polish v5 (review-loop cap: held, not a fix round). These are the remaining differences from `planning/reports/UIREVIEW-FIX-UX-jpeg2000-master-export-review.md` (N1–N6) for Export video › Advanced › JPEG 2000 master. Reference: `planning/app/shots/ux-export-video-advanced-mirage-1366x768.png`.

## Checkpoints
1. N2 (medium) Notification card for a J2K image sequence: when `j2kResultLine(output)?.kind === 'sequence'`, the "Export finished" card shows **Open folder** and no **Play**, the same as the Done dialog. MXF and other formats are unchanged. Protected paths are unchanged (never call `j2kResultLine` on a protected path). Done when a new test in test/notifications.test.ts shows: a sequence job has no 'play' action, an MXF job keeps 'play', and an mp4 job keeps 'play'. Typecheck must pass.
2. N1 (medium) At 1366x768, "Before you export: No problems found." stays visible without scrolling while the J2K options and the Cinema-colour reason line are shown. Pick the smallest fix: keep the left column sticky inside the body scroller, or make the left column its own column that does not scroll with the content. Use existing tokens and no new component. Done when a re-shot of `j2k-master-xyz-1366x768.png` (mirage + hc) shows the line in full, and the 1440x900 and Audio-section shots are unchanged.
3. N3 (low) Quality "Lossless" tooltip becomes "Every pixel comes back exactly" (keep the technical "5/3 reversible" wording in the help page and the technical summary only). The tooltip must not cover the Save as row on keyboard focus: use the shared tooltip placement (above/side). Done when `j2k-focus-quality-mirage-1366x768.png` shows the Save as control uncovered.
4. N4 (low) Show primes X′Y′Z′ (U+2032) in the Colour option label and the reason line, if the UI font renders them. If it does not, keep the apostrophes and record that in the report. Done when the jpeg2000Export test asserts the label/reason text.
5. N5 (low) Sequence result line: state the WAV only when the export has sound (the request/job knows it). Example: "Folder <name>_j2k (one picture file per frame, plus <name>.wav)", or no WAV part when silent. Done with unit tests for both cases.
6. N6 (low, evidence) Check that the j2k harness really switches to the studio and hardware themes: compare a theme token read back from the DOM. Re-shoot if needed. Done when the report quotes the token values per theme.
7. Run typecheck, the touched tests, then the full `npm test` and `npm run build` (CSS rule, manager 2026-11-10 00:50). Re-shoot with j2k-master-export.mjs and j2k-result.mjs at 1366x768 and 1440x900. Add a self-check table to the report, update the help page wording if N3/N5 change visible text, update CODEX-LOG, then commit.

## Manager decisions (already made)
- The Done dialog behaviour (sequence: Open folder / Show in folder, no Play / Play in player / Split) is the reference for N2.
- The notification card title "Montage video" for every format stays out of scope (general behaviour, recorded in the 3514mb1a report).
- Full-width selects stay as they are (first-review #7 accepted).
- Review-loop cap: no UIREVIEW after this polish; the manager signs off.

## Platform fit
- Reuses: notifications action list, shared tooltip, `.field` grid, existing scroll container.
- Registers: nothing new.
- Specialised: J2K sequence action set in notifications.
- Tests: notifications.test.ts, jpeg2000Export.test.ts, harness j2k checks.
- New shared pattern?: no.
