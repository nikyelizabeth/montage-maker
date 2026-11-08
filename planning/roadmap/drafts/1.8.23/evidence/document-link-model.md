# Document and asset-link model (SA4)

Status: types and validators only (`src/shared/documents/model.ts`, `test/documentLinks.test.ts`). No UI, no on-disk change, no render change in 1.6.5. Later stages wire it into the project format.

## Documents
A project holds typed documents: `video-timeline`, `music-arrangement`, `image-document`, `live-scene-collection`, `preset-template`. Each has an id, a version (increases per saved version), a content hash, a profile id and optional `protected` / `shared` flags. A standalone single-document file uses the same record shape with one document (`extractStandalone`), so a document can move between a project and a file without conversion.

## Link modes
| Mode | Follows | Cache key part | Dependency edge |
|---|---|---|---|
| live | target's current state | target's cache key | yes |
| pinned | one saved version of the target | target id + version | yes (conservative: a snapshot could contain links) |
| frozen | a rendered asset by content hash | the hash | no |
| override | local data replacing a link | none (local data is in the owner's content hash) | no |

## Cycles
`wouldCreateCycle` / `addLink` refuse a live or pinned link that would close a cycle, including self-links, at link time. `findCycles` reports cycles already in a file edited outside the app; `validateDocumentSet` includes them.

## Missing-link states
`linkStatus`: `ok`, `missing-document`, `missing-version`, `missing-frozen-asset`, `profile-denied`, `protected-denied`, `invalid` (mode lacks its required field). A missing link never deletes data; the UI shows the state and offers relink.

## Cache keys
`cacheKey(set, id, hash)` combines kind, content hash and, per link, the part in the table above. Derived links add kind, source hash, model id/version and sorted settings, so a model or setting change invalidates exactly its results. Tiled caches use the `tiled-cache` derived kind. The hash function is injected (no crypto import in shared code).

## Derived assets (AI and caches)
Upscaled, interpolated and restored results are derived assets linked to their source with model id/version and settings. They are `reversible: true`: the original is never overwritten and the link can be switched back to it. Packaging includes the derived source hash.

## Undo boundaries
Undo never crosses documents. Content edits and link add/remove/mode changes go on the owner's stack; an edit made to a linked target goes on the target's stack (`undoOwner`). Live dependants of an edited document become stale (`staleDependants`) and are re-rendered, not re-edited.

## Profiles and protected storage
A link must stay inside one profile, except to a `preset-template` marked `shared` (copied in use, never live-edited across profiles). Anything pointing into a protected document or protected frozen asset must itself be a protected document of the same profile; otherwise `protected-denied`. Protected documents are packaged only in an encrypted package (`packageManifest.protectedDocuments`). See `docs/SECURITY.md`.

## Packaging and relink
`packageManifest` lists the documents reachable through live/pinned links and the asset hashes to carry (frozen renders, derived sources). `relinkByHash` finds a moved file by content hash; the caller hashes candidates.

## Migration
A project with no document block loads as one implicit `video-timeline` (`loadDocumentSet`, `migrated: true`), so existing projects open unchanged; nothing is written until a later stage saves documents.
