## STATE (updated 2026-11-09 by Claude)
Last commit: (this commit) 1.6.9 i18n: PQ-3b
Done: CP1-CP5 (New Music Project dialog through t(), MM_LOCALE=en-XA switch, i18n-pseudo-locale 5/5, docs)
Next action: delete the untracked stray src/renderer/src/i18n.ts (the helper now lives in src/renderer/src/store/i18n.ts), then re-run test/ui/*.test.ts
Failing: qaUi layer test fails only while the stray src/renderer/src/i18n.ts exists; qaUi RenderMixDialog raw controls (pre-existing)
Files in progress (uncommitted): src/renderer/src/i18n.ts (stray, to delete)

# Task

Status: done
Model: sonnet
Id: PQ-3b
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: medium
Depends: PQ-3
Owns: src/shared/i18nCatalogue.ts, src/renderer/src/** (only the screens chosen in CP1), src/shared/i18n.ts (only the locale switch), docs/adr/2026-11-09-i18n-layer.md, docs/CHECKLIST.md, test/i18n.test.ts, planning/app/checks/i18n-pseudo-locale.mjs, planning/reports/PQ-3b.md
Must-not-touch: stable checkout, watcher/release scripts, PAUSE, saved project format, audio service, protected media code

## Goal

Finish the parts of PQ-3 that PQ-3 (commit 4cc14b8e) could not do: route one real 1.6.9 touched screen through `t()`, add a pseudo-locale switch, and prove in-app that the screen does not clip or overlap at 1280x800 and 4K (3840x2160). Do not extract other screens.

## Checkpoints

1. CP1: Pick the smallest screen that PLAN-1.6.9 touches and that has plain text (for example a dialog or a bar label). Record the choice and the strings to move in `planning/reports/PQ-3b.md`. Done when the list of strings is written and each one has a key in `EN_CATALOGUE`.
2. CP2: Replace those literals with `t()` / `formatDuration` / `formatFileSize` (no sentence concatenation). Done when `npm run lint:i18n` passes on the changed files and `npm run typecheck` is clean.
3. CP3: Pseudo-locale switch: `MM_LOCALE=en-XA` env var (isolated `MM_DATA` only) or a hidden dev setting, read once at start and passed to the renderer. Done when the renderer shows pseudo text for the chosen screen and English otherwise (unit test on the locale resolution).
4. CP4: In-app check `planning/app/checks/i18n-pseudo-locale.mjs` at 1280x800 and 3840x2160 (150 % and 100 %): no clipping, no overlap, no unreadable truncation for the chosen screen. Run it through `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/i18n-pseudo-locale.mjs` (CURRENT-RULES section 3). Done when the screenshots exist under `planning/app/shots/` and the report has a difference table.
5. CP5: Docs: ADR section "Consequences" and CHECKLIST PQ-3 lines updated to name the screen that is now extracted. Full `npm test` and `npm run build` only before the last commit. Done when the report has `Result: done` or an explicit `partial` with the next remaining screen named.

## Manager decisions

- Library: in-house layer on `Intl`, no new dependency (docs/adr/2026-11-09-i18n-layer.md). Do not add one.
- Lint base: `npm run lint:i18n` defaults to `HEAD` (uncommitted change set). For a release gate pass `--base=<previous release tag>`.
- Catalogue starts with `common.itemCount` only. Extraction is per screen, not all at once; the full extraction is 1.6.27.
- No translations are produced or bought.
- Help page: the pseudo-locale is developer-only, so no help page is needed. The chosen screen's text does not change for English users.

## Rules

Read docs/MAP.md and the README of each touched module before changing it. Isolated TEMP data only. Commit on develop with subject ending `(Claude)`.
