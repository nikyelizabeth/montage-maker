# Hard-code and one-off control ratchet (UX-2)

Roadmap wording (UX-2): flag **NEW** hard-coded colours/sizes and **NEW** one-off duplicates of shared components in **changed files**, like PQ-3 strings (`npm run lint:i18n`).

## What ships today

| Gate | Command | Baseline file | Scope | Growth rule |
|---|---|---|---|---|
| Raw colour / font-size px in renderer | `npm run design:check` (`scripts/design-check.mjs`) | `scripts/design-check-allowlist.json` | Whole `src/renderer/src` (skips generated `ui/tokens.css`) | Per file: count must not exceed allowlist; unlisted files allow **0**. Escape: line contains `design-check-allow`. Update only with `--update` when lowering or justifying an exception |
| Native `<button>/<select>/<input>/<textarea>` outside `ui/` | `npm run qa:ui` static stage (`scanControls` in `scripts/qa-ui/run.mjs`) | `scripts/qa-ui/control-allowlist.json` | Renderer outside `ui/` | Same growth-only model; `--update-controls` only when lowering / justified |
| Library CSS purity | `test/uiLibrary.test.ts` | — | `ui/ui.css` | Fail on `#hex`, `rgb()`, non-zero `px` |
| Token generation freshness | `test/designTokens.test.ts` | committed `tokens.css` | — | Must match `tokensCss()` |
| Layer / IPC import hygiene | `npm run lint:boundaries` | `scripts/ui-layers-allowlist.json` | Renderer layers | Related ratchet; allowlist must shrink, never grow without review |

Unit coverage for the design allowlist logic: `test/designCheck.test.ts` (countViolations, findExcess growth-only).

## vs changed-file (PQ-3) model

| | `lint:i18n` (PQ-3) | `design:check` / control allowlist |
|---|---|---|
| Input | Git diff vs HEAD (changed lines) | Full tree scan every run |
| Pass condition | No **new** hard-coded user strings on changed lines | No file **above** its recorded cap |
| New file | Checked only if touched | Defaults to allowed 0 for every rule |

**Codex decision (R14-ux-catalogue):** keep the whole-tree allowlists as the binding UX-2 ratchet for this inventory slice — they already block growth and are release-gated via `qa:ui`. A diff-scoped colour/control twin of `lint:i18n` would live under `scripts/` + `package.json` (outside this task’s Owns) and is a follow-up, not a reason to claim the ratchet is missing.

## Evidence snapshot (2026-11-14, this task)

`npm run design:check` **FAILED** on develop/lane-b tip with growth above allowlist (debt, not introduced by this docs task):

- `components/music/beatMapPanel.css` — 1 raw colour (allowed 0)
- `components/music/insertStrip.css` — 2 raw fontSize (allowed 0)
- `PictureOutputApp.tsx` — 6 raw colour + 2 raw fontSize (allowed 0)

That failure is the ratchet working. Fixing those files is a separate lane A / music-UI Owns task (or allowlist-lowering after token migration). Do **not** raise allowlist counts to silence it.

## Operator checklist

1. Prefer tokens + `ui/` controls.
2. Run `npm run design:check` while editing renderer CSS/TSX.
3. At release / UI QA: `npm run qa:ui` (static includes design + control ratchets).
4. Never commit a higher allowlist count without a written exception in the task report.
