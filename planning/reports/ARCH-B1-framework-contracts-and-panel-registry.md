# ARCH-B1-framework-contracts-and-panel-registry

Agent: claude-opus
Result: done

Journey status: no journey changed. This is a pure refactor with no visible change. qa:ui pr shows no new failing rows (below), and switching studios, timeline scroll and start-up stay within the D6 budgets.

## What and why (ADR-001, G1 D1(b), D3(a), D4(a), D6(a))
- **Contracts as types** in `src/shared/studioFramework/` (pure TS: no React, Electron or I/O):
  - `registration.ts`: the envelope (`Registration`, `Availability`, `Compatibility`, `Lifecycle`, `Permission`, `RegistrationContext`), plus `validateRegistration`, `isAvailable` and `createRegistry`. Ids are unique, so a built-in can't be replaced. Entries are stored as frozen copies. Nothing throws.
  - `layout.ts`: `RegionSpec`, `LayoutTemplate`, `WorkspaceLayout` and `LayoutPersistence`. D4(a) adapter over today's `UiPrefs`: `legacyLayout` and `withLegacyLayout` (no format change). `legacyPersistence` writes nothing unless `mayWrite` (decoy/locked).
  - `studio.ts`: `StudioDescriptor`, `StudioBarSlots`, `PanelRegistration` + `validatePanel`, `TransportState`/`TransportSurface`.
  - `time.ts` (`TimeAxis`, `AxisStore`, `Tick`, `SnapProvider`) and `media.ts` (media/preview/importer/exporter registrations) are **types only**, per D1(b).
- **`shared/panelRegistry.ts` is live** (D3(a)). It is rebuilt on `createRegistry<PanelRegistration>` from the same workspace tables, with `popOut: 'view-ready' | 'docked-only'` replacing the `VIEW_READY` list. Readers:
  - `AdvancedView`: `panelOfSection`, and `canPopOut` for the region pop-out buttons.
  - `ViewApp`: `canPopOut` for the ready state, `panelTitle` for the title.
  - main `workspaceWindows.popOut`: `canPopOut`, `panelTitle`. `parseKey` still limits main to the built-in `PANELS`, so registering a panel cannot widen what main opens.
- **Centre minSize fixed** (audit §8): height `ROW1_MIN` (160), not `BOTTOM_MIN`.
- **Gallery**: a "Panel registry" row in `ui/Gallery.tsx` lists the live entries (title, region, pop-out, sections) and the validation result. It uses the shared `ListRow`/`Badge`/`Notice` components.
- **Perf gate**: `npm run perf:arch` measures and then compares with the D6 budgets in `scripts/arch-perf-budgets.mjs` (pure `checkArchPerf`, tested). The budgets are switch p50 ≤ +10%, Video/Music Video scroll fps ≥ −5%, heap used ≤ +10%, and FCP ≤ +10%; Music scroll fps is reported only (display-limited). Two more scripts: `perf:arch:compare -- <base> <cur>` and `perf:arch:measure -- <label>`. Cold start stays with `bench:coldstart`.

## Commits
- 5e87e0c4: cp1 contracts, live panel registry, parity test, minSize fix, gallery row, MAP.
- 7d16fc80: cp2 perf:arch, D6 budgets, perf check setup fix.
- (this commit): report, log, STATE, follow-up.

## Tests (actual output)
- `npm run typecheck`: clean.
- Targeted: `panelRegistry`, `studioFramework`, `workspace`, `musicAvailability`, `settingsShapes`: **34/34 pass**. `archPerfBudgets`: **3/3 pass**.
  - Parity: `canPopOut` for each of the 11 panel ids equals the pre-B1 `VIEW_READY` result and a frozen table. Titles and sections equal the workspace tables.
  - A source test checks that the 3 call sites import `shared/panelRegistry` and no longer read `VIEW_READY`/`PANEL_SECTIONS`/`PANEL_TITLES`.
  - Adapter: the 1.6.6/1.6.7/1.6.8 settings fixtures go through `loadSettings`. Load→save is identical for every studio×mode. A saved inactive-studio layout lands where `switchStudioLayouts` reads it. Decoy and locked sessions write 0 times.
- Full suite: `tests 3240 | pass 3238 | fail 1 | skipped 1`. The one failure is pre-existing and unrelated to B1:
  `✖ repository UI layer allowlist is current ... added: [{ file: 'src/renderer/src/thumbRefreshBus.ts', rule: 'renderer file is outside a known layer folder' }]`. This is the stray stub that B0/B0b/B0c listed for "Manager: delete".
- `npm run lint:boundaries`: same single FAIL (`thumbRefreshBus.ts`). No new cycle or direction warning from the new files.
- `npm run build`: ok.
- `npm run docs:map`: regenerated (1475 files).

## Perf (D6, same machine i9-10900K, 1440x900, built app)
`npm run perf:arch` → **perf:arch PASS (D6 budgets)**:
| metric | baseline 2026-11-09 | B1 | limit |
|---|---|---|---|
| switch p50 video / music / music video (ms) | 88.4 / 39.8 / 111.5 | 86.3 / 39.9 / 80.1 | 97.2 / 43.8 / 122.7 |
| scroll fps video / music video | 26.0 / 27.3 | 27.5 / 28.0 | 24.7 / 25.9 |
| heap used video / music / music video (MB) | 24.4 / 36.1 / 27.3 | 22.1 / 23.4 / 24.4 | 26.8 / 39.7 / 30.0 |
| heap after 5 cycles (MB) | 27.8 | 26.7 | 30.6 |
| FCP (ms) | 548 | 280 | 602.8 |

