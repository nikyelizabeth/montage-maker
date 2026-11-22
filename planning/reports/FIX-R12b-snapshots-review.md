# FIX-R12b-snapshots-review: mixer Snapshots menu fixes from UIREVIEW-R12b-snapshots

Agent: claude-opus
Result: done

## Journey status
Music Studio mixing journey unchanged and passing: save, compare, recall (export after recall = baseline exactly, L -15.0519 / R -15.0517 dBFS), one-step undo, mix A/B, template save/apply all PASS in the harness at 1366x768 and 1440x900.

## What / why
Touched modules: renderer music mixer UI (`src/renderer/src/components/music/snapshotPanel.tsx`), `.mixsnap*` rules in `src/renderer/src/styles.css`, the harness check, the help image. DetailsMenu (shared placement) NOT changed (manager decision: snapshot-only).

1. **Height follows the room** (cp1): new `fitRoom` ref on the panel's scroll area. Before DetailsMenu measures the panel (child refs run before its layout effect; the resize listener is added first, so it also runs first on resize), it sets the scroll area's max-height to the room between the opener and the status strip (`[data-status-strip]`), or between the studio bar and the opener when below is under 160 px and above is larger, capped at 70vh, divided by the root UI-scale zoom. The panel therefore fits below and never flips over the menu row / top bar, and never runs into the status strip.
2. **Rows on one line** (cp2): `scrollbar-gutter: stable` on `.mixsnap` (the gutter is part of the panel width), and list rows `flex-wrap: nowrap` with buttons `flex: none` (the snapshot name gives way with an ellipsis).
3. **S2** (cp3): when opening below, the panel drops by the gap between the opener bottom and the mixer header bottom (`margin-top`, measured, so a header that grows again stays covered). panelTop 460 = headerBottom 460 at both sizes.
4. **"Mix" label** (cp4): "Mix" (and the selected-strip name before its A/B) use the shared `ui-label` style, the same as "Name"; `cursor: default` since they are not form labels.
5. Re-shot 7 themes x 2 sizes (+ many, tab). Help image `docs/help/music/images/mixer-snapshots.png` refreshed from `mixer-snapshots-light-1366x768.png` because the "Mix" label changed in the default shot (alt text still accurate).

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/mixerSnapshot.test.ts test/mixerSnapshotTemplates.test.ts`: tests 20, pass 20, fail 0.
- Full `npm test`: tests 6887, pass 6875, fail 0, cancelled 0, skipped 12.
- `npm run build`: built (electron-vite, no errors).
- `npm run docs:map:check`: stale before (inventory hash) -> `npm run docs:map` regenerated (1 line).
- Harness `planning/hw.ps1 check planning/app/checks/mixer-snapshots.mjs 1366x768`: **passAll** (27/27). 1440x900: **passAll** (27/27). New checks:
  - `C1 8-snapshot panel stays between the studio bar and the status strip`: 1366 panel 460..744, statusTop 748, barBottom 72 (Activity list open, opener top 426); 1440 panel 460..876, statusTop 880.
  - `C2 scrolling panel: every snapshot/template row and the Name row on one line (every theme)`: 10 rows, scrolls, bad [] in all 7 themes at both sizes.
  - `S2`: panelTop 460 / headerBottom 460 (both sizes).
  - `8 snapshots ... scrolls inside 70vh`: max 283 px (1366) / 415 px (1440).

## Shots read (Read tool) and difference table
Read: `planning/app/shots/mixer-snapshots-many-light-1366x768.png`, `mixer-snapshots-many-hc-1366x768.png`, `mixer-snapshots-many-mirage-1440x900.png`, `mixer-snapshots-light-1366x768.png`, old/new `docs/help/music/images/mixer-snapshots.png`.

| element | review finding | now | status |
|---|---|---|---|
| 8 snapshots, 1366x768 (Activity open) | flipped above, covered menu row + top bar | opens below the mixer header (y 460), scrolls, ends at 744 above the status strip (748); menu row/top bar visible | fixed |
| 8 snapshots, 1440x900 | ran through the status bar | ends at 876, status strip (880) text readable | fixed |
| rows with scrollbar | "Remove" / "Save as template" wrapped | every row one line, scrollbar in a reserved gutter (all 7 themes, harness C2) | fixed |
| S2 panel top vs header | 458 vs 460 | 460 vs 460 | fixed |
| "Mix" label | smaller/muted | same `ui-label` style as "Name" | fixed |
| tooltip "Keep this mix as B and switch to mix A" in the 1366 many-shots | (not a finding) | hover tooltip from the harness pointer sits over the Name label in the shot; inside the window, transient | ok |

## Commits
See CODEX-LOG line / Output in CODEX-TASK.md.

## Follow-ups
None. Review `planning/queue/3712f1b-UIREVIEW-R12b-snapshots-fix.md` is already queued (last review round).

## Deviations
- `docs/MAP.md` regenerated (outside Owns) because the map check is mandatory after source changes; only the inventory hash line changed.
- Known edge (not reachable at the tested sizes): if below room is < 160 px and above is larger, the scroll area is sized for above; DetailsMenu may still place it below when the window room below is larger, then it can overlap the status strip by up to its height. Kept snapshot-only per the manager decision (no DetailsMenu change).

## Manager: note
Dirty tree on entry (docs/HEALTH.md, planning/CODEX-TASK.md, many planning/app/checks/*.mjs and planning/app/shots/*, deleted planning/ALERT-A-stray-renderer-music-folder.md) is not from this task and was not committed, except the mixer-snapshots shots/json this task regenerated.
