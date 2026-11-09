# UX-AUDIT-organisation-map-and-usability: report
Agent: claude-opus
Result: done
Date: 2026-11-09 · Release 1.6.9 · Lane A

Journey status: unchanged. This was an audit, with no visible product change. qa:ui pr: 0 fails.

## What and why
This task follows the owner's UX philosophy (2026-11-08): audit first, no rewrite.

1. **Organisation map** (commit 2686f13d).
   - `src/shared/commandOrganisation.ts` is a typed data table next to the registry. It holds the owner, the recommended tier per studio or page, and the on-screen surfaces (label, registry or direct call, hand-written shortcut text).
   - `npm run ui:inventory` (scripts/ui-audit/inventory.ts) gained these columns: owner, tiers, availableIn, primaryLocation, secondaryAccess, screenLabels, surfaces, permission. Its original columns are unchanged.
   - It also generates `planning/design/UX-ORGANISATION-MAP.md`, with readable tables for Video, Music, Music Video, Home, Library, Browser, Player, Settings/Security and Shared systems, plus generated cross-checks.
   - Fixture `test/fixtures/ui-feature-inventory.json` regenerated. docs/MAP.md regenerated.
2. **Real-screen pass** (commit 0a025304).
   - Script: `planning/app/checks/ux-audit-shots.mjs`, run on the built app at 1366×768 and 1920×1080, dark Mirage theme.
   - 44 screenshots, every one opened and looked at, plus DOM facts JSON.
3. **Findings and proposals** (commit ad740cc9).
   - `planning/reports/ux/UX-AUDIT-2026-11.md`: 25 findings ranked by severity × impact, with evidence, a reference-app comparison, 15 ready-to-queue Flexible task stubs and a not-verified list.
   - `planning/design/OWNER-PROPOSALS.md`: three owner proposals.
     - OP-1: Ctrl K opens Command Search.
     - OP-2: Player opens as a real page.
     - OP-3: the old product name in default output folders.

## Top findings
| # | Finding | Evidence |
|---|---|---|
| F1 | Ctrl K is advertised five times but does not open Command Search; Ctrl+Shift+P does | DOM check at both sizes |
| F2 | Music Video bar at 1366: "Export video" is clipped, and the AI button and Quick/Advanced switch are off-screen | `headerLayout` has no widths for the combined transport or the Export button |
| F3 | Duplicate Export controls; three studios use three export patterns | Shots, Header.tsx |
| F4 | Two video transports visible at once | Shots |
| F5 | Two edit toolbars (Split, Blade, Remove) with two implementations | Shots, code |
| F6 | No visible "Add audio" in Music, although the hint tells users to use it | Shots, map |
| F7 | Music's Edit menu holds no music editing commands | DOM menu dump |
| F8 | Commands offered in a studio that does not own them | Map |
| F9 | Undo/Redo shown on non-editing pages and missing from the editor bars | DOM bars |

## Touched modules and contracts
- `src/shared`: new pure data module. No I/O, React or Electron, which matches the src/shared/README dependency rules.
- `scripts/ui-audit`: added columns only.
- `test/uiReachability.test.ts`: 2 new tests.
- Planning docs.
- No renderer, main, native, project format or baseline changes.

## Tests and checks (real output)
- **`npm run typecheck`:** clean.
- **Targeted tests** (`node --import ./test/ts-hooks.mjs --test test/uiReachability.test.ts test/inspector.test.ts`): `tests 23 | pass 23 | fail 0`.
- **`npm run ui:inventory`:** `{"commands":188,"menuEntries":156,"withShortcut":90,"localShortcuts":81,"commandSearchOnly":33,"dynamicMenus":2,"keyConflictsSameScope":6}` and "inventory complete: no missing menu items or shortcuts".
- **`npm run build`:** ok.
- **Harness:** `node planning/app/checks/ux-audit-shots.mjs 1366x768` and `… 1920x1080` both finished with error null and all 23 stops.
- **qa:ui pr** (`npm run qa:ui`, background, waited with wait-qa-ui.mjs): `Result: PASS (no critical/high failure) Checks: 730 | pass 725 | fail 0 | untested 5 | blocking 0`. This matches the previous run (dca6f428), so no visual diff. No baseline is dirty afterwards.
- **`npm test`:** `tests 3021 | pass 3019 | fail 1 | skipped 1`. The one failure is pre-existing and unrelated:

  ```
  test\polySynthNative.test.ts:20 unexposed JUCE synth DSP … AssertionError: native test binary is stale: run npm run build:native
  ```

  It is the native-binary mtime guard already recorded in dca6f428. This task touched nothing in `native/`.

## In-app shots
`planning/app/shots/ux-audit-1366x768-*.png` and `ux-audit-1920x1080-*.png` (22 each), with the DOM facts in `ux-audit-<size>.json`.

Not verified:
- **Timeline context menu:** the synthetic right-click did not open it.
- **Real Tab focus walk.**
- **Browser page content:** blank in the isolated run.
- **Light/contrast themes and other scales:** not part of this task.

## Deviations
- **Files outside the Owns line.** `src/shared/commandOrganisation.ts`, `test/uiReachability.test.ts` and `docs/MAP.md` are not on it.
  - The goal itself asks for "a small typed table next to the registry". The test file is the inventory fixture test the Platform fit section names. MAP regeneration is a standing rule.
- **Pre-existing dirty files left alone.** They were not committed: `planning/app/shots/*` (older shots), `planning/app/checks/lib/fresh.mjs`, `qa-ui-harness.mjs`, `ux-estimate-ai-shots.mjs`, CURRENT-RULES.md, MANAGER-DECISIONS/G1, ADR-001, and others.
- **No follow-up queue file.** The task's scope is complete. The Flexible stubs are for the manager to queue with the Platform fit section (task step 4), and OP-1 also needs the G4 gate.
- **No UI review task.** There was no visible UI change.

## Commits
2686f13d, 0a025304, ad740cc9, and this report commit.
