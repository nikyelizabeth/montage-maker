Task: FIX-takes-protection-migration-v2
Result: blocked

The legacy ownership decision requires an authoritative reference set. The profile wipe index in src/main/storage.ts is a best-effort list of known paths and returns an empty index on read or unseal errors. Projects can be saved or opened at arbitrary locations, including unencrypted Save As copies. src/main/projects.ts readProject throws ProjectLockedError without the independent project key. Consequently, one visible reference does not prove exclusive ownership. Deleting an apparently exclusive legacy WAV can break a locked or unindexed project, and a profile-wide rewrite cannot update its references without its key.

Decide how to handle incomplete inventories: for example, copy rather than delete for project-scoped migration whenever exclusivity cannot be proven, and require a complete, unlocked inventory before profile-wide reference rewrites, or specify a durable protected alias that keeps old references working. The latter needs explicit profile and project key authorization.

Checks: source inspection. Commits: none. No migration or release run. QA gate remains failed.
