# Cloud processing and encryption model

Date: 2026-11-06. Status: approved planning constraints from RH-3; implementation, provider selection and production migration are not authorized by this ADR. Web work remains unscheduled after 1.0 (FP-34). Desktop is primary for 1.x.

Sources: [review hardening](../roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt), [Web readiness](../spec/architecture-readiness.md#web-readiness-owner-2026-11-06-0346-the-suite-will-likely-become-web-hosted-later-eg-on-aws-fp-34), and [security policy](../SECURITY.md). Existing desktop limitations remain documented in SECURITY.md; this ADR does not claim that future protections already exist.

## Decision and trust boundaries

Use exactly three user-visible mode names. A storage encryption claim must distinguish who can decrypt during processing. No server-decryptable job, attested or otherwise, may be described as end-to-end encrypted processing.

| Mode | Eligible content | Who processes plaintext | Persistent cloud storage |
|---|---|---|---|
| E2E storage | Default for protected content; also available for ordinary content | Authorized user devices: desktop, explicitly paired companion, or capable browser | Ciphertext only, with client-held keys |
| Authorized cloud processing | Explicit opt-in for each job; protected profiles may disable it completely | A specifically authorized isolated worker for a bounded job | Encrypted inputs/outputs; no plaintext caches, spill, logs or snapshots |
| Standard cloud | Non-protected projects only; explicit opt-in | Cloud service within its declared policy | Provider-managed encryption at rest; **not end-to-end** |

All modes need authenticated transport, authorization and per-profile isolation. TLS and provider encryption at rest alone are not E2E storage. Existing settings never silently select a less protective mode. A mode change does not convert an existing project or relax its protection classification.

## Key hierarchy and recovery

- Each device has an identity and encryption key pair. Private keys remain in that device's protected key storage. Device authorization, revocation and recovery are separate from account login; resetting an account password must not give the service protected-content keys.
- A random profile root key protects the private profile index and wraps project keys. Each project has an independently generated content key; its blobs, thumbnails, analysis indexes, operation log and backups use domain-separated subkeys or separately wrapped random keys. No raw device/profile/project key appears in telemetry, URLs, command lines or application logs.
- Sync stores ciphertext and wrapped keys. An authorized device wraps keys for another explicitly approved device. Public-key substitution by a compromised service must be detectable through authenticated device approval and key-change verification; do not rely on the account server alone as the trust root.
- Recovery uses a user-held recovery secret or an explicitly approved recovery device. The server may store encrypted recovery envelopes, never sufficient secrets to unwrap them. Lost devices and lost recovery material can mean permanent loss; explain that before enabling protection. No server master recovery key or support bypass.
- A cloud job uses fresh random per-job keys, separate from long-lived profile/project keys. The client prepares an immutable minimal input bundle and encrypts that bundle to the job key. A worker receives no profile index, master keys, unrelated source files or broadly scoped storage credentials. Large-file implementations may wrap scoped per-object content keys only after a reviewed leakage analysis; never grant a project root key as a shortcut.
- Job output is sealed to a client-controlled output key or device public key established by the client. The worker does not need the user's private key. The client validates output and stores it under its normal project hierarchy before acknowledging durable completion.
- Rotation and revocation affect future authorization and envelopes; they cannot retract plaintext previously received by a device, worker or sharing recipient. Preserve recoverable encrypted backups under a documented retention policy. Never delete the only usable old key before verifying migrated copies and recoverability.

## Authorized job lifecycle

1. Preflight locally identifies input assets, derived data, purpose, provider/region, worker identity, operation/version, expected cost, resource limits and retention. Show a reviewable manifest and refuse cross-profile references. A protected-profile policy can refuse cloud processing before any upload.
2. Ask for an explicit confirmation for this job and its exact input manifest. Consent is purpose-bound, time-limited and non-transferable; retries that change inputs, provider, policy or operation require a new confirmation. A queued job cannot execute from an old unlocked session after lock or consent revocation.
3. Upload only encrypted bundles through scoped expiring object capabilities. Start an isolated worker with no general network access, no persistent plaintext volume, no inherited credentials and bounded CPU/memory/time. Any required model/software must be licence-reviewed and pinned in the manifest.
4. Where feasible, use an attested confidential-computing worker. The client verifies evidence bound to a fresh nonce, expected code measurement, configuration and ephemeral worker public key before releasing a key encrypted to that worker. Provider branding is not attestation. If the required policy cannot be verified, refuse the job; never silently fall back to an ordinary server. Specific technology remains a later feasibility and owner cost decision.
5. The worker decrypts only the consented inputs in memory, processes with bounded access and encrypts outputs to the client key. Disable plaintext swap, crash dumps, tracing, debug snapshots and temporary spill. A job whose executor requires plaintext disk spill is unavailable for protected inputs until a reviewed compliant executor exists.
6. Return encrypted output plus manifest/checksums and a minimal signed job receipt. The client authenticates and validates the output, rejects unexpected paths/assets/versions, records provenance and commits through validated project operations with preview and undo. Failure leaves the original project and inputs intact.
7. On completion, cancellation, lock, revocation, expiry, worker loss or error, revoke capabilities, stop the worker and destroy job keys and memory state. A bounded worker lease prevents unlimited offline work when the client disappears. Remote acknowledgement records an observed action; it is not proof that a malicious worker forgot plaintext. Cancellation cannot undo disclosure that already happened.
8. Retry only from intact encrypted inputs with a new worker and fresh keys/authorization as required. Clean up encrypted temporary bundles under the chosen retention policy. Audit failure separately from successful output; never label a job complete merely because a worker accepted it.

The audit receipt contains opaque job/profile references, consent policy/version, operation and input-manifest digest, worker measurement, timestamps, expiry and outcome. Detailed source names, transcript text, prompts and media stay in the encrypted client audit record. Server-visible metadata is minimized; do not publish plaintext content hashes that enable known-file confirmation. Audit receipts cannot prove absence of exfiltration.

## Capabilities by mode

| Capability | E2E storage | Authorized cloud processing | Standard cloud |
|---|---|---|---|
| Render and AI | Local desktop/companion or browser where capability exists | Only consented job inputs and outputs, no hidden provider chaining | Server processing for ordinary projects, declared providers and costs |
| Search and analysis | Encrypted index synced; decrypted and queried on client | Bounded job builds encrypted index; ordinary server cannot search plaintext later | Server index allowed under disclosed retention and access policy |
| Thumbnails and previews | Generate/decrypt on client; sync encrypted derivatives | Explicit derivatives in job manifest; return encrypted | Server generation/cache under disclosed policy |
| Collaboration | Explicit participant/device key grants; encrypted operation sync; conflict/revocation design still required | Bounded transformation, not a standing collaboration decryption grant | Server-mediated ordinary project collaboration |
| Sharing links | Explicit recipient grant or client-decrypted encrypted link; keys must not reach server logs, analytics or referrers | Job authority does not authorize a public link or publication | Explicitly enabled ordinary sharing; clear visibility/expiry/revocation |

In E2E storage an account service may coordinate ciphertext synchronization and opaque notifications; it cannot inspect protected search terms, media, operation bodies, comments or previews. Do not implement server plaintext indexes as an optimization. Public or non-encrypted export is a separate explicit disclosure with a destination warning, never an automatic consequence of collaboration or a successful job.

Paired desktop companions require explicit user pairing, authenticated origin checks, per-capability grants, revocation and replay protection. No open localhost API. Remote control must not bypass desktop lock, profile unlock, recording-safety or filesystem brokers. Unsupported browser/native capabilities are shown honestly; no fabricated parity.

## Threat model and residual exposure

| Threat | Required boundary | Residual risk / verification |
|---|---|---|
| Storage/control-plane compromise | No long-lived content keys; authenticated ciphertext/manifests; device approval independent of service key substitution | Deletion, rollback, traffic analysis and denial of service remain possible; client rollback detection and recoverable backups needed |
| Malicious insider | Least-privilege opaque storage, scoped job grants, no content in support tools/logs | Insider can observe permitted metadata; worker mode deliberately introduces a processing trust boundary |
| Compromised worker | Minimal bundle, isolation, egress denial, verified attestation where required, short lease, independent output validation | Worker has plaintext during processing; attestation is not an absolute guarantee against runtime bugs or side channels |
| Metadata leakage | Opaque randomized identifiers, encrypted filenames/indexes, minimized size/timing/region/access records | Ciphertext sizes, timing, membership and billing can leak activity; padding/batching trade-offs remain open |
| Compromised device/browser code | Trusted signed client distribution, locked key storage, origin/capability boundaries | An authorized compromised endpoint can read unlocked data; web server compromise may serve malicious client code, so E2E claims require a reviewed client delivery/integrity model |
| Malicious content/model/output | Bounded parsers, isolated workers, validated operations and output manifest, no arbitrary project script execution | Model/prompt injection must not change grants, trigger publication or read additional files |

No mode claims to protect against every compromised endpoint or an attacker filming the user's screen. Platform provider terms, regions and retention must be reviewed before implementing an adapter; this ADR makes no current vendor security or compliance claim.

## Exact UI wording rules

- Mode labels are **E2E storage**, **Authorized cloud processing**, **Standard cloud**.
- E2E description: "Protected files stay encrypted on the server. Processing happens on your devices."
- Authorized job confirmation: "Allow cloud processing for this job? This worker can read the listed inputs while it processes them. This processing is not end-to-end encrypted." Show provider, inputs, purpose, region, estimated cost and retention before **Allow this job** / **Cancel**. Never use a preselected approval or a global protected-profile consent substitute.
- Standard description: "Standard cloud — not end-to-end. The service can read and process this project." Protected projects cannot select this mode.
- Policy refusal: "Cloud processing is disabled for this protected profile. Choose processing on your device."
- Verification refusal: "The worker could not be verified. No job key was sent." Use only when the client actually withheld it; after disclosure say the job failed after authorization and retain its audit record.
- Completion distinguishes "Encrypted output received" from "Output saved to your project"; do not show either without its corresponding verified event. No attestation or encryption badge implies legal certification.

## Release gates and owner decisions

No service is purchased, account created, SDK installed or cloud endpoint enabled here. Implementation requires the applicable architecture/migration gates and a separate review of provider, licence, cost and threat-model details. The 1.9 web ADR must build on this decision; FP-34 implementation remains unscheduled.

Before shipping, prove fail-closed consent/expiry/replay checks; no keys sent on failed attestation; malicious/changed manifests rejected; profile/decoy/lock isolation; no plaintext spill/log/index/temp artifacts; cancellation/worker-kill/lease-expiry recovery; old-project/newer-format safety; key loss/recovery/revocation; corrupted output rejection; encrypted backup restore; and honest mode wording in every workflow. Until then these are design requirements, not passing test claims.

Owner decisions remain: provider/regions and hosting/bandwidth/egress costs; confidential-worker availability, attestation root/update policy and cost; retention/padding/quotas; device verification and recovery UX; offline collaboration conflicts and membership revocation; encrypted sharing-link key delivery; browser client integrity/update trust; key-destruction evidence and incident response; legal/provider terms. Safest current default is no cloud processing and no implementation commitment.
