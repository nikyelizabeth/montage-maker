# Game audio metadata + export-profile hooks

ARCH-game-metadata-hooks (1.6.12). Reserves optional fields so the later Game Audio toolset ([ADDENDUM-GAME-AUDIO-2026-11-11](../../planning/roadmap/ADDENDUM-GAME-AUDIO-2026-11-11.md)) needs no project-format retrofit. **No UI in this task.** Implementation: `src/shared/gameMetadata.ts`.

## Rules

- Every field is **optional** and **absent unless used**.
- Old projects open and save unchanged apart from the usual version / `requires` stamp rules.
- Unknown keys inside `game` / `gameAudio` / profile `settings` are **kept** (forward compatibility).
- Protected projects store these fields inside the sealed project / encrypted library index like other metadata (never beside the envelope).
- When any game metadata is present, saves stamp `requires: ["game-metadata", …]` so older builds open the file read-only for overwrite instead of silently dropping fields.

## Per asset / clip / sound: `game?: GameMetadata`

Carriers:

| Carrier | Module |
|---|---|
| Library `Asset` | `src/shared/library.ts` |
| Project `MediaItem`, `AudioTrack` | `src/shared/types.ts` |
| Video `ClipInstance`, soundtrack `MusicClip` | `src/shared/montage/model.ts` |
| Music Studio `MusicClip`, `MusicSource` | `src/shared/music/model.ts`, `sources.ts` |

| Field | Meaning |
|---|---|
| `assetId` | External / engine asset id (folder naming, event name, bank entry) |
| `category` | Free-text category (e.g. sfx, music, dialogue) |
| `variationGroup` | Variation bank grouping for SFX generators |
| `loop` | `{ start, end, unit: 'samples'\|'seconds', mode: 'none'\|'forward'\|'pingpong'\|'seamless' }` |
| `musicStateId` | Adaptive music state this item belongs to |
| `transitionId` | Adaptive music transition definition |
| `dialogueLineId` | Dialogue line id |
| `characterId` | Dialogue character id |
| `engineTags` | Target engines / presets (e.g. `unity`, `unreal`, `godot`); unique short strings |

Validation: `gameMetadataProblem` / `readGameMetadata`. Music section validation fails the section (corrupt, data kept) when a present `game` object is malformed.

## Project block: `gameAudio?: GameAudioProject`

Top-level on `Project` (preserved by `normalizeProject`).

| Field | Meaning |
|---|---|
| `version` | Block version (`GAME_METADATA_VERSION`, currently 1) |
| `exportProfileId` | Selected id from the export-profile registry (absent = none) |
| `defaultEngineTags` | Defaults for newly tagged assets (toolset later) |

Junk / invalid blocks are dropped on normalize (`cleanGameAudioProject`); never throws.

## Export-profile registry hook

Pure in-process registry for engine presets that plug exporters later (G1/G2). Empty by default; no built-in Unity/Unreal/Godot presets yet.

```ts
interface GameExportProfile {
  id: string
  label: string
  engine: string   // unity | unreal | godot | generic | …
  version: number
  settings?: Record<string, unknown>  // opaque; folder layout, sample rate, naming, loop-metadata wiring
}
```

API (`src/shared/gameMetadata.ts`):

- `registerGameExportProfile(profile)` → `null` or error string (unique ids; frozen copy stored)
- `gameExportProfile(id)` / `listGameExportProfiles()`
- `clearGameExportProfilesForTests()` for unit tests only

A project's `gameAudio.exportProfileId` is only a string reference; resolving it against the registry is the exporter's job when the toolset lands.

## Compatibility

- Feature id: `game-metadata` (`GAME_METADATA_FEATURE`), listed in `KNOWN_FEATURES`.
- `deriveRequires` / `withRequires` stamp it when `projectUsesGameMetadata` is true.
- Not a `KNOWN_FEATURES` entry until used: projects without game fields stay editable by older builds.
