# G1: Studio framework contracts (manager decision needed)

Status: **APPROVED by manager 2026-11-09 02:55 PT** — D1(b), D2(a), D3(a), D4(a), D5(a), D6(a), D7(a), D8(a) exactly as recommended. Queued B0 (3501), B1 (3502), B2 (3503 + 3503a review) for 1.6.10; G2 review is the manager after 3503a. Superseded gated tasks z2/z4/z5/z6/z7 stay in queue-gated as reference for B3. Previously: The owner delegated gate approvals to the manager on 2026-11-08 17:49 PT. The 1.6.9 release does not depend on this decision.
Prepared by claude-opus on 2026-11-09 (task ARCH-AUDIT-studio-infrastructure).
Evidence:
- `planning/reports/arch/AUDIT-STUDIOS-2026-11.md`
- `planning/adr/ADR-001-studio-framework-contracts.md` (PROPOSED)
- perf baseline `planning/app/shots/arch-perf-baseline.json`

Approving G1 lets B1 (contracts as types, `panelRegistry` live, framework harness) and B2 (vertical slice) be queued for 1.6.10. It approves no migration of Video or Music: that is G2. It approves no timeline switch: that is G3. It approves no saved-format change: that is G4.

## Decisions

| # | Decision | Options | Recommendation |
|---|---|---|---|
| D1 | Contract set for B1 | (a) Full ADR §3 incl. media/preview/importer/exporter registries; (b) **minimal**: envelope + `StudioDescriptor` + `LayoutTemplate`/`WorkspaceLayout`/`LayoutPersistence` + `PanelRegistration` + `StudioBarSlots` + `TimeAxis`/`AxisStore`; media/preview/importer/exporter as types only, no runtime registry yet; (c) defer all | **(b)**. Building what the slice uses avoids another unused registry like `panelRegistry` today. The other types are reviewed now and wired when a studio needs them |
| D2 | Vertical slice area | (a) **Music Video bar + panel docking**; (b) Music Studio layout onto regions; (c) Video bar | **(a)**. It already mixes both studios' parts and has the ad-hoc `combinedAxis` to generalise. It needs no saved-format change. (b) needs G4 because Music layout lives in `localStorage` |
| D3 | `panelRegistry` | (a) **Make it the live source** for `AdvancedView`/`ViewApp`/`popOut` in B1 with a parity test; (b) delete it; (c) leave it | **(a)**. Same `popOut()` results per panel id. `VIEW_READY` becomes the `popOut: 'view-ready'` field |
| D4 | Layout persistence during B1–B2 | (a) **Adapter over today's `UiPrefs` shape, no format change**; (b) new versioned layout format now | **(a)**. The versioned format and the Music `localStorage` import come at B3b under G4 |
| D5 | Engine/UI separation for Music | (a) **B3b** moves device/graph/record/MIDI-poll/meter IPC from components into `store/` models; (b) now; (c) never | **(a)**. Until then, new Music UI already follows `docs/ARCHITECTURE-UI.md` (IPC in `store/`). The `lint:boundaries` ratchet counts the moves down |
| D6 | Perf gate for the framework | (a) **Budgets vs this baseline on one machine**: switch p50 ≤ +10%, scroll fps ≥ −5%, heap ≤ +10%, FCP ≤ +10%, 5 cold-start runs; (b) absolute targets | **(a)**. The Video timeline's 26 fps at high zoom is pre-existing and a B4 candidate, not a slice target |
| D7 | Shortcut safety | (a) **B0 adds a shortcut snapshot test before any framework code**; Command Search Ctrl K vs Mod+Shift+P discrepancy handled as its own G4 item; (b) fix inside the slice | **(a)**. A shortcut change is G4 by rule and must not ride along with the slice |
| D8 | Plugin points | (a) **None now; envelope reserves `permissions`/`lifecycle`**; (b) define a plugin API | **(a)**. No speculative abstraction. A plugin host needs its own gate and licensing review |

## Recommended outcome
**Approve G1 with D1(b), D2(a), D3(a), D4(a), D5(a), D6(a), D7(a), D8(a).**

Then queue, in order:
1. B0 (safety prerequisites, 2–3 h);
2. B1 (6–8 h);
3. B2 (8–12 h);
4. a G2 review.

All of these are for 1.6.10, in `planning/queue-gated/` until the manager moves them. Active Music Studio feature work is not blocked.

## Not decided here (later gates)
| Gate | Covers |
|---|---|
| G2 | Migrating Video (B3a) and Music (B3b) |
| G3 | Each studio switching to timeline/asset-browser primitives (B4) |
| G4 | The versioned layout format plus Music `localStorage` import, the Ctrl K shortcut fix, and any project or preset format change |
