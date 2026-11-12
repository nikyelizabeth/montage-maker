# Sound Library Manager — optional pack contracts

**Status:** contract (FIL-PACKS-1). No cloud marketplace.  
**Depends (licence fields):** DAW-GAP-SL1 / `3489e` content-licence allowlist (queued; this doc aligns field names so types can land after SL1 merges).  
**Related:** DAW-D13c2 local `pack.json` indexing (`src/main/library/samplePacks.ts`) — browse-only; this manager **installs** versioned optional content.  
**Owner policy:** factory ≤250 MB compressed (up to 500 MB measured); larger libraries as independently versioned optional packs; factory usable with **zero** packs installed.

---

## 1. Purpose

Define install / update / verify / remove contracts for **optional sound packs** so private builds can host large multisample sets without growing the app installer, without a CDN/cloud platform, and without weakening path, download, or licence boundaries in [SECURITY.md](../SECURITY.md).

Out of scope for this contract (later tasks): shipping binary pack payloads in git, purchase flows, marketplace UI, sampler zone-limit changes, credits-screen CC BY wiring (FIL-ATTRIB-1).

---

## 2. Concepts

| Term | Meaning |
|---|---|
| **Factory library** | Content shipped with the app under the SL1 licence manifest. Always available offline. Never depends on optional packs. |
| **Optional pack** | Independently versioned archive + catalogue entry the user may install into a **sound library root**. |
| **Sound library root** | User-chosen absolute folder (default: under the profile user-data tree, sibling of Library media — never inside an encrypted Library area). All installed packs live under `<root>/packs/<packId>/`. |
| **Catalogue pin** | Compiled-in (or signed update-channel) metadata: pack id, version, size, sha256, HTTPS URL(s), licence summary. An unpinned pack **cannot** be installed. |
| **Pack archive** | Single downloadable file (preferred: `.zip`) whose entry list is verified before extract. |
| **Installed pack** | Verified extract under the library root plus a local `mirage-pack.json` state file. |

Pack roadmap (private builds order): `PACK-PIANO` → `PACK-ORCHESTRA` → `PACK-BASS-GUITAR` → `PACK-DRUMS` → `PACK-FX` → `PACK-WORLD`.

---

## 3. Relationship to existing systems

### 3.1 DAW-D13c2 `pack.json` (index only)

Existing Sample Browser indexing reads **only** `<folder>/pack.json` (`name`, optional `licence`, `files[{path,size}]`), refuses unsafe paths, never downloads or extracts. After a Mirage pack is installed, the install tree **may** also contain a D13-compatible `pack.json` so the browser can index it without a second format. The manager's authoritative install record is `mirage-pack.json` (below). Do not overload D13's reader with download/version fields.

### 3.2 DAW-GAP-SL1 / `3489e` (licence allowlist)

Every **file** inside an optional pack that can reach the factory/content pipeline must carry the same provenance fields SL1 requires (brief §5 / queue-b `3489e`):

- source + original URL  
- publisher + creator  
- exact library + release version  
- licence name + version, licence URL + preserved licence text  
- required attribution / notices  
- original filename, content hash (sha256), modifications  
- destination instrument/preset (when applicable)  
- approval status ∈ allowlist  

Until SL1 merges, this contract still defines pack-level + per-file shapes; CI/`content:manifest-check` wiring is SL1's job. Pack install **refuses** any file whose `licenceId` is not on the allowlist once that enum exists (fail closed: unknown = deny).

### 3.3 Downloadable models pattern (SECURITY.md)

Reuse the **models** download safety model, not Browser extract:

- HTTPS only, exact host allowlist, every redirect hop re-checked.  
- Install only when **size and SHA-256** match the pin.  
- App lock / decoy → cancel in-flight pack jobs; channels return neutral answers while locked/decoy.  
- Progress events to the editor window only.

Do **not** route pack downloads through Browser extraction or the extract proxy cookie jar; packs are not page captures.

---

## 4. Catalogue pin schema (compiled-in)

Machine-readable catalogue (TypeScript types land in a follow-up; normative JSON shape):

