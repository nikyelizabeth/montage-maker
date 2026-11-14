# Design-system catalogue inventory (UX-2 / UX-12)

Status: 2026-11-14 (R14-ux-catalogue, lane B inventory/docs slice). This folder is the **written catalogue** that pairs with the living gallery and the hard-code / one-off control ratchets. It does not replace `README.md` (rules) or `PATTERNS.md` (pattern → file map); it indexes what ships today and where growth is blocked.

## Acceptance map

| Requirement | Where it lives | Status |
|---|---|---|
| Shared React controls + tokens (UX-2) | `src/renderer/src/ui/` + `src/shared/designTokens.ts` → `ui/tokens.css` | Shipped; see [components.md](components.md) |
| Living catalogue page (dev / harness) | `ui/Gallery.tsx` via `MM_TEST_HOOKS=1` + `MM_TEST_GALLERY=ui` (`?view=ui-gallery`); never packaged | Shipped; harness `planning/app/checks/ui-gallery.mjs` |
| Visual identity with the catalogue (UX-12) | Icons, type, space, motion, studio accents documented beside components | Documented in [visual-identity.md](visual-identity.md) |
| New hard-coded colours / sizes ratchet | `npm run design:check` + `scripts/design-check-allowlist.json`; library CSS also linted in `test/uiLibrary.test.ts` | Shipped (whole-tree per-file allowlist) |
| New one-off native controls ratchet | `npm run qa:ui` static stage + `scripts/qa-ui/control-allowlist.json` | Shipped (whole-tree per-file allowlist) |
| Changed-file-scoped ratchet (like PQ-3 `lint:i18n`) | Not implemented for colours/controls yet | Gap recorded in [ratchet.md](ratchet.md) |

## How to use this inventory

1. Before adding a control: check [components.md](components.md). Missing → add to `ui/` + `test/uiLibrary.test.ts` + gallery, then use it.
2. Before hard-coding colour/size: use tokens from [visual-identity.md](visual-identity.md) / `README.md` Tokens table.
3. Before merging UI: run `npm run design:check` and the qa:ui static stages (or full `npm run qa:ui` at release). See [ratchet.md](ratchet.md).
4. Pattern ownership and studio specialisation rules stay in `PATTERNS.md` and `extending.md`.

## Related

- Authoring rules: [../README.md](../README.md)
- Pattern → source map: [../PATTERNS.md](../PATTERNS.md)
- Registries (commands, toolbars, panels): [../extending.md](../extending.md)
- Feature / command inventory (different domain): `npm run ui:inventory` → `planning/reports/UI-FEATURE-INVENTORY.md`
- Report: `planning/reports/R14-ux-catalogue.md`
