# shared/conflicts

Shared conflict model for linked variations (VAR-core) and project branching (BRANCH-core). One model, no second conflict store.

**Public interface (`model.ts`):** `ConflictRecord`, `ConflictKind`, `ConflictChoice`, `stableStringify`, `hashValue`, `classifyThreeWay`, `makeConflict`, `canonicalConflicts`, `cleanConflicts`, `MAX_CONFLICTS`.

**Allowed dependencies:** none (pure TypeScript). Never Electron, React, fs, clock or random.

**Invariants**
- Records are stored inside the sealed project file only; nothing here writes or reads disk.
- Resolving is an explicit operation chosen by the caller; nothing is overwritten automatically.
- `hashValue` is a change fingerprint inside one project, not a security primitive, and is never shown or sent outside the sealed project.
- Stored conflicts are bounded (`MAX_CONFLICTS`).
