# PQ-3: i18n foundation and touched-area extraction
Agent: claude
Result: partial (foundation done; in-app pseudo-locale check and first-screen extraction moved to 3455b-PQ-3b)

Journey status: no journey changed. No user-visible text moved, so no regression is possible; no creator journey stage was verified in-app for this task.

## What was done
- ADR `docs/adr/2026-11-09-i18n-layer.md`: in-house minimal layer on the platform `Intl` API. No new dependency (no licence entry needed). Rejected `intl-messageformat` and `i18next` with reasons in the ADR.
- `src/shared/i18n.ts` (pure, no Electron/Node I/O/React): `translate(key, params, locale, catalogue)` with `{name}` placeholders and `{count, plural, =0 {…} one {…} other {…}}` (`#` = formatted count); missing placeholder stays visible as `{name}`; unknown and prototype keys (`constructor`) fall back to English then the key; `formatNumber`, `formatDate`, `formatDuration` (`m:ss` / `h:mm:ss`), `formatFileSize` (1024 steps, matches `formatBytes` in `src/shared/player.ts`); `pseudoLocalise` and locale `en-XA` (accented letters, `[ ]`, +30 % `~` padding).
- `src/shared/i18nCatalogue.ts`: English source catalogue, one key so far (`common.itemCount`).
- `scripts/check-i18n-strings.mjs`, npm script `lint:i18n`: checks only lines added to changed `src/renderer` `.tsx`/`.css` files against `--base` (default `HEAD`). Fails on JSX text and `title|aria-label|placeholder|alt|label` attributes with literal English, and on physical `left/right` CSS properties. Lines with `t(` or `i18n-ignore` pass.
- `test/i18n.test.ts`: plural/format/pseudo fixtures.
- `docs/MAP.md` regenerated; `docs/CHECKLIST.md` gained a "1.6.9 PQ-3" section with the done/not-done lines.

## Commits
- `4cc14b8e` 1.6.9 i18n: PQ-3 foundation … (Claude)
- This report and the log/status update are a second commit on develop (see git log).

## Tests and checks (actual output)
- `node --import ./test/ts-hooks.mjs --test test/i18n.test.ts`: `ℹ tests 6`, `ℹ pass 6`, `ℹ fail 0`.
- `npm run typecheck`: clean (no output from tsc).
- `npm run lint:i18n` (uncommitted state): `lint:i18n OK: no new hard-coded user-facing strings in changed renderer TSX against HEAD`.
- Calibration with a probe, then reverted (renderer `git status` clean afterwards):
  - TSX probe `<button title="Remove the file">Delete all files</button>`: `FAILED: 2 new …` with both `hard-coded attribute text "Remove the file"` and `hard-coded JSX text "Delete all files"`.
  - CSS probe `margin-left: 4px; left: 0; text-align: left;`: flagged once for the physical properties; `text-align: left` is not flagged.
- `npm run lint:boundaries`: no new violations (pre-existing WARN list unchanged; new modules are leaves).
- `npm run docs:map:check`: `docs/MAP.md is current.`
- `npm run build`: built (electron-vite main, preload, renderer). Only the existing `INEFFECTIVE_DYNAMIC_IMPORT` warnings.
- Full `npm test`: `# tests 3063`, `# pass 3061`, `# fail 1`, `# skipped 1`. The one failure is pre-existing and unrelated (named in the previous commit's log): `src/renderer/src/components/music/RenderMixDialog.tsx: 6 raw controls, allowed 4` (`test/ui/qaUi.test.ts:94`, subtest "controls: the scan counts raw controls outside ui/ …"). That file is not changed by this task.

## In-app checks and screenshots
None. Reason: no screen reads its text through `t()` yet, so a pseudo-locale in-app check would show nothing. The 1280x800 and 4K pseudo-locale check is in 3455b-PQ-3b (CP4). No screenshots were taken for this task.

## Acceptance coverage (PQ-3 slice)
- One i18n layer, English source: done (`src/shared/i18n.ts`, `i18nCatalogue.ts`), renderer and main may both import it.
- ICU-style plurals/placeholders, locale number/date/duration/size: done for the subset in the ADR; covered by `test/i18n.test.ts`.
- Check that fails on new hard-coded strings in changed files: done (`lint:i18n`), with the limits below.
- Pseudo-locale build and in-app no-overlap at 1280x800/4K: pseudo-locale transform done and tested; in-app NOT done (3455b-PQ-3b).
- Logical CSS for new code: enforced for added physical properties in changed `.css` under `src/renderer`; no existing CSS converted.
- No translations produced or bought: respected.

## Known limits (not hidden)
- `lint:i18n` covers renderer TSX and CSS only. Main-process user messages are not checked (no reliable pattern yet); they are extracted with their areas.
- The JSX text heuristic is line-based. A string split across lines, or a text node with no letters-run of two, is not caught.
- Platforms: none needed for this change; pure logic plus check scripts. No hardware involved.

## Follow-ups
- `planning/queue/3455b-PQ-3b-i18n-first-screen-pseudo-check.md`: route one 1.6.9 touched screen through `t()`, pseudo-locale switch, in-app check at 1280x800 and 3840x2160.

## Deviations and decisions
- Codex decision (library): in-house on `Intl`, not `intl-messageformat`, to avoid a runtime dependency for a small ICU subset. Recorded in the ADR.
- Codex decision (scope): did not wire any screen to `t()` in this task. Reason: the task said extraction is progressive per touched area, and a pseudo-locale check needs a screen. Moved to 3455b so this task's safe scope stays small.
- HANDOFF.md not updated: its lines are long and the rules tie HANDOFF to stage completions; CHECKLIST was updated instead.
