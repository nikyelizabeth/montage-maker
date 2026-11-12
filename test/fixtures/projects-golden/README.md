# Golden project corpus (FC1)

Synthetic on-disk project JSON for Foundations Stage 1 compatibility. **Never** copy the owner's real projects here — fixtures are built by hand / from `normalizeProject` shapes in temp dirs.

| File | `version` | Shape | Notes |
|---|---|---|---|
| `v1-legacy-session.json` | 1 | media + render, no `arrangement` | Oldest still-supported load path (legacy session / pre-arrangement) |
| `v2-legacy-session.json` | 2 | media + render, no `arrangement` | Pre-arrangement save shape |
| `v3-with-arrangement.json` | 3 | media + stored `arrangement` (clip `filter`) | Upgrades effects into v4 scopes on load |
| `v4-current.json` | 4 | current `PROJECT_VERSION` | Baseline round-trip |
| `v4-unknown-music.json` | 4 | current + music section with unknown keys | Preserve-unknown (music opaque / forward fields) |

Current writer: `PROJECT_VERSION = 4` (`src/shared/montage/migrate.ts`). Newer-than-known → read-only (`newerFileReason`). Legacy (`version < 4`) → backup before overwrite on save (`isLegacyProject` + `backupProjectFile`).
