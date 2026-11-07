# API and format stability policy (EN-4)

Each high-dependency contract has a documented owning module, version, consumers, compatibility tests and change log. Internal pre-1.0 APIs may evolve quickly in bounded changes, but existing user data, protected boundaries and released integration contracts still require compatibility. A package/app version alone does not version every persisted payload.

| Contract | Required version and compatibility behavior |
|---|---|
| Project files/database/documents/presets | Explicit formatVersion and reader/writer capability; preserve unknown fields or refuse safely; atomic copy/verify/backup migrations and downgrade policy. G-DATA and G-MIGRATE remain separate. |
| IPC and engine interfaces | Framing/schema/protocol versions, bounded validation and negotiation; reject unsupported requests before mutation. Keep adapters through an explicitly documented consumer window; test old/new peers and restart/stale replies. |
| Extension API | Semantic major/minor/patch contract, operation/capability permission schema and manifest version. Breaking major change needs migration guidance and a deprecation window decided before publishing the API. Untrusted extensions never bypass brokers. |
| Plugin bridge | Versioned host/process contract and opaque vendor state stored verbatim. Bridge upgrades never rewrite vendor bytes; layout/parameter compatibility and unavailable-plugin recovery tested. |
| Future web services | Versioned serializable operations and capability negotiation, idempotency and authorization; no local API by default. Compatibility/security policy precedes any hosted implementation. |

Additive optional fields are compatible only when old readers truly preserve them or explicitly refuse unsupported edits. Changes to units, ranges, timing, colour, authorization or output semantics count as behavior changes even when the wire shape stays the same. Record a deprecation owner, affected consumers, warning behavior, supported window, replacement and removal evidence; do not invent a global calendar window without a supported release policy.

No old path is removed while required for project recovery. Newer files are read-only where safe or refused with the required-version message; never silently down-converted. Opaque plugin state is separate from disposable rebuildable cache and durable project migration. Flags are reversible behavior controls, not approval for irreversible migration.

Before release, test current and previous supported formats/peers, malformed/unknown/newer inputs, loss/restart/cancellation, protected hidden/decoy isolation, backup restore and rollback. Publish breaking-change notes before removal. Actual support windows and paid integration/licence decisions remain owner/release decisions; this policy makes no new public compatibility promise unsupported by tests.
