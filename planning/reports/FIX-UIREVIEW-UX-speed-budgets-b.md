# FIX-UIREVIEW-UX-speed-budgets-b — report

Agent: claude-opus
Result: done
Release: 1.6.9 · Lane A

## Journey status
No journey stage changed. Home stays usable; the Recent cover skeleton now honours the in-app Reduce motion preference.

## What and why
Medium finding from planning/reports/UIREVIEW-UX-speed-budgets-b.md: Settings › Accessibility "Reduce motion: On" sets `:root[data-reduce-motion='true']`, but the `ui-pulse` animation on `.ui-skeleton-line` and `.hub-recent-loading` was only switched off by `@media (prefers-reduced-motion: reduce)`.

Touched modules: renderer shared UI styles (`src/renderer/src/ui/ui.css`), lazy view loader (`src/renderer/src/components/lazyViews.tsx`), test `test/hubSkeleton.test.ts`, harness check `planning/app/checks/ux-skeleton-shots.mjs` (new).

- cp1 `ui.css`: `:root[data-reduce-motion='true'] .ui-skeleton-line, … .hub-recent-loading { animation: none }`; the media-query rule is now scoped `:root:not([data-reduce-motion='false'])`, so an explicit Off overrides Windows, the same as tokens.css does for the motion tokens. No change to appearance.ts, the Accessibility UI or `data-motion`.
- cp2 `lazyViews.tsx`: inline `style={{ padding: 16 }}` → `className="ui-view-loading"`; `.ui-view-loading { padding: var(--space-6) }` (16px token) in ui.css.
- cp3 harness check + shots (below).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/hubSkeleton.test.ts`: tests 3, pass 3, fail 0 (new assertions: media query scoped by `:not([data-reduce-motion='false'])`; `data-reduce-motion='true'` → animation none; lazyViews has no inline style / raw px and uses `var(--space-6)`).
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `npm run build`: ok (renderer index css 327.18 kB).
- Full `npm test`: tests 3106, pass 3105, fail 0, cancelled 0, skipped 1.

## In-app evidence (cp3)
Check: `node planning/app/checks/ux-skeleton-shots.mjs` (isolated TEMP profile via startFresh, MM_TEST_HOOKS, port 9377). Result JSON: planning/app/shots/ux-skeleton-result.json.

How the transient state was captured: the fixture's covers are read in a few ms, so the loading state is forced through CDP (test hook only, never product behaviour): the Recent blank tile gets the `hub-recent-loading` class — exactly the markup `RecentThumb` renders with `loading=true` (unit-tested) — and the pulse animation is paused at 700 ms (its midpoint, opacity 0.5) for a deterministic shot. The cover read itself was not delayed (preload API is frozen by contextBridge).

Computed style in the running (rebuilt) app, Windows reduced motion = false on this PC:
| In-app pref | data-reduce-motion | `.hub-recent-loading` animation | `.ui-skeleton-line` animation | running animations |
|---|---|---|---|---|
| On | true | none | none | 0 |
| Off | false | ui-pulse | ui-pulse | 1 |
| Follow Windows (theme shots) | absent | ui-pulse | — | 1 |

(The first run, before `npm run build`, still showed ui-pulse for "On": the harness runs the built `out/` bundle. After the build: none.)

Shots (all Read):
- planning/app/shots/ux-skeleton-mirage-1440.png
- planning/app/shots/ux-skeleton-studio-1440.png
- planning/app/shots/ux-skeleton-hardware-1440.png
- planning/app/shots/ux-skeleton-light-1440.png
- planning/app/shots/ux-skeleton-gray-1440.png
- planning/app/shots/ux-skeleton-pink-1440.png
- planning/app/shots/ux-skeleton-hc-1440.png (Mirage + High contrast)
- planning/app/shots/ux-skeleton-mirage-1366.png (1366x768)
- planning/app/shots/ux-skeleton-blank-loaded-1440.png (loaded, project without a cover)

Observations from reading them:
- Every theme: skeleton tile sits inside the Recent card, "Video" chip and favourite star readable over it, nothing clipped; 1366x768 fits.
- Loaded tile without a cover (`hub-recent-blank`, no `hub-recent-loading`, no `<img>`): computed `background-image: none` — it is a flat dark panel tile, not a gradient. The near-black frame the reviewer saw in ux-speed-home-1 is this loaded blank tile.
- The skeleton at mid-pulse is visually close to the loaded blank tile on dark themes (low contrast between the two states). Low; noted for the review, not changed here (out of scope).
- Studio and Hardware skins render Home identically to Mirage (skins differ in studio areas). Not caused by this change.
- The Recent card is the base fixture project `f1` (the helper's base project), which has no cover — fine for this evidence.

## Deviations / notes
- Task asked to "show the blank gradient tile": the loaded tile has no gradient (background-image none); reported as observed.
- Possible pulse-forever if `projectCover` never settles: noted only, per manager decision (no timeout added).
- CODEX-TASK.md / CODEX-REPORT.md / CODEX-LOG.md were dirty at entry (runner/previous-session bookkeeping); updated in the working tree, not committed, following the precedent of the previous sessions. Other dirty-at-entry paths (planning/app/shots/*, planning/reports/*, fresh.mjs, etc.) were not touched or committed.

## Follow-ups
- Review planning/queue/3462ic121b-UIREVIEW-FIX-UIREVIEW-UX-speed-budgets-b.md (already queued).
- Low (for the reviewer to decide): skeleton vs loaded blank tile contrast on dark themes.