```json
{
  "schemaVersion": 1,
  "packs": [
    {
      "id": "PACK-PIANO",
      "displayName": "Piano & Keys",
      "version": "1.0.0",
      "semver": "1.0.0",
      "bytes": 524288000,
      "sha256": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      "urls": [
        "https://github.com/nikyelizabeth/montage-maker-releases/releases/download/pack-piano-1.0.0/PACK-PIANO-1.0.0.zip"
      ],
      "hostsAllowlist": ["github.com", "objects.githubusercontent.com"],
      "licenceId": "CC0-1.0",
      "licenceSummary": "CC0 1.0 — see pack NOTICE",
      "requiresAttribution": false,
      "minAppVersion": "0.0.0",
      "featureFlag": "soundPacks",
      "tags": ["piano", "keys"],
      "fileCountHint": 1200
    }
  ]
}
```

**Rules**

| Field | Constraint |
|---|---|
| `id` | `PACK-[A-Z0-9-]+`, stable across versions |
| `version` / `semver` | Independent of app installer version |
| `sha256` | 64 lowercase hex; empty/missing → **not installable** |
| `bytes` | Exact archive size; mismatch → refuse |
| `urls` | One or more HTTPS URLs; tried in order; each host must appear in `hostsAllowlist` |
| `licenceId` | Must be on SL1 allowlist when SL1 exists |
| `requiresAttribution` | If true, install refused until FIL-ATTRIB-1 credits capability flag is on |
| `featureFlag` | Default `soundPacks`; UI/commands dark when flag off |

Hosting modes (both allowed):

1. **Private release assets** on the private releases repo (preferred for Mirage-curated packs).  
2. **Pinned upstream URLs** (e.g. Versilian / GitHub Releases) with frozen version + sha256 — never “latest”.

No unsigned catalogue fetch from a mutable index. Catalogue updates ship with the app or a signed update channel later; not a live marketplace API.

---

## 5. Installed pack layout and `mirage-pack.json`

```
<soundLibraryRoot>/
  library.json                 # root record: schemaVersion, rootPath, packs[]
  packs/
    PACK-PIANO/
      mirage-pack.json         # install state + verified pin echo
      NOTICE                   # preserved licence / attribution text
      pack.json                # optional D13 index mirror
      files/...                # extracted audio / SFZ / presets
  staging/
    PACK-PIANO/
      PACK-PIANO-1.0.0.zip.part
      PACK-PIANO-1.0.0.zip     # complete download awaiting verify
```

### 5.1 `mirage-pack.json` (local state)

```json
{
  "schemaVersion": 1,
  "id": "PACK-PIANO",
  "version": "1.0.0",
  "installedAt": "2026-11-10T12:00:00.000Z",
  "archiveSha256": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  "archiveBytes": 524288000,
  "state": "installed",
  "sourceUrlHost": "github.com",
  "files": [
    {
      "path": "files/piano/C4.flac",
      "size": 123456,
      "sha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "licenceId": "CC0-1.0",
      "sourceUrl": "https://example.invalid/orig",
      "publisher": "Example",
      "creator": "Example",
      "libraryName": "Example Piano",
      "libraryVersion": "1.0",
      "licenceName": "CC0",
      "licenceVersion": "1.0",
      "licenceUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
      "attribution": "",
      "originalFilename": "C4.wav",
      "modifications": ["convert:flac"],
      "destination": "instruments/piano",
      "approval": "approved"
    }
  ]
}
```

Per-file `path` rules match D13 `safePath`: relative, no `..`, no drive letter, no leading slash/backslash, no control chars, no reserved DOS device names, no trailing `.` / space. Extract refuses symlinks, absolute entries, encryption, and ZIP64 unless a later task explicitly raises caps with tests.

### 5.2 Root `library.json`

```json
{
  "schemaVersion": 1,
  "rootPath": "C:/Users/…/Montage Mirage Dev/SoundLibrary",
  "updatedAt": "2026-11-10T12:00:00.000Z",
  "packs": [
    { "id": "PACK-PIANO", "version": "1.0.0", "state": "installed", "dir": "packs/PACK-PIANO" }
  ]
}
```

`rootPath` is informational; the live root is always the settings value resolved and confined by main (see §8).

---

## 6. Pack lifecycle states

```
absent ──install──► downloading ──► verifying ──► extracting ──► installed
             │            │             │              │
             └────────────┴─────────────┴──────────────┴──► failed
interrupted download resumes from .part when size/etag/offset policy allows

installed ──check──► update-available ──update──► (same pipeline; atomic replace)
installed ──verify──► installed | corrupt (repair = re-download)
installed ──remove──► removing ──► absent
```

