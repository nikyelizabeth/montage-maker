# Derived assets and retained results (SP-3)

2026-11-06. Status: persistence and behavior contract for future integration. No existing project conversion is authorized here. Sources are immutable; derivations preserve both their recipe and actual output. A nondeterministic recipe cannot recreate a lost result by promise.

## Existing code and gaps

`src/shared/music/derivedAudio.ts` already plans reverse/consolidate/bounce without modifying sources, waits for made audio, then returns one batch of commands. Reverse keeps clip gain and swaps fades; consolidate excludes the track processing; bounce includes track processing but excludes sends/master and keeps the original track. Preserve those semantics. `src/shared/music/sources.ts` supplies stable source ids, resolver refs and optional SHA-256. Existing pure plans are not a durable cross-studio provenance store, result lease or freeze/unfreeze implementation. `src/shared/vor/types.ts` records version/determinism/parity/capabilities for visual operations; extend its provenance rather than inventing an unversioned recipe name.

## Proposed serialized envelope

The following is a contract sketch, not an exported type or an implemented format:

```ts
type DerivedAsset = {
  formatVersion: number
  id: string
  projectId: string
  recipe: {
    formatVersion: number
    sources: Array<{
      assetId: string
      contentHash: string
      revision: string
      role: string
    }>
    operation: { id: string; version: string }
    model?: { id: string; version: string; weightsHash: string }
    executor: { id: string; version: string; backend: string }
    parameters: Record<string, unknown>
    seed?: string
    determinism: 'exact' | 'tolerance' | 'nondeterministic'
    licenceRefs: string[]
    dependencies: string[]
    inputGeneration: string
  }
  result: {
    assetId: string
    contentHash: string
    byteLength: number
    mediaType: string
    metadataRef: string
    provenanceRef: string
  }
  state: 'current' | 'stale' | 'missing' | 'unsupported'
  frozen: boolean
  createdByOperationId: string
}
```

All identifiers are bounded, serializable and profile-scoped. Hashes name their algorithm in the versioned format (initial expectation SHA-256); ids never authorize reads. Required source hashes cannot be fabricated when unavailable: mark the request unresolved until a verified source identity can be obtained. Do not infer content equality from names, timestamps or path alone. Parameter values carry registered units/timebases/colour spaces through the operation schema. Licence refs point to protected provenance records where appropriate; no raw credentials or provider tokens in a recipe.

Represent remote model version uncertainty honestly in provenance; retain actual output and response identity. A seed is recorded when the executor supports one, never invented as evidence of reproducibility. Record provider/model/operation versions and relevant precision/colour/channel settings that affect the result. Audit detailed prompts only within the authorized encrypted profile store, according to explicit retention policy; logs/support bundles contain no protected text/media.

## Publication transaction and failures

1. Resolve authorized immutable inputs and snapshot source hashes/revisions, operation versions and target generation. Reject missing/locked/foreign-profile inputs before running. Preflight capability, resource and licence/consent requirements.
2. Run through the existing job executor with bounded resources. Protected inputs, derivatives, analysis, thumbnails, staging and failure artifacts never enter plaintext disk or a shared cache. A backend that cannot satisfy this rule refuses the operation; no silent weakening.
3. Verify actual output bytes, metadata, duration/layout, expected format and hash; persist encrypted result plus recipe/provenance and durable manifest in the same protection scope. Detect partial writes and keep previous usable content. A completed worker job is not yet a committed project edit.
4. Recheck project/profile authority and input/target generations. Apply one validated operation/batch that references the durable output and preserves original sources. If the target changed, retain the encrypted output as an unapplied result for explicit review or clean it under safe policy; never overwrite the newer edit.
5. Save atomically with PQ-2 backup/recovery. Only after durable reachability and verified recovery may temporary copies be reclaimed. A crash between result creation and project publication leaves either the old project or a valid new result; recovery reconciles orphans without deleting the only usable content.

