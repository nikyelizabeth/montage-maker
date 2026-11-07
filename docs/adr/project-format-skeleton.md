# Open project-format specification skeleton (PL-3)

2026-11-06. Status: TARGET specification outline; not the current on-disk format, not a migration instruction. Existing project/envelope readers stay authoritative. Publish a concrete schema and validator only with implementation evidence and the relevant gates.

## Structure and identities

A manifest declares format identifier, formatVersion, minimum reader/writer capability, project id, root document references, asset catalog reference, snapshots/operation-log references and optional variation graph. Studio content is versioned separately where necessary; an older app preserves unknown fields or refuses writing an unsupported document. Workspace/view preferences do not change content classification or project identity.

All identities are stable, bounded and serializable. References contain asset/document/item ids and declared revisions, not authorization or raw local file paths in the core. Resolution happens through the authorized platform storage/media broker. A portable export never relies on an absolute path remaining valid on another machine.

## Assets, recipes and variations

Asset records declare media type, byte length, integrity algorithm/value, timebase/duration/channel/colour/projection/stereo metadata where applicable, and scoped blob/resolver references. Keep original camera/BWF/iXML/EXIF metadata internally; privacy stripping is explicit on share/export. Derivatives retain actual output plus versioned recipe/provenance as specified in derived-assets.md.

Storage uses separate profile key domains and keyed blob identifiers (S1), never global plaintext hashes as cross-profile dedupe keys. Portable manifest integrity information must itself be encrypted when protected; it must not leak equality or protected names through package filenames/indexes.

Variation records declare stable variation id, base revision, inherited item references, explicit per-item overrides and conflict state. Master changes cannot silently erase overrides. Language variants and linked aspect versions use the same relationship model. Cycles and missing bases are reported without deleting material.

## Operation history and snapshots

Versioned operation records declare id, schema version, target scope, preconditions, transaction boundary, causal/revision references and validated payload. Snapshots bind to a verified operation position. Undo and replay preserve unknown content, reference retained nondeterministic outputs, and never call a provider again as a substitute for replay. A log is not itself a chosen collaboration algorithm.

## Portable bundle

A bundle contains an authenticated manifest, required documents, reachable media blobs, retained derived outputs, recipes/licence/provenance records and declared optional dependencies. Include a missing/external-dependency report. Do not bundle credentials, runtime secret keys, private profile registry records, unrelated history or another profile's assets. Plugins/fonts/models may only be included where redistribution is permitted; otherwise list the dependency honestly.

Export copies; it never moves/deletes originals. Verify checksums and bundle completeness, then atomically publish. Interrupted exports preserve the original project and clean or retain partial encrypted outputs safely. Extraction validates entry names/length/count/hash before publication; reject traversal, symlinks, zip bombs, unexpected executables and cross-profile references.

Protected bundles remain encrypted in transit and at rest, including manifests, names, indexes, thumbnails, recipes and backup material. Wrap bundle keys through approved portable recovery/recipient mechanisms; never include unwrapped profile keys. Explicit authorization is required for any decrypted export. Hidden/decoy isolation and lock revocation remain enforced even for a validator or headless tool.

## Compatibility guarantees and validation tool

Document concrete version negotiation, supported-reader/writer windows, unknown-field retention and downgrade behavior before shipping. Newer unsupported formats are read-only where demonstrably safe or refused with the needed-version message; older apps never rewrite them. Opaque third-party plugin state remains verbatim, not transformed by generic migration code. Disposable caches can rebuild; durable user data cannot.

The planned validator uses the same bounded schema, operation, asset resolver and authorization contracts as the app. Validate structure, references/cycles, checksums, metadata bounds, retained output availability and encryption envelopes without leaking protected details. Output a redacted report; validation never modifies inputs. No separate automation/data interpretation engine.

G-DATA controls adoption for new data; G-MIGRATE separately controls conversion of existing projects. Migrations operate on copies with verified encrypted pre-migration backups and realistic S3 fixtures; kill/disk-full/restore/rollback drills must pass. Retain the prior reader and compatible recovery path. An app rollback never automatically downgrades user data.

This outline is an open format commitment, not an application source-licence decision. Concrete byte layouts, schemas, algorithms/limits, validator commands, example bundles, compatibility matrix and measured restore evidence remain implementation deliverables. No claim of portable interoperability precedes that evidence.
