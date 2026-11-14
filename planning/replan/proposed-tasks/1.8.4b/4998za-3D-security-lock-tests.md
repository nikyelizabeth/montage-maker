# Task

Status: queued
Model: sonnet
Agents: claude
Id: 3D-security-lock-tests
Release: 1.8.4b
Lane: A
Size: medium
Depends: NODE-engine-cache; 3D-timeline-export; EXPR-bindings
Owns: test/scene3dProtected*.test.ts, test/compgraphProtected*.test.ts, test/exprSafe*.test.ts (extend), docs/SECURITY.md (truthful limits section for 3D), planning/reports/3D-security-lock-tests.md
Must-not-touch: stable checkout/data, encryption/keyring internals, product code except fixes for failures found (each fix a separate commit)
Tests: the new/extended tests; typecheck; full `npm test` once
Output: commit sha, report with the test list
Patent: none

## Goal
Explicit verification that the whole release keeps the protected-media rules: imported models/textures, scene data, shadow maps, depth buffers, node caches, rendered 3D frames and expression state never reach disk in plaintext nor the shared cache; lock mid-import/render/export cancels and clears GPU/CPU caches; hidden/decoy profiles are isolated; two profiles with identical models show no dedup or timing equality oracle; diagnostics are redacted; hostile glTF/OBJ/track/expression input cannot escape bounds. Failures found are fixed in the owning module (small fix) or queued as a follow-up with the exact failing test named; never quarantined.

## Numbered checkpoints
1. Plaintext scan. Done when a protected-profile 3D import + preview + export run is followed by a disk scan of temp/cache/log paths and the result is quoted.
2. Lock + isolation. Done when lock mid-render and cross-profile identical-model tests pass.
3. Hostile input. Done when all four fuzz corpora (glTF, OBJ, track JSON, expressions) pass within bounds (counts quoted).
4. SECURITY.md. Done when the 3D limits are written truthfully (what is protected, what is not, GPU driver memory caveat).

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-security-lock-tests ... (Claude)"; update STATE before commit/stop.
