# Content licence compliance index (DAW-GAP-SL1)

Companion to the npm dependency inventory in [docs/DEPENDENCIES.md](../DEPENDENCIES.md) and the supply-chain policy in [docs/policies/dependencies.md](../policies/dependencies.md). This index covers **factory / starter media and preset content**, not npm packages.

| Gate | Command | What it fails on |
|---|---|---|
| Content licence manifest | `npm run content:manifest-check` | Unknown `licenceId`, hash mismatch, orphan file under root, missing listed path, schema/provenance gaps; with `--require-approved`, non-`approved` entries |
| npm SBOM licence | `npm run sbom -- --check` | Unreviewed GPL/AGPL/unknown **production npm** licences |

## Documents

| Doc | Role |
|---|---|
| [POLICY.md](./POLICY.md) | Allow / deny policy, examples, content root |
| [licence-allowlist.json](./licence-allowlist.json) | Machine-readable `licenceId` allowlist |
| [manifest.schema.json](./manifest.schema.json) | Per-file manifest JSON Schema (brief §5 fields) |
| [planning/design/DAW-GAPS.md](../../planning/design/DAW-GAPS.md) §3 | Product gap + licensing-first binding text |
| [docs/spec/SOUND-PACKS.md](../spec/SOUND-PACKS.md) | Optional pack contracts (reuse SL1 `licenceId`) |

## Default content root

`content/factory/` (created by later SL3 / pack tasks). Absent or empty root ⇒ check OK (no media to gate).

## DEPENDENCIES.md pointer (proposed one-liner)

Owns for this task is `docs/content` only. Suggested addition under DEPENDENCIES inventory / gates (for the lane that next edits that file):

> Factory/starter **content** licences: `docs/content/` + `npm run content:manifest-check` (DAW-GAP-SL1). Separate from npm SBOM.

## No purchase

Agents must not purchase libraries, sign marketplace agreements, or download from unclear mirrors. Research-only sources stay out of `content/factory/` until approved and manifested.