| State | Meaning |
|---|---|
| `absent` | Not in `library.json`; factory unaffected |
| `downloading` | Writing `.part` under `staging/<id>/` |
| `verifying` | sha256 + size of complete archive vs pin |
| `extracting` | Zip extract into a temp dir under staging, then rename into `packs/<id>/` |
| `installed` | `mirage-pack.json` present; per-file hashes match when last verified |
| `update-available` | Catalogue pin semver > installed (UI only until user updates) |
| `removing` | Delete pack dir then drop `library.json` row |
| `failed` | Terminal for this job; staging retained only if resumable `.part` exists |
| `corrupt` | Installed tree failed verify; play may refuse pack samples until repair |

Jobs are **one active pack job per profile process**. Second start → busy. Cancel → abort download/extract; leave resumable `.part` if download was incomplete.

---

## 7. Operations

### 7.1 Set library root

1. Main opens folder dialog (renderer never supplies an arbitrary write root).  
2. Resolve `realpath`; refuse if inside: profile Library media roots, protected staging, app install dir, Windows system dirs, or another profile's data folder (same exclusion spirit as D13 `excluded`).  
3. Create `library.json` if missing; migrate by **copy note only** — never move another profile's packs silently.  
4. Persist path in profile settings (not project file).

Default when unset: `<userData>/SoundLibrary`.

### 7.2 Install

1. Flag `soundPacks` on; app unlocked; not decoy; profile may manage packs (owner/admin capability — same idea as `models:*`).  
2. Look up pin by `id` (+ optional requested `version`); refuse unknown / unpinned.  
3. If `requiresAttribution` and credits capability off → refuse (`attribution-required`).  
4. Download to `staging/<id>/<file>.part` with resume (HTTP Range when server supports; otherwise restart).  
5. On complete: rename to final archive name; hash; compare size+sha256 to pin; mismatch → delete archive, `failed` / `checksum`.  
6. Extract listed entries only into `staging/<id>/extract/` with zip caps (entry count, per-file, total — start from SECURITY.md `zipExtract` order of magnitude; raise only with tests).  
7. Write `mirage-pack.json` + NOTICE; atomic replace `packs/<id>/`; update `library.json`.  
8. Delete staging archive after success (keep `.part` only on interrupt).

### 7.3 Verify

Re-hash installed files listed in `mirage-pack.json` (or archive if still present). Any mismatch → `corrupt`. Does not contact the network.

### 7.4 Update

Install newer pinned version into staging extract; on success replace `packs/<id>/` atomically; never leave half-applied tree as `installed`. Pack versioning is independent of app version; `minAppVersion` gate refuses too-new packs on old apps.

### 7.5 Remove

Delete `packs/<id>/` then remove row from `library.json`. Refuse remove while a project has an open exclusive lock on a file inside the pack (if cheap to detect); otherwise delete and let sample loads fail with a fixed reason. Never delete factory content. Never delete outside `<root>/packs/<id>/`.

### 7.6 Interrupted download recovery

- Crash mid-download: `.part` retained; next install of same id+version resumes or restarts.  
- Crash mid-extract: discard extract temp; archive kept if checksum already verified; retry extract.  
- App lock mid-job: cancel like models; `.part` kept for resume after unlock.

---

## 8. Security (reviewed against SECURITY.md)

| Boundary | Contract requirement | SECURITY.md anchor |
|---|---|---|
| Path confinement | All writes under resolved sound-library root; `realpath` + separator-boundary `within`; refuse symlink/junction install roots and zip symlink entries | D13 pack reader; `zipExtract` traversal rules |
| No protected media mixing | Pack root never inside encrypted Library / protected staging; pack samples are ordinary files (not MMENC) | Library protection / staging rules |
| Network | HTTPS + host allowlist + per-redirect checks; no Browser session/cookies | Downloadable models; network path / DNS rebinding section |
| Integrity | Pin size + sha256 required; unpinned uninstallable | Models: “unpinned entry cannot be installed” |
| Lock / decoy | Cancel jobs; neutral IPC replies; no progress to wrong windows | Models + lock behaviour |
| Error surface | Fixed reason codes only; no absolute paths, URLs with tokens, or raw fs errors in UI/logs | D13 `PackRefusal` pattern |
| RT audio | Install/verify/remove never on the audio thread; never block IPC that the engine waits on | CURRENT-RULES RT rule |
| Zip bombs | Caps on entries / sizes before decode | `zipExtract` caps |
| Privilege | Only profiles allowed to manage machine/content downloads (mirror models capability gate) | `capabilitiesFor` / models |
| No marketplace | No browse/search/purchase API; catalogue is local pins only | Owner brief §8 |

