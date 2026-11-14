# src/shared/maint — Maintenance centre contracts

Pure types and helpers for the in-app Maintenance centre (Settings → Maintenance when wired). Not the developer CLI under `scripts/maintenance/`.

## Public surface

- `index.ts` — repair catalogue, confirm gate, MAINT report parse, own-temp prune planner, section id constants.

## Rules

- No Electron, Node I/O, or React.
- Every repair action requires an explicit confirm flag; callers must not bypass `authorizeRepair`.
- Temp prune only ever plans folders matching `MAINT_OWN_TEMP_PREFIXES` (same allowlist spirit as `scripts/maintenance/lib.mjs`).
- Protected media, keys, profiles and user projects are never repair targets.