Cancellation/failure/lock keeps the original project unchanged and releases sensitive transient resources. Recording and the real-time audio thread never wait for recipe storage, hashing, IPC or disk. Hashing/verification run outside the callback.

## Action semantics

| Action | Contract |
|---|---|
| Compare | A/B source versus actual retained result with time/channel/colour alignment; identify reference and processed path. No content mutation. |
| Revert to source | One undoable edit restores source references/settings for the chosen derivation scope. Keep the derived output for undo/recovery until no references remain. Never overwrite source bytes. |
| Relink | Explicitly choose a source, verify identity/metadata compatibility and preview changed dependencies. Same verified content can resolve without recomputation; different content creates a new revision and marks dependents stale. No silent path substitution. |
| Freeze | Produce and retain a verified result plus recipe/original editable state, then switch the consumer to it in one undoable operation. A failed render never switches consumers. |
| Unfreeze | Restore the retained editable state through one operation; source/model availability checked. Keep frozen output until durable save/undo/backup references no longer need it. Unavailable inputs explain the block without deleting playback material. |
| Recreate from recipe | Explicit new job/output version; show missing models/licences/inputs and cost/consent. Keep previous output, compare before replacement and commit as one operation. Nondeterministic results are new versions, never replacements assumed byte-identical. |

Expose these actions only where meaningful and implemented. A freeze result that is the only accessible render is durable content, not expendable cache. Undoing an action restores references and editable state; external bytes needed for redo remain pinned through the retention window.

## Staleness, storage and recovery

Mark stale when any relevant source hash/revision, model/weights/operation version, parameter, selected range/timebase, dependent recipe or required colour/audio interpretation changes. Use a dependency graph with cycle checks and incremental invalidation. A new app/backend version alone triggers a compatibility check; do not mutate a recipe or rerender nondeterministic content automatically. Stale results stay playable and labelled until the user chooses a new derivation.

Differentiate stale (inputs changed), missing (actual output or input unavailable), unsupported (this app cannot interpret the version) and failed job. A missing output does not permit presenting a recipe as if it were the original result. Preserve unknown/newer envelopes read-only or refuse edits with a version message; never normalize away fields.

Persist recipe, actual output, thumbnails/indexes, provenance and backups within the same authorized encryption scope; no cross-profile dedupe revealing protected equality. Transfer across studios uses stable references and explicit live-link/copy semantics, never decrypted temp paths. Cross-profile copy requires explicit authorization and resealing; recipient scope cannot acquire another profile's keys. Cloud processing obeys the three-mode ADR and per-job consent; a recipe grants no network or filesystem privileges.

Storage dashboard distinguishes originals, retained derived content, history/backup pins and reproducible cache. Cleanup previews candidates and references; default keeps data. Never remove the only usable original/result, data needed by current project/undo/frozen state, or required recovery backups. "Reproducible" is not sufficient grounds to discard an actual nondeterministic result. Account for encrypted replicas and offline/missing dependencies conservatively; deletion on SSD is not promised secure erasure.

PQ-2 applies to each envelope and manifest: explicit formatVersion, bounded parsing, unknown-field preservation, atomic migration with encrypted pre-migration backups, newer-version refusal and isolated restore drills. Migration must prove result hashes, recipe identity, links, freeze state and usable playback survive interrupted writes and rollback. No production migration occurs without its owner-approved gate.

## Required evidence for integration

Tests must cover current/stale/missing/unsupported states; source/parameter/model changes; wrong hashes and truncated outputs; stale project generation at completion; cancellation/lock/decoy isolation; crash at each publication boundary; encrypted temp/cache scans; unknown/newer versions; one-step undo/redo; freeze/unfreeze with missing original/model; cleanup retaining sole actual outputs; restore from encrypted backup; and nondeterministic reruns keeping both distinct outputs. Add real save/close/reopen and relevant preview/export comparisons in the app harness. This spec introduces no runtime implementation and claims no new passing workflow.