**Codex / Cursor decision (safest):** optional packs are **not** encrypted Library items. Creators who need protection keep stems/projects in protected areas; factory+packs stay redistributable licence-clean content on disk. Revisit only with an owner security-policy task.

---

## 9. Failure modes (fixed reason codes)

Proposed refusal / failure codes (UI text table lands with types):

| Code | When |
|---|---|
| `flag-off` | `soundPacks` disabled |
| `locked` / `decoy` | App lock or decoy session |
| `forbidden` | Profile lacks capability |
| `unknown-pack` | Id not in catalogue |
| `unpinned` | Missing/empty sha256 or bytes |
| `bad-url` / `bad-host` | URL/host fail allowlist |
| `network` | Transport failure |
| `checksum` | size/sha256 mismatch |
| `licence-denied` | SL1 allowlist reject |
| `attribution-required` | CC BY pack before credits gate |
| `root-excluded` | Chosen folder not allowed |
| `busy` | Another pack job running |
| `cancelled` | User/lock cancel |
| `corrupt` | Installed tree hash fail |
| `extract` | Zip entry refused / cap exceeded |
| `disk-full` | ENOSPC class |
| `min-app` | Pack needs newer app |

---

## 10. IPC / command registry sketch

Feature flag: `soundPacks` (off until UI ships). Commands registered in the shared command registry for Ctrl+K, hidden when flag off.

| Command id | IPC (main) | Role |
|---|---|---|
| `music.soundPacks.openManager` | — (renderer route) | Open manager UI (dark if flag off) |
| `music.soundPacks.setRoot` | `soundPacks:setRoot` | Main folder dialog → persist root |
| `music.soundPacks.list` | `soundPacks:list` | Catalogue ∪ installed states (no paths to renderer beyond display names / relative ids) |
| `music.soundPacks.install` | `soundPacks:install` | `{ packId, version? }` |
| `music.soundPacks.cancel` | `soundPacks:cancel` | `{ jobId }` |
| `music.soundPacks.verify` | `soundPacks:verify` | `{ packId }` |
| `music.soundPacks.update` | `soundPacks:update` | `{ packId }` |
| `music.soundPacks.remove` | `soundPacks:remove` | `{ packId }` |
| — | `soundPacks:progress` (event) | `{ jobId, packId, phase, bytesReceived?, bytesTotal? }` → editor only |
| — | `soundPacks:done` (event) | `{ jobId, state, reason? }` |

Preload exposes thin wrappers; renderer never passes absolute filesystem write paths. `setRoot` / install folder picks stay in main (same pattern as `library:packIndex:start`).

Decoy: all `soundPacks:*` → empty list / `{ ok: false, reason: 'decoy' }`.  
Section: treat as music/settings, refused when app locked.

---

## 11. TypeScript types (normative names for follow-up)

Lane C does not land `src/` files. Follow-up task must add pure modules + fixture tests, e.g.:

- `src/shared/music/soundPacks.ts` — `SoundPackPin`, `SoundPackFileEntry`, `SoundPackInstallRecord`, `SoundLibraryRoot`, `SoundPackState`, `SoundPackRefusal`  
- `test/fixtures/sound-packs/empty-catalogue.json`, `PACK-FIXTURE-1.0.0.manifest.json`  
- `test/soundPacksManifest.test.ts` — parse empty catalogue; parse fixture; reject bad path / missing sha256 / duplicate path  

Empty catalogue fixture:

```json
{ "schemaVersion": 1, "packs": [] }
```

---

## 12. Acceptance for this contract task

1. This document covers fields, states, failure modes, and path/network security aligned with SECURITY.md (models + zipExtract + D13).  
2. Type shapes + empty/fixture JSON are specified here; **implementation + unit tests** are a lane A/B follow-up after SL1 field enums exist.  
3. IPC/command names listed above; UI stays dark behind `soundPacks`.

---

## 13. Explicit non-goals

- Building a CDN or cloud sound platform  
- Committing pack binaries into git  
- Purchases / storefront  
- Replacing D13 local folder indexing  
- Changing factory size policy (owner 2026-11-10 00:49)
