# Asset / security integrity (Foundations Stage 1 — verify)

**Status:** verified documentation (FC4-asset-security-integrity), 2026-11-10.  
**Scope:** prove protected media never lands decrypted in **shared** caches; `Asset.id` / `sha256` stay single-registry; media access only via the broker. **Verify-first; no new registry.**  
**Related:** `docs/SECURITY.md`; `src/main/library/access.ts`; `src/main/privateRender.ts`; `src/main/protectedPaths.ts`; `src/shared/library.ts`; `planning/replan/FOUNDATIONS-PLAN.md` §1.4.

## Path audit (protected derivatives)

| Path / role | Code | Plaintext on disk? | Shared / reusable? | Cleanup |
|---|---|---|---|---|
| Shared render cache `<userData>/render-cache` | `storage.renderCacheDir`; used by `render.ts` only via `renderDirs(..., privateDir?)` | Yes (ordinary exports) | **Shared** — must **never** hold protected derivatives | User clear / profile wipe |
| Private export job folder `workRoot()/staging/jobs/job-*` | `access.privateJobDir` → `renderDirs(..., privateDir)` | Yes (FFmpeg intermediates only; not a decrypted Library object copy) | **No** — per job, restricted ACL | Job end; `cleanStaleStaging` at start; lock clears staging |
| Per-area staging `workRoot()/staging/<domain>/` | `access.stage` / `stagingTemp` / `outputStaging` | **Yes** — temporary decrypted Library copies for FFmpeg (staging plaintext caveat) | **No** — per protected area, icacls-restricted | Idle timeout (~90s); `clearStaging` on lock; `cleanStaleStaging` at start |
| Library derived cache `<Library>/cache/<domain>/{thumbs,proxies,waves}` | `access.cacheDir` + `writeEncrypted` / `readEncrypted` | **No** — chunk-encrypted with area key (`.mmenc`) | Per-area, sealed with the area | Area lock closes readers; files stay encrypted at rest |
| Protected audio store | `protectedAudioStore.ts` | **No** — encrypted objects | Per domain | Lock invalidates |
| In-memory decrypt / media protocol ranges | `access.openEncrypted`, `mediaProtocol` | Memory / streamed only | N/A | Readers closed on lock |

**Media broker:** all `mmlib:` / protected opens go through `protectedPaths.registerProtectedAccess` → `library/access` (`local` / `buffer` / `stat`). Low-level readers must not open encrypted objects by raw path.

**Asset identity:** single `export interface Asset` in `src/shared/library.ts` (`id`, optional `sha256`). Indexes live under `src/main/library/*`. Music `sourceId` values are project-local clip/source ids, not a second media registry.

## Staging plaintext caveat (owner-visible residual risk)

FFmpeg cannot read `.mmenc` objects, so a temporary decrypted copy still exists under **restricted per-area staging** while a job holds it. That is **not** the shared render cache.

| Mitigation today | Status |
|---|---|
| Staging under `workRoot()/staging`, not `render-cache` | Verified |
| Windows ACL restrict to current user (`icacls`) | Verified (win32) |
| `clearStaging` on area lock; full `cleanStaleStaging` at start | Verified by unit test |
| Strict mode refuses staging copies | Product setting |
| Private export intermediates in `staging/jobs`, not shared cache | Verified (`renderDirs` + `privateRender` tests) |

**Time-box / close path:** eliminating plaintext staging entirely (memory/pipe-only decode, or encrypt-at-rest intermediates FFmpeg can still consume) is a **separate owner-scoped change** outside FC4 Owns. Until then this residual risk remains **explicit**, mitigated as above, and must not be “fixed” by writing decrypted derivatives into the shared cache.

## Governance: no duplicate asset-registry packages

Canonical identity module: `src/shared/library.ts`.  
Enforcement for Stage 1: `test/foundations/assetSecurityIntegrity.test.ts` **fails** (not WARN) if:

- a second `export interface Asset` appears under `src/`, or
- a package directory named `*asset-registry*` appears under the repo (excluding `node_modules` / build outputs).

Promoting the same rule into `scripts/check-boundaries.mjs` needs a follow-up with Owns covering `scripts/` (not this task).

## What Stage 1 must not do

- Add a second asset registry or studio-local duplicate of `Asset.id` / content hashing.
- Put decrypted protected derivatives in `render-cache` or any shared plaintext cache “for convenience”.
- Quarantine or weaken encryption / locking / protected-media tests.
- Expand product scope beyond verify + ratchet.
