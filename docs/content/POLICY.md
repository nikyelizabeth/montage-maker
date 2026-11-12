# Factory / starter content licence policy (DAW-GAP-SL1)

**Status:** normative for tooling. No starter WAV packs ship until every file under the content root passes `npm run content:manifest-check`.  
**Authority:** [planning/design/DAW-GAPS.md](../../planning/design/DAW-GAPS.md) §3 (Starter sound + preset library); owner brief §5 (`planning/replan/briefs/FACTORY-INSTRUMENT-LIBRARY-BRIEF-2026-11-10.md`); manager 2026-11-10 (CC0 / PD / own / CC-BY with attribution).  
**Schema:** [manifest.schema.json](./manifest.schema.json). **Allowlist ids:** [licence-allowlist.json](./licence-allowlist.json).  
**Check:** `npm run content:manifest-check` (`scripts/content/manifest-check.mjs`).  
**Related:** npm SBOM gate (`npm run sbom -- --check`); optional pack contracts in [spec/SOUND-PACKS.md](../spec/SOUND-PACKS.md). Credits / CC BY UI is FIL-ATTRIB-1 (after this schema).

This is **not** legal advice. It is the engineering fail-closed gate for content that may enter Mirage builds.

---

## 1. Content root

Default production root (when binary content exists): `content/factory/`.

Until SL3 / pack tasks add files, the root may be absent or empty. The check then succeeds with zero media files (manifest may be omitted). Fixtures under `test/fixtures/content-manifest/` exercise pass and fail paths.

Every **media** file under the root (and nested folders) must appear in `manifest.json` at the root, with a matching SHA-256. Manifest-only sidecar names (`manifest.json`, `NOTICE`, `NOTICE.txt`, `LICENSE`, `LICENSE.txt`, `*.license.txt`) are excluded from the “must be listed” walk.

---

## 2. Allowlist (licenceId)

Only these `licenceId` values may receive `approvalStatus: "approved"` for production:

| licenceId | Meaning | Attribution |
|---|---|---|
| `OWN` | Created by Montage Mirage (recorded, programmed, or synthesized with our instruments) | Product notices as needed |
| `CC0-1.0` | Creative Commons Zero 1.0 | None required |
| `PD` | Public domain with **credible provenance** (source URL + publisher/creator filled) | None required |
| `CC-BY-4.0` | Creative Commons Attribution 4.0 | Required — credits / notices must show author, title, licence link, modifications |
| `CC-BY-3.0` | Creative Commons Attribution 3.0 | Same as CC-BY-4.0 |

Unknown `licenceId` ⇒ **deny** (fail closed). Adding an id requires updating `licence-allowlist.json`, this policy, and a review note in the content compliance index.

---

## 3. Deny (always blocked)

| Pattern | Why |
|---|---|
| Non-commercial (`NC`, `CC-BY-NC*`) | Incompatible with proprietary Mirage distribution |
| NoDerivatives (`ND`, `CC-BY-ND*`) | Blocks needed trim/resample/convert/loop |
| “Royalty-free / personal use only” | Not redistributable as a sample library |
| Licences prohibiting sample-library redistribution | Brief §5 blocked |
| Scraped packs / unclear marketplace dumps | Missing provenance |
| Ambiguous rights / missing provenance fields | Cannot verify |
| `approvalStatus` other than `approved` in a production check | Packaging gate |

---

## 4. Per-file fields (brief §5)

Normative JSON Schema: [manifest.schema.json](./manifest.schema.json). Summary:

| Field | Required | Notes |
|---|---|---|
| `path` | yes | Relative POSIX path under content root |
| `sha256` | yes | 64 lowercase hex of file bytes |
| `originalFilename` | yes | Upstream name if different |
| `source` | yes | Short origin label |
| `originalUrl` | yes | Canonical URL (or `own://montage-mirage/...` for OWN) |
| `publisher` | yes | |
| `creator` | yes | |
| `library` | yes | Exact library name |
| `libraryVersion` | yes | Exact release / version string |
| `licenceId` | yes | Must be on allowlist |
| `licenceName` | yes | Human licence name + version |
| `licenceUrl` | yes | Canonical licence text URL |
| `licenceText` | yes | Preserved licence text (or excerpt + pointer) |
| `attribution` | yes | Required credit string (may be `""` for CC0/PD/OWN when none needed) |
| `notices` | yes | Extra notices (array of strings; may be `[]`) |
| `modifications` | yes | Array: `trim` / `resample` / `convert` / `loop` / `none` / free text |
| `destination` | yes | Instrument / preset id or `""` if library-only |
| `approvalStatus` | yes | `approved` \| `pending` \| `rejected` |
| `recordedAt` | yes | ISO-8601 date the entry was recorded |

Synthesis presets (JSON) that ship as factory content use the same fields; put reproducible parameters in `notices` or a sibling documented by a later preset task.

---

## 5. Examples

### Allow — own synthesis one-shot

```json
{
  "path": "drums/kick-own.wav",
  "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "originalFilename": "kick-own.wav",
  "source": "Montage Mirage factory synthesis",
  "originalUrl": "own://montage-mirage/factory/drums/kick-own",
  "publisher": "Montage Mirage",
  "creator": "Montage Mirage",
  "library": "Mirage Factory Kit",
  "libraryVersion": "0.0.0-dev",
  "licenceId": "OWN",
  "licenceName": "Montage Mirage original work",
  "licenceUrl": "own://montage-mirage/licence/own",
  "licenceText": "Original work of Montage Mirage. All rights reserved; redistributed only as part of Montage Mirage.",
  "attribution": "",
  "notices": [],
  "modifications": ["none"],
  "destination": "kit.factory.kick",
  "approvalStatus": "approved",
  "recordedAt": "2026-11-10"
}
```

### Allow — CC0 with provenance

```json
{
  "path": "oneshots/click-cc0.wav",
  "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "originalFilename": "click.wav",
  "source": "Example CC0 corpus",
  "originalUrl": "https://example.invalid/cc0/click.wav",
  "publisher": "Example PD Publisher",
  "creator": "A. Creator",
  "library": "Example CC0 One-shots",
  "libraryVersion": "1.0.0",
  "licenceId": "CC0-1.0",
  "licenceName": "CC0 1.0 Universal",
  "licenceUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
  "licenceText": "CC0 1.0 Universal — see licenceUrl.",
  "attribution": "",
  "notices": [],
  "modifications": ["convert"],
  "destination": "",
  "approvalStatus": "approved",
  "recordedAt": "2026-11-10"
}
```

### Deny — personal-use / unclear marketplace (must not ship)

```json
{
  "path": "scraped/pad-rf.wav",
  "licenceId": "ROYALTY-FREE-PERSONAL",
  "approvalStatus": "approved"
}
```

`ROYALTY-FREE-PERSONAL` is **not** on the allowlist → `content:manifest-check` exits 1 (`unknown-licence`).

### Deny — CC-BY-NC (non-commercial)

```json
{
  "path": "pads/warm-nc.wav",
  "licenceId": "CC-BY-NC-4.0",
  "approvalStatus": "approved"
}
```

Unknown / NC id → fail closed. Do not add NC/ND ids to the allowlist.

---

## 6. Production packaging rule

`npm run content:manifest-check -- --root content/factory --require-approved` (default for CI when the root exists):

1. Every media file is listed; every listed path exists.  
2. SHA-256 matches.  
3. `licenceId` ∈ allowlist.  
4. `approvalStatus === "approved"`.  
5. Required provenance fields non-empty (schema).  

Unapproved or pending entries must not enter production builds.
