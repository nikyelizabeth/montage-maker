# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-R12b-formats-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-formats
Owns: src/renderer/src/components/music/RenderMixDialog.tsx, the RenderMixDialog CSS selectors in src/renderer/src/styles.css (.render-mix-* / the dialog's error line only), planning/app/checks/r12b-formats.mjs, docs/help/music/export-wav.md (+ its images)
Must-not-touch: src/shared/audioRender.ts validation rules (reuse them, don't change them), src/main/, native/, other dialogs, test/ui/baselines, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/exportAudioFormats.test.ts; harness planning/app/checks/r12b-formats.mjs; full npm test before the last commit (this task touches styles.css: manager rule 2026-11-10)
Patent: none known

# Goal
Fix the UIREVIEW-R12b-formats findings (planning/reports/UIREVIEW-R12b-formats.md) in the Music "Mix as audio file" › Advanced › Metadata group. Product behaviour and the render request don't change. Only presentation and validation feedback change.

## Differences to fix
1. **HIGH: invalid Year/Track/ISRC gives no visible feedback.** Today Render does nothing visible: the error is added below Comment, outside the scroll view (measured errTop 650 > viewBottom 642 at 1366x768). Fix: get the per-tag message from the shared validator. If `src/shared/audioRender.ts` only exports the whole-request validator, add a thin exported per-tag helper that wraps the existing rule (lines ~91-93) without changing any rule. Pass the message to the shared `TextField` `error` prop (`src/renderer/src/ui/Fields.tsx`: is-error + aria-invalid + aria-describedby). Show it on blur and on Render. On Render with an invalid field, focus that field and scroll it into view; don't start the job.
2. **MEDIUM: the general error looks like a hint.** `.transport-error` is muted grey and small. The dialog's own error line (engine/limitation errors) uses the error/danger token, and it is scrolled into view when it appears. Do not restyle `.transport-error` globally: use a dialog-scoped class or the existing shared error style.
3. **MEDIUM: short fields full width / group too tall.** Use the dialog's existing `.render-mix-row` (no new grid pattern): row 1 Artist + Album; row 2 Year + Track number + ISRC. Title tag, Genre and Comment stay full width. Keep the tab order left-to-right, top-to-bottom. Year/Track may get a narrower flex basis so ISRC has room for "GB-ABC-26-00001".
4. LOW: `inputMode="numeric"` on Year and Track number.
5. LOW: optional labelling consistency. Either drop "(optional)" from Title tag and add one short group-level note behind the Audio "?" (no hint line), or keep it as it is. Codex decision allowed; record it in the report.

## Checkpoints
1. Items 1–5 in RenderMixDialog.tsx (+ scoped CSS). Done when: typecheck is clean and exportAudioFormats is 5/5.
2. Harness: extend r12b-formats.mjs so the invalid-year step asserts `visible: true` for the inline error AND `aria-invalid="true"` on Year, and add an invalid-ISRC step. Re-shoot all 7 themes at 1366x768, plus the invalid-year state in mirage and hc. Done when: passAll is true, and you have Read every new shot and compared it against the review tables (write a before/after table in the report).
3. Help: update docs/help/music/export-wav.md (Metadata section: the inline errors; refresh the image via `npm run help:shot`). Full npm test + build before this commit.
Commit each checkpoint (subject ends with `(Claude)`), then report planning/reports/FIX-R12b-formats-review.md and the CODEX-LOG line.

## Manager decisions (from the reviewer)
- Review-loop cap: no second UIREVIEW after this fix. You self-check with shots. Leftover minor polish goes to queue-hold, not a new review.
- Reuse the shared TextField `error` prop and the existing `.render-mix-row`. No new controls or grid pattern.
- Validation rules stay exactly as in the shared contract; only how and when they are shown changes.
- Normal view stays unchanged (Metadata is Advanced tier).