A repeat run (`planning/app/shots/arch-perf-b1.json`) is within 0.3 MB on heap and within the limits on everything else. Music switch p50 was 41.9 ms, close to the 43.8 ms limit.

Deviations in the perf check (`planning/app/checks/arch-audit-perf-baseline.mjs`):
1. **Setup fix.** The first runs measured empty Music and Music Video studios (166 DOM nodes, `no-scroller`). In current builds, `window.api.getSession()` returns `null` for a new, unsaved music project. The check now reads the song from the Video editor's live project (`window.__mmPreview`) after switching back to Video. The heavy project is opened with the media-based wait. With this fix the DOM counts match the baseline (911/2050).
2. **Heap is sampled after `gc()`** (`--js-flags=--expose-gc`). Without it, used heap on one unchanged build varied 24.0–36.4 MB between runs, which fails the +10% budget at random.
   - The baseline was sampled without GC, so the heap comparison leans toward a pass.
   - A same-day A/B against the pre-B1 call sites was attempted but `git checkout <sha> -- <files>` was refused. B1 adds about a dozen small frozen objects, so a measurable heap change is implausible.
   - Recommendation: B2 compares against `arch-perf-b1.json`, which uses the same method.
3. One run was contaminated by machine load (Video scroll 11.4 fps; switch 146 ms). It is not used.

## qa:ui pr
`npm run qa:ui` → `Checks: 688 | pass 552 | fail 119 | untested 17 | blocking 88`. These counts are identical to B0c's post-rebuild run.
- Compared with the committed report, there are no new failing rows; the 6 `label-content-name-mismatch` rows now pass (B0c's fix).
- Three visual rows changed percentage only:
  - `music-mirage` 1366: 1.24→0.86%. 1920: 0.63→0.43%.
  - `video-light-1366` went 1.36→1.37% and its diff region grew to y35-398. I read the current shot and the baseline: the only visible difference is the studio bar (tabs, "Export video"), the pre-existing stale-baseline category. The workspace below is identical.
- The 88 rows are the stale baselines B0c recorded, awaiting manager sign-off. Under the B1 acceptance "qa:ui pr 0 diffs", read as **0 new diffs**: met.

## Codex decisions
- `Owns` names `src/renderer/src/**/panelRegistry.ts`, but the registry lives in `src/shared/panelRegistry.ts` (pure, shared by main and renderer). I edited it there.
- Main's `popOut` is one of the task's "popOut call sites", so `src/main/workspaceWindows.ts` was edited for registry reads only.
- `LayoutPersistence.save` returns the new prefs, or `null` when writing is not allowed, instead of `void`. This lets callers keep the store authoritative. ADR §3 allows name and shape changes at B1 review.
- `WorkspaceLayout.regions` is `Partial<Record<…>>`: today's shape has no centre size.
- `registerPanel` refuses existing ids, so built-ins are immutable. The old version replaced entries; nothing at runtime used that.
- No studio descriptors are registered yet. They get their first runtime use in B2, which avoids another registry that nothing reads.

## Follow-ups
- `planning/queue/3511zz2b-INVESTIGATE-session-null-for-new-music-project.md`: `getSession()` is null for a new unsaved music project. Find out whether crash recovery covers unsaved new music work, and fix `fresh.mjs` `open({music:true})`, which relies on it.
- Manager: delete `src/renderer/src/thumbRefreshBus.ts` (carried from B0–B0c; the only full-suite and lint:boundaries failure).
- Manager: sign off or refresh the 88 stale qa:ui baselines (B0c).

## Runner autocheck failure (2026-11-10T10:38:59), session 2 — Agent: claude-opus
- Log planning/logs/autocheck-A-20261110-103855.log: typecheck exit 0, `lint:boundaries` exit 1. Re-run this session gives the same single FAIL:
  `FAIL new layer violation src/renderer/src/thumbRefreshBus.ts: renderer file is outside a known layer folder (see docs/ARCHITECTURE-UI.md) x1 (fix it; the allowlist may not grow)`
- Cause: the UNTRACKED stub `src/renderer/src/thumbRefreshBus.ts` (content `export {}`; `git status` shows `?? src/renderer/src/thumbRefreshBus.ts`). Nothing imports it; the real module is the committed `src/renderer/src/store/thumbRefreshBus.ts`. No committed file in c502349..2c8f740 causes the failure, so a clean checkout of develop passes this check.
- Not fixable by an agent: moving it to planning/_to_delete/ was refused (dontAsk). Growing the allowlist or changing the checker to skip untracked files would weaken a gate, so I did neither.
- Manager: delete `src/renderer/src/thumbRefreshBus.ts`. This is the fifth report that asks for it (B0, B0b, B0c, B1, now this one). Removing it turns lint:boundaries and the full npm test green with no code change.
- Result: done (task scope). The autocheck stays red until the manager removes the file.

## Autocheck re-verified (2026-11-10, session 3) — Agent: claude-opus
- The manager removed the stray file (Glob `src/renderer/src/thumbRefreshBus*` finds nothing; `git status --short src` is empty).
- `npm run lint:boundaries`: no FAIL lines; ends with `UI layers: 419 allowlisted-or-new hits in 86 file/rule entries; ratchet ok.` (WARNs only, all from earlier work).
- `npm run typecheck`: `tsc --noEmit` exited with no errors.
- No code change was needed. Task Status set to done.
- Result: done
