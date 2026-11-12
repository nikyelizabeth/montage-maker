# ARCH-ui-layering-and-ownership
Agent: claude-opus
Result: done

Journey status: no journey stage touched. No product source changed: `git diff --stat d15148ad HEAD -- src native electron.vite.config.ts package.json` is empty, so the built renderer is the same code as before the task.

## What / why
Owner 2026-11-08 17:34 asked for the engineering structure real teams use (roadmap step A3: layering doc + ownership map + boundary-lint ratchet, no code moves).
- `docs/ARCHITECTURE-UI.md`: renderer layers shell / view / model / engine / ui (design system) / services (preload → main → native), what may import what, where new code goes, how a board maps to components, the lint rules and the ratchet. `features/<area>/{view,model}` folders and a renderer `services/` IPC client layer are marked **proposed — needs G1** (today `components/` = view, `store/` + `navigation/` = model).
- `docs/design-system/PATTERNS.md`: design language (tokens, colour, type, spacing, motion, icons, brand, buttons, menus, dialogs, sliders, notifications, tooltips, help), shared interaction patterns (menu row, commands/shortcuts/Ctrl K, studio bar/toolbars, navigation, docks/splitters, inspector, status, transport, timeline elements, context menus, popovers, pop-outs, responsive, persisted workspaces, empty states, locks) with implementation, contract, tests and gaps; what studios may/must not specialise; every existing shared component with owner role, public props/events and test file. 7 gaps listed as proposed — needs G1. Nothing new invented.
- `planning/OWNERSHIP.md`: folders → roles (Design system, Feature UI, State/services, Platform/native, QA/UI review, Release), with lane and review rules.
- `npm run lint:boundaries` (`scripts/check-boundaries.mjs`): classifies every renderer file into a layer and counts per file+rule: ui importing outside ui, IPC (`window.api`) in ui or view, JSX in model, model→view, engine→view, model/engine→`.tsx`, imports of the shell, unclassified renderer files. Ratchet `scripts/ui-layers-allowlist.json` (`{file, rule, count}`): exit 1 on a new entry, a grown count, or a stale (shrunk) count; `--update-ui-allowlist` only lowers/drops; `--seed-ui-allowlist` writes only when no allowlist exists. Existing process-area rules unchanged (WARN). `--json` gains a `layers` block (health metrics read the same JSON; new key only).

## Today's violation count (baseline, 2026-11-09)
**423 hits in 88 file/rule entries.**
| Rule | Entries | Hits |
|---|---|---|
| view calls IPC (window.api) directly | 82 files | 416 |
| model must not import view | 3 (`navigation/navState.ts` type `View`, `store/menuItems.ts` type `MenuItem`, `store/playerActions.ts` `refreshThumb` from `components/Thumb`) | 3 |
| ui must import only ui | 3 (`ui/Controls.tsx` → `store/commands`, `components/usePopoverPlace`; `ui/Popup.tsx` → `components/usePopoverPlace`; `ui/Gallery.tsx` → `appearance`) | 4 |
| ui IPC, model JSX, engine→view, model/engine→.tsx, shell import, unclassified | 0 | 0 |
Largest IPC-in-view files: LibraryView 35, JobsPanel 19, ProfileManagerDialog 17, AudioDeviceSetup 16, ProtectionDialogs 15, SecurityDialog 13, RecordInputs 13. Full list: `npm run lint:boundaries -- --verbose`.

## Commits
- 598248f8 CP1 docs + ownership map + PATTERNS.md
- da7787e1 CP2 boundary lint + ratchet allowlist + tests + MAP digest
- (this commit) CP3 report, STATE, Status, log

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/architectureScaffolding.test.ts`: tests 6, pass 6, fail 0 (3 new: layer rules found in a fixture; ratchet seed/new/grown/stale/shrink-only; real tree allowlist current).
- `npm run lint:boundaries`: "UI layers: 423 allowlisted-or-new hits in 88 file/rule entries; ratchet ok." exit 0.
- `npm run docs:map:check`: stale after the script change → `npm run docs:map` regenerated (digest line only, 1324 files), committed in CP2.
- `npm run typecheck`: ok (no output).
- `npm test`: tests 3013, pass 3012, fail 0, cancelled 0, skipped 1.
- `npm run build`: ok.
- `npm run qa:ui` (pr matrix, started 2026-11-09T10:09:08Z, waited with wait-qa-ui.mjs): `Checks: 730 | pass 584 | fail 141 | untested 5 | blocking 78` (planning/reports/qa-ui-1.6.8.md). The failures are pre-existing baseline drift: the last known pr run (ARCH-navigation-store at 8d6350ba) was 585/140/5, and commit b4c82e21 (FIX-video-bar, changes the Video bar) landed after it without a baseline refresh. This task changed no renderer source, so it cannot cause a visual difference. I could not do a row-by-row A/B against the earlier run: its results.json was not kept in the repo. **Not proven:** which row is the 141st. No baselines were refreshed.

## Decisions (Codex decision)
- Ratchet counts per occurrence (not per file), so removing one `window.api` call from a view already shrinks it. A stale allowlist fails too, which forces the shrink to be recorded. The reason: an allowlist that is never lowered stops being a ratchet.
- Type-only imports count as direction violations (navState/menuItems). These are cheap to fix by moving the types to model/shared.
- The `help/` folder is classified as view, and `text/`, `hover/`, `thumbQueue.ts` as engine. `env.d.ts` is treated as shell.
- I did not edit `docs/design-system/README.md` or `scripts/README.md`. They are outside Owns, and the scripts README would change the MAP digest again. PATTERNS.md links back to the README.

## Follow-ups (not queued: no remaining in-scope work; for the manager)
- Shrink the allowlist (small, safe, no visible change): move `usePopoverPlace` into `ui/`; move `View`/`MenuItem` types out of `components/`; move `refreshThumb` out of `components/Thumb`; give `Gallery` its appearance helper via props. That fixes 7 of 88 entries.
- Renderer `services/` IPC clients + features folders: G1 (step A4 audit first).
- Optional: a row-by-row qa:ui A/B (qaui-ab.mjs) at the next UI-baseline task to name the 141st failing row.

## Deviations
- qa:ui is not "0 diffs" in absolute terms: 141 rows fail on pre-existing drift, as explained above.
