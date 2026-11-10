# Content attribution and credits (FIL-ATTRIB-1)

**Status:** normative for factory/pack content that requires attribution (CC BY).  
**Depends on:** [docs/content/](../content/POLICY.md) (DAW-GAP-SL1 licence manifest).  
**UI wiring:** later (in-app Credits screen reads the same mapping). This file + [docs/help/credits.md](../help/credits.md) are the credits capability surface until that UI ships.

## Machine flag

creditsCapability: true

Pack catalogue `requiresAttribution: true` ([SOUND-PACKS.md](./SOUND-PACKS.md)) and `npm run content:manifest-check -- --require-credits-capability` refuse attribution-required licences when this flag is not `true`.

---

## 1. Manifest fields → credits row

Every credits row is built from one SL1 `manifest.json` file entry:

| Credits UI / help shows | Manifest field(s) | CC BY role |
|---|---|---|
| Author | `creator` (if `publisher` differs, show both: “Creator — Publisher”) | Attribution party |
| Title | `library` + `originalFilename` (and `libraryVersion` in secondary text) | Work title |
| Licence | `licenceName` as link text → `licenceUrl` | Licence + link |
| Credit line | `attribution` (non-empty when `attributionRequired`) | Preferred credit string |
| Modifications | `modifications[]` (human list; never omit when not `["none"]`) | Modification notice |
| Extra notices | `notices[]` | Other required notices |
| Source | `originalUrl` (link when http(s)) | Provenance |

**Required on screen for every `CC-BY-3.0` / `CC-BY-4.0` row:** author, title, licence link, and modification notice (or an explicit “unmodified” when `modifications` is only `none`).

Empty `attribution` on an attribution-required `licenceId` is already a SL1 fail (`attribution`). This file adds the **app capability** gate and the display contract.

---

## 2. Modification notices

Map common SL1 tokens to user-facing text:

| Token / text | Show as |
|---|---|
| `none` | Unmodified |
| `trim` | Trimmed |
| `resample` | Resampled |
| `convert` / `flac` / free text containing FLAC | Converted (e.g. to FLAC) |
| `loop` | Looped / seamless loop edit |
| other free text | Show verbatim |

Multiple tokens join with “ · ” (middle dot). Example: `trim` + `resample` + `convert to FLAC` → **Trimmed · Resampled · Converted to FLAC**.

---

## 3. Gate (credits capability)

When any manifest entry uses a licence with `attributionRequired: true` in [licence-allowlist.json](../content/licence-allowlist.json):

1. **Without** credits capability (`creditsCapability` not true):  
   `npm run content:manifest-check -- --root <dir> --require-credits-capability` exits **1** with `[credits-capability]`.
2. **With** capability (this file declares `creditsCapability: true`): the same command exits **0** if the rest of SL1 checks pass.
3. Optional pack install (`requiresAttribution: true`) must refuse until this flag is true (contract in SOUND-PACKS; installer wiring later).

Do **not** ship Salamander, Meta Oculus Audio Pack, or other BY media until (1) this flag is true and (2) the credits list includes those rows.

---

## 4. Fixture credits list (CC BY examples)

Machine-readable fixture for unit tests (not shipping media). Paths are placeholders under test fixtures only.

```json
{
  "schemaVersion": 1,
  "creditsCapability": true,
  "rows": [
    {
      "id": "fixture-salamander-c4",
      "creator": "Alexander Holm",
      "publisher": "Salamander Grand Piano",
      "title": "Salamander Grand Piano — C4v8.wav",
      "library": "Salamander Grand Piano",
      "libraryVersion": "version-3",
      "licenceId": "CC-BY-3.0",
      "licenceName": "Creative Commons Attribution 3.0",
      "licenceUrl": "https://creativecommons.org/licenses/by/3.0/",
      "attribution": "Salamander Grand Piano by Alexander Holm (CC BY 3.0)",
      "modifications": ["trim", "resample", "convert to FLAC"],
      "modificationsLabel": "Trimmed · Resampled · Converted to FLAC",
      "originalUrl": "https://github.com/freepats/salamander-grand-piano"
    },
    {
      "id": "fixture-oculus-whoosh",
      "creator": "Meta",
      "publisher": "Meta Oculus Audio Pack",
      "title": "Meta Oculus Audio Pack — whoosh_01.wav",
      "library": "Meta Oculus Audio Pack",
      "libraryVersion": "1.0",
      "licenceId": "CC-BY-4.0",
      "licenceName": "Creative Commons Attribution 4.0",
      "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
      "attribution": "Whoosh from Meta Oculus Audio Pack (CC BY 4.0)",
      "modifications": ["trim", "resample"],
      "modificationsLabel": "Trimmed · Resampled",
      "originalUrl": "https://developer.oculus.com/"
    }
  ]
}
```

---

## 5. In-app Credits screen (later)

When UI is wired: one scrollable list, same columns as §1, opened from Help → Credits (and About). Use “Private Browsing” / “Private window” only — never the Chrome-style private-window nickname. Protected profiles show the same legal credits (no user media). Until then, [docs/help/credits.md](../help/credits.md) is the user-facing attribution page.
