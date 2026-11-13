# Mirage Web and Mirage Cloud — overview

Status: planning index (docs only). Owner-approved direction:
[planning/roadmap/ADDENDUM-CLOUD-AND-WEB-2026-11-12.md](../../planning/roadmap/ADDENDUM-CLOUD-AND-WEB-2026-11-12.md)
(2026-11-12). **Mirage Web comes first** (owner 19:34 PT).

## Documents

| Doc | Contents |
|---|---|
| [mirage-web-local-first.md](mirage-web-local-first.md) | **Phase 0 detail:** renderer/shared reuse, main-process replacements (OPFS, WebCodecs, AudioWorklet, WebCrypto/MMENC2), PWA, Quick MVP, performance budget |
| [mirage-cloud.md](mirage-cloud.md) | **Part A** E2E sync protocol (object model, chunks, device wraps, conflicts/branching, resumable, metadata minimisation, threat model). **Part B** AWS reference (S3 ciphertext, API, auth options, cost formulas with placeholders, free/paid sketch, IaC plan not applied) |
| [docs/SECURITY.md](../SECURITY.md) | Desktop encryption, recovery keys, MMENC2 behaviour that cloud/web must preserve |
| SF-31 (suite addendum) | Optional encrypted backup to **user's own** cloud folder; no Mirage server — Phase 1 sync upgrades this |

## Phases (do not reorder)

| Phase | Product | Spec anchor |
|---|---|---|
| **0** | Mirage Web local-first Quick editor | mirage-web-local-first.md |
| **1** | Encrypted sync via user's own cloud (Drive/Dropbox/OneDrive/S3-compatible) | mirage-cloud.md Part A |
| **2** | Web + phone dashboard over that encrypted store | WebCrypto decrypt; same blobs |
| **3** | Mirage Cloud on AWS (accounts, S3 ciphertext, sync API, sharing, optional cloud render later) | mirage-cloud.md Part B |

## Invariants (all phases)

1. Encrypt on device before upload; servers/providers see ciphertext + minimal opaque metadata.
2. Keys never leave devices except user-held recovery material.
3. No agent creates AWS accounts, deploys, or buys domains/certs.
4. Licence-clean product path; permissive test doubles only.
5. Do not fake desktop-only capabilities (VST, ASIO, native RT DAW) in the browser.

## Groundwork now (no cloud cost)

- **Docs (this task):** architecture specs above.
- **Code (later lane B):** storage-provider abstraction + E2E sync engine core against **local-folder** and **in-memory** providers only (see addendum "Start now"). Depends on Part A of mirage-cloud.md.

## Filename mapping

Task Goal also listed `docs/spec/cloud-sync-e2e.md`, `docs/spec/cloud-aws-reference.md`, and report `SPEC-cloud-sync-e2e-and-aws.md`. Lane B **Owns** bind to the `mirage-*` paths in this folder and `planning/reports/SPEC-mirage-web-and-cloud.md`. Content is not omitted: sync = mirage-cloud.md Part A; AWS = Part B.
