# Mirage Cloud — E2E sync protocol and AWS reference

Status: planning spec (docs only). Implements the cloud half of
[planning/roadmap/ADDENDUM-CLOUD-AND-WEB-2026-11-12.md](../../planning/roadmap/ADDENDUM-CLOUD-AND-WEB-2026-11-12.md).
Web-first detail lives in [mirage-web-local-first.md](mirage-web-local-first.md). Overview:
[mirage-web-and-cloud.md](mirage-web-and-cloud.md).

**Filename note (lane B Owns):** Goal text also named `cloud-sync-e2e.md` and `cloud-aws-reference.md`.
Those paths are **not** in this task's Owns list. **Part A** below is the sync/E2E protocol;
**Part B** is the AWS reference. Dependents (e.g. CLOUD-sync-engine-core-offline) should treat
Part A as the sync contract until a rename/symlink task is queued.

**Hard rules:** no AWS account creation, no deploy/apply, no paid service, no domain purchase by agents.
Servers see **ciphertext + minimal metadata** only. Keys never leave user devices except as
user-held recovery material. Licence-clean test doubles only (e.g. moto Apache-2.0 or in-memory S3 mock).

---

# Part A — Cloud sync E2E protocol

Applies to **Phase 1** (user's own cloud: Drive / Dropbox / OneDrive / S3-compatible) and
**Phase 3** (Mirage Cloud on AWS). Wire format and crypto are the same; only the transport adapter changes.

## A1. Goals and non-goals

**Goals**

- Multi-device sync of projects and media with **end-to-end encryption**.
- Upgrade [SF-31](../roadmap/ADDENDUM-SUITE-FEATURES-2026-11-06.txt) (encrypted backup to user's folder, no Mirage server) into true sync while keeping SF-31's security promise.
- Offline-first: edit without network; converge later.
- Content-addressed encrypted chunks for dedupe and resumable transfer.
- Device enrolment / revocation without re-uploading all media when only wrapping changes.
- Conflict handling compatible with **project branching** (roadmap SW-1 / PLAN 1.8.4 direction).

**Non-goals**

- Server-side plaintext search, thumbnails, or AI over user media.
- Server holding project keys "for convenience".
- Automatic public sharing without an explicit share ceremony.
- Replacing desktop recovery keys with SMS/email account recovery of content keys.

## A2. Object model

### A2.1 Logical objects (client)

| Object | Description |
|---|---|
| **Account** (Phase 3) or **Sync identity** (Phase 1) | Who may enrol devices; not a content key |
| **Vault** | Root crypto domain for one creative identity (maps to desktop area key / project-key concepts) |
| **Device** | One enrolled installation (desktop profile or web origin+profile) with a device keypair |
| **Project tip** | Current head pointer for a project branch (encrypted project document blob id + generation) |
| **Branch** | Named divergent tip (default `main`; conflicts may create `conflict-<id>`) |
| **Blob** | Immutable content-addressed ciphertext object (project snapshot, media file, or chunk pack) |
| **Chunk** | Fixed-size MMENC2 ciphertext unit (default 64 KiB plaintext → sealed chunk) inside a blob |
| **Manifest** | Encrypted index listing blob ids, sizes, and roles for a project generation |
| **Share** (Phase 3) | Capability to unwrap a subset of keys for a guest; time-boxed |

### A2.2 Identifiers

| Id | Form | Visibility to server |
|---|---|---|
| `vaultId` | 16 random bytes (hex) | Yes (opaque) |
| `deviceId` | 16 random bytes | Yes |
| `blobId` | `sha256(ciphertext_bytes)` or `sha256(MMENC2_file)` | Yes (content-addressed; no plaintext) |
| `projectId` | 16 random bytes, stable per project | Yes (opaque); optional salted hash if Phase 1 folder naming must not leak |
| `generation` | monotonic u64 per branch | Yes |
| `chunkIndex` | u32 | Only inside client; server stores opaque blob bytes |

### A2.3 Blob kinds (encrypted payloads)

1. **Media blob** — full MMENC2 file (same format as `src/main/chunked.ts`: magic, version, chunk log2, domain, file id, nonce prefix, then GCM chunks). Domain key is the vault media key (or project media key); file key = HKDF-SHA256(domainKey, fileId, `mm-file-v2`).
2. **Project document blob** — sealed project JSON (existing protected-project envelope or MMENC1-style AES-GCM under project key).
3. **Manifest blob** — sealed list `{ role, blobId, size, fileId? }[]` under project key.
4. **Key directory blob** — sealed map of wrapped keys for this vault (see A3); may be split per device.

Plaintext project names and media titles live **only** inside sealed blobs unless the user opts into a **local** display cache.

## A3. Keys and wrapping

### A3.1 Key hierarchy

```
vaultRootKey (256-bit, random)
├── mediaDomainKey     = HKDF(vaultRootKey, info="mm-cloud-media-v1")
├── projectKey[projectId]  (random per project; wrapped under vaultRootKey)
└── manifestKey        = HKDF(projectKey, info="mm-cloud-manifest-v1")   // or use projectKey directly

deviceKeyPair (per device)
└── deviceWrap(vaultRootKey)  // vaultRootKey encrypted to device public key
recoveryWrap(vaultRootKey)   // existing recovery-key design; user-held
```

**Per-file keys** remain as in MMENC2 (derived from domain + file id). The server never receives `vaultRootKey`, project keys, or file keys in plaintext.

### A3.2 Per-device wraps

- On enrol: device generates keypair (recommended: X25519 + AES-GCM wrap, or WebCrypto ECDH P-256 if web parity requires it — **open crypto suite decision**).
- `vaultRootKey` is wrapped to `devicePub`.
- Changing password on one device re-wraps locally; other devices keep working via their device wraps.
- **Revocation:** remove device wrap from the key directory and push a new directory generation; revoked device cannot decrypt new directory. Optional: rotate `vaultRootKey` (expensive: re-wrap all project keys; media blobs unchanged if mediaDomainKey is re-derived from new root via stored wrapped mediaDomainKey — prefer wrapping `mediaDomainKey` separately so root rotation does not rewrite S3 objects).

**Codex decision (safest):** store separately wrapped `mediaDomainKey` and per-`projectKey` under the current vault root wrap set, so device revocation + root rotation rewrite **key directory only**, not media ciphertext.

### A3.3 Recovery

- Recovery key unwraps `vaultRootKey` (same user promise as [docs/SECURITY.md](../SECURITY.md): without it, forgotten passwords cannot be recovered by Mirage).
- Phase 3 account password resets **authentication only**; they must **not** reset content keys.
- Lost all devices + lost recovery key ⇒ ciphertext retained until retention expiry but **unrecoverable**.

## A4. Content-addressed encrypted chunks

- Upload unit is an **opaque blob** whose id is a hash of the ciphertext (or of the complete MMENC2 file bytes).
- Deduplication is across one vault only (same ciphertext ⇒ same id). Cross-user dedupe is **forbidden** (would leak equality).
- Partial transfer: HTTP-style range or multipart upload of blob bytes; integrity checked by full hash on complete.
- Clients may also sync **chunk packs** (concatenated sealed MMENC2 chunks + offset table) for huge files; pack format is an implementation detail behind the blob id.

## A5. Device enrolment and revocation

| Step | Action |
|---|---|
| Enrol new device | User unlocks an existing device or recovery key → wraps vault keys to new `devicePub` → append device record `{deviceId, pub, label, created}` in sealed key directory + plaintext device list for UX (`label` is user-chosen; optional) |
| List devices | Show labels from local sealed directory; server may store only `deviceId` + wrap blob id |
| Revoke | Delete wrap; bump directory generation; optionally push tombstone so revoked client wipes local keys |
| Compromised device | Revoke + rotate vault root wraps; force re-login |

Phase 1 (own cloud): enrolment state lives in a well-known encrypted folder (e.g. `MirageSync/vault/<vaultId>/`). No Mirage account required.

## A6. Sync algorithm (offline-first)

1. **Local authority:** edits always commit to local storage first (desktop project file / web OPFS).
2. **Push:** when online, seal new project generation → upload missing blobs → upload encrypted tip pointer `{branch, generation, manifestBlobId, parentGeneration}`.
3. **Pull:** fetch tip; if `remote.generation > local` and fast-forward possible, download missing blobs and apply; if diverge, go to A7.
4. **Cursor:** per-device sync cursor (last ack generation) stored locally; server may store opaque cursor bytes.
5. **Bandwidth limits:** user setting `maxUploadKbps` / `maxDownloadKbps` / `pauseOnMetered`; scheduler fair-queues blobs; large media deferrable ("project first, media later").
6. **Resumable:** persist in-flight multipart state keyed by `blobId`; retry idempotent PUTs; never leave plaintext staging in synced folders (encrypt then upload; desktop already warns about Library inside OneDrive — sync adapter must write **only** ciphertext into provider folders).

## A7. Conflict handling and branching

Align with project history / branch direction (SW-1):

| Case | Behaviour |
|---|---|
| Fast-forward | Apply remote tip |
| Concurrent edits, auto-merge safe | **Not** claimed for v1 binary project docs — treat as conflict |
| Conflict | Keep local tip; fetch remote tip as new branch `conflict/<deviceShort>-<generation>`; UI offers Compare / Take mine / Take theirs / Keep both (branch) |
| Media blob clash | Immutable content-addressing: two uploads are two blob ids; manifests reference whichever each side needs |
| Tombstones | Encrypted delete records in tip; GC of unreferenced blobs is client-driven with server optional expiry |

v1 does **not** CRDT the full DAW graph. Branching copies are the safe default.

## A8. Metadata the server (or provider folder) may see

**Allowed (minimise further when possible)**

- Opaque ids: `vaultId`, `deviceId`, `blobId`, `projectId`, sizes, timestamps, generation numbers.
- Byte sizes and request counts (billing, abuse).
- Auth subject id (Phase 3) — not content keys.
- Optional user-chosen device label if stored unencrypted (prefer sealed).

**Forbidden**

- Project titles, media names, transcripts, waveforms, thumbnails, plaintext previews.
- Keys, passwords, recovery keys, PINs.
- Equality dedupe across vaults.

**Phase 1 provider caveat:** third-party folder sync may expose file counts and sizes to that provider; document this in UX (same class of warning as SECURITY.md cloud sync folders).

## A9. Threat model (sync)

| Threat | Mitigation |
|---|---|
| Honest-but-curious server / AWS admin | E2E; no plaintext API fields for content |
| Compromised device | Revoke + rotate wraps |
| Malicious share link | Time-box; capability keys; audit log of share creation (metadata only) |
| Rollback of tip | Clients remember last generation; warn on decrement; optional signed tip with device key |
| Blob bitrot | Ciphertext hash id + MMENC2 auth tags on decrypt |
| Abuse / illegal content at rest | Server sees ciphertext only; abuse process is account-level (Part B), not content inspection |
| Traffic analysis | Padding optional later; not v1 |

## A10. Recovery (data)

- Restore vault via recovery key on a new device → download key directory → pull tips → download blobs.
- Partial restore: project-only without media blobs leaves offline placeholders (honest UI).
- SF-31 compatibility: a Phase 1 export can be "folder shaped" so a manual zip of the ciphertext folder remains a backup.

## A11. Phase mapping

| Phase | Transport |
|---|---|
| 1 | Adapter: local folder, Google Drive, Dropbox, OneDrive, S3-compatible (user credentials) |
| 2 | Web/dashboard decrypts same blobs in-browser (WebCrypto) |
| 3 | Mirage API + S3 (Part B); same blob and key directory formats |

---

# Part B — AWS reference architecture (Phase 3)

**Not applied.** This is a paper architecture for owner review. No Terraform/CDK apply, no account.

## B1. High-level diagram

```
User devices (desktop / Mirage Web)
        │  TLS
        ▼
   API (auth, sync tips, device directory pointers, share metadata)
        │
        ├──► Aurora/Dynamo (opaque ids, generations, blob indexes, billing)
        └──► S3 (ciphertext blobs only; block public access)

Optional later: cloud render workers read only blobs the job key can unwrap
(job key wrapped to worker ephemeral key by client) — out of scope for v1 sync.
```

## B2. Components

| Piece | Role | Notes |
|---|---|---|
| **Amazon S3** | Store ciphertext blobs | Versioning on; default encryption SSE-S3/SSE-KMS for *disk* — does not replace E2E |
| **API** | AuthN/Z, tip put/get, multipart initiate, device directory blob pointers, share records | Small surface; no decrypt |
| **Auth options** | (open decision) Amazon Cognito, Auth0, OIDC to owner's IdP, or email magic-link | Auth ≠ content keys |
| **DB** | DynamoDB single-table or Postgres | Tips, blob index `(vaultId, blobId, size)`, device ids |
| **CDN** | Optional CloudFront in front of API only; **not** for arbitrary S3 listing | Signed URLs for blob GET/PUT |
| **Regions** | Primary region open decision; optional CRR for blobs | Document residency |
| **Logging** | API access logs, S3 server access logs | No project names; scrub Authorization |
| **Backups** | S3 versioning + vault-index PITR | Restore is ciphertext restore |
| **Abuse / DMCA** | Account freeze, legal hold on ciphertext objects, notice workflow | Cannot inspect content; process is identity + object retention |

## B3. Auth and sharing

- Login creates an **account** that may create vaults and enrol devices.
- Sharing a project: client wraps `projectKey` to a share capability; API stores `{shareId, vaultId, projectId, expiry, wrappedKeyBlobId}` without plaintext title (title optional sealed).
- Review links (Phase 3): same as share with read-only manifest subset.

## B4. Logging without content

Allow: request id, account id, vault id, blob id, status, bytes, latency.  
Deny: filenames, titles, decrypted errors that echo user media names, Authorization headers, cookies.

## B5. Abuse / DMCA handling (sketch)

1. Notice received → ticket → account match.
2. If required by law/policy: freeze account, retain specified object versions, notify user where legal.
3. No plaintext scan product feature. Hash-based matching across users is **out** (conflicts with A8).
4. Owner legal counsel defines the live policy before public launch (ties to PUBLIC-DISTRIBUTION / legal packet — not decided here).

## B6. Cost model (placeholders)

Owner fills unit prices from current AWS pricing pages. Agents must not scrape/purchase.

Let:

- \(S\) = stored ciphertext GB-month  
- \(E\) = egress GB / month  
- \(P_u\) = PUT/POST/LIST-class requests / month (thousands)  
- \(G_u\) = GET requests / month (thousands)  
- \(A\) = auth MAU  
- \(D\) = DB GB-month + RRUs as applicable  

**Per-user monthly (formula):**

\[
C_{user} \approx S\cdot p_{S3} + E\cdot p_{egress} + P_u\cdot p_{PUT} + G_u\cdot p_{GET} + \frac{C_{API}+C_{DB}+C_{auth}}{N_{active}} + C_{other}
\]

| Symbol | Meaning | Placeholder |
|---|---|---|
| \(p_{S3}\) | USD / GB-month S3 standard | `PRICE_S3_GB_MONTH` |
| \(p_{egress}\) | USD / GB egress | `PRICE_EGRESS_GB` |
| \(p_{PUT}\) | USD / 1k write-class requests | `PRICE_PUT_1K` |
| \(p_{GET}\) | USD / 1k read-class requests | `PRICE_GET_1K` |
| \(C_{API}\) | API GW + compute monthly | `COST_API_MONTH` |
| \(C_{DB}\) | DB monthly | `COST_DB_MONTH` |
| \(C_{auth}\) | Cognito/IdP monthly | `COST_AUTH_MONTH` |
| \(N_{active}\) | Active paying (or free) users in denom | owner |

**Example planning loads (not measurements):** light user 5 GB, 2 GB egress, 10k GET, 1k PUT; heavy 200 GB, 50 GB egress, 200k GET, 20k PUT. Plug into the formula once prices are filled.

### Free / paid tier sketch (owner sets numbers)

| Tier | Storage | Devices | Egress | Notes |
|---|---|---|---|---|
| Free | `FREE_GB` (e.g. draft 5) | `FREE_DEVICES` (e.g. 2) | Soft cap then pause sync | Phase 1 own-cloud remains free forever |
| Creator | `PAID_GB` | more devices | included egress bucket | |
| Pro | higher / pools | team shares | | |

Billing meters **ciphertext bytes** and API usage only.

## B7. IaC plan (not applied)

| Choice | Recommendation | Reason |
|---|---|---|
| Tool | **Terraform** (or CDK if owner prefers TypeScript) | Declarative; plan/apply gated to owner |
| State | Owner-controlled remote state backend | Agents never hold credentials |
| Modules | `network`, `data-s3`, `api`, `auth`, `observability` | Split blast radius |
| Environments | `dev` (owner only), `staging`, `prod` | No agent apply |
| Secrets | AWS Secrets Manager / SSM; CI OIDC to role | No long-lived keys in git |

**Resources (draft list):** S3 buckets (blobs, logs), Bucket policies (deny public), KMS CMK optional, DynamoDB tables / Aurora, API Gateway HTTP API + Lambda (or ECS), Cognito (if chosen), CloudWatch log groups with retention, WAF on API, IAM roles least privilege, CloudTrail for account.

**Apply rule:** only the owner (or an owner-approved human pipeline) runs `terraform apply`. Agent tasks stop at `*.tf` / diagrams in-repo **if and when** a later task Owns those paths; this SPEC does not add IaC files.

## B8. Open decisions (owner)

1. Auth provider (Cognito vs third-party vs custom).
2. Primary region(s) and residency story.
3. Domain name and certificate.
4. Free/paid numeric caps and prices (`FREE_GB`, subscription USD).
5. Whether Phase 3 is required for Mirage Web dashboard (Phase 2 can stay on user's own cloud).
6. Crypto suite for device wraps (X25519 vs P-256 WebCrypto).
7. DMCA/abuse counsel sign-off before public accounts.

## B9. Test doubles (for upcoming code tasks)

| Double | Licence | Use |
|---|---|---|
| In-memory blob store | Own code | Unit tests |
| Local-folder provider | Own code | Phase 1 integration |
| moto (S3) | Apache-2.0 | Optional AWS API mimic — **not** shipped in product |

No AGPL server in product builds.
