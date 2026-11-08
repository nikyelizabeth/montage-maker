# UX-audit-and-feature-inventory: report

Agent: Claude
Result: done
Release: 1.6.8. No visual or behaviour changes; added read-only tooling and reports.

## What was produced
- `npm run ui:inventory` (scripts/ui-audit/inventory.ts) -> `planning/reports/UI-FEATURE-INVENTORY.md`, `test/fixtures/ui-feature-inventory.json`. Output: `{"commands":163,"menuEntries":102,"withShortcut":80,"localShortcuts":78,"commandSearchOnly":67,"dynamicMenus":2,"keyConflictsSameScope":6}` and "inventory complete: no missing menu items or shortcuts" (exit 0; exits 1 and lists anything missing).
- `npm run ui:audit` (scripts/ui-audit/audit.ts): counts used in `planning/reports/UI-AUDIT.md` (component audit, organization audit, responsive sweep).
- `planning/app/checks/ux-audit-responsive.mjs`: 9 size/scale configurations x 7 surfaces, screenshots `planning/app/shots/uxa-*`.
- `npm run typecheck`: clean (no output errors).

## Key findings
1. 1067 buttons, 207 selects, 59 dialogs, no shared Button/Dialog/Select/Toggle/Tabs/Tooltip; `docs/design-system/` does not exist.
2. Only 26 colour custom properties; no spacing/radius/type/elevation tokens; 2318 raw px in styles.css, 261 raw colours, 171 inline styles.
3. 67 of 163 commands have no menu entry (49 `player.*`, music transport and `piano.*`, section and browser commands). No Music, Player or Browser menu.
4. No menu deeper than 2 levels. Six keys shared by an editor and a Player command rely on per-window id lists (add a registry test).
5. Responsive sweep: 0 clipped or off-window controls in 9 configurations; small targets (17 to 20 px) in Montage (worst at 150% scale: 15 to 16) and Convert (6).

## Priorities for follow-up tasks
- 3435f2/f3 (design system and tokens): create `docs/design-system/`, add spacing/radius/type/elevation/motion tokens and a minimum control size (24 px); build shared Button, Dialog, Select, Switch (`role=switch`), Slider, Tabs, Tooltip first; migrate the 5 tab strips and 4 menu/popup components.
- 3435g* (studio reorganization): add Music, Player and Browser menus and split Security as proposed in UI-AUDIT section 2; register the section/browser commands in the menu model; nothing removed.
- 3435h* (QA): make this sweep the base of `qa:ui`, extend to Music/Combined, loaded projects, dialogs, 200% scale and multi-monitor; keep the inventory JSON as the "no lost feature" gate.

## Deviations and limits
- The sweep used an empty project in the video studio only; dense layouts, dialogs and music studios are untested (listed in UI-AUDIT).
- CSS-state and component counts are regex-based and approximate.
- Live/Capture/Image/Documents studios do not exist in code yet; nothing to inventory.
- Follow-up queue file not needed: all five checkpoints done; the priorities above belong to the already queued 3435f2/f3/g*/h* tasks.
