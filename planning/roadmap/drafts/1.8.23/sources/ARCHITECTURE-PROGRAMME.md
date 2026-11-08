# Architecture programme — dependency estimate 2026-11-06

Status: planning estimate, not a delivery commitment or an adoption approval. One task is1–3h; ranges cover uncertainty and split into bounded checkpoints. These estimates are additive effort, not wall-clock scheduling; no agent delegation or staffing assumption. Existing owner estimate4–7 months foundational effort and possible1.0 movement2–4 months remain estimates. Music Studio1.6.7..1.6.12 is undisturbed. Later feature releases may be split or delayed while working implementations remain usable.

Read the target ADR set, current RELEASE-MAP and module contracts. Assemble proven components; own thin integration/safety. Do not infer a production gate pass from design approval, a feature flag or successful isolated prototype.

| Item | Category | Bounded deliverable | Dependencies | Tasks (1–3h each) | Milestone | Status category | Gate |
|---|---|---|---|---|---|---|---|
| D01 | 1 design/contracts | Module/engine/authority boundary contracts | none | 3–5 | now;1.6.13 | TARGET | none |
| D02 | 1 design/contracts | Transaction/snapshot/variation and open-format contracts | D01 | 4–7 | 1.6.13;1.8.4 | TARGET | G-DATA/G-MIGRATE later |
| D03 | 1 design/contracts | Blob/key/index/temp/backup protection threat model | D01 | 4–6 | 1.6.13 | TARGET | G-DATA/G-MIGRATE later |
| D04 | 1 design/contracts | Versioned IPC/capability/headless contracts | D01 | 3–5 | 1.6.13 | TARGET | service adoption gate later |
| D05 | 1 design/contracts | Benchmark/fixture/golden/restore protocol | D01,D02,D03 | 3–5 | 1.6.13;GPU prototype | TARGET | all adoption gates |
| F01 | 2 compatible foundations | Boundary/map enforcement per clean area | D01 | 4–7 | now;1.6.13 | APPROVED IMPLEMENTATION | none; ratchet |
| F02 | 2 compatible foundations | Offline flags, read/export-safe kill switches | D01 | 3–5 | 1.6.13 | APPROVED IMPLEMENTATION | not a migration gate substitute |
| F03 | 2 compatible foundations | Redacted tracing/resource reporting outside RT callback | D04 | 4–6 | 1.6.13 | APPROVED IMPLEMENTATION | none |
| F04 | 2 compatible foundations | Shadow transactions/snapshots on disposable fixtures | D02,D03,F02 | 6–10 | 1.6.13 | APPROVED IMPLEMENTATION | G-DATA before real new-data adoption |
| F05 | 2 compatible foundations | Scoped blob/index adapter using existing encryption contracts | D03,F02 | 6–10 | 1.6.13 | APPROVED IMPLEMENTATION | G-DATA before real adoption |
| F06 | 2 compatible foundations | Compute admission and priority extension by service | F03 | 4–7 | 1.6.13;1.6.17 | APPROVED IMPLEMENTATION | record/stream safety |
| E01 | 3 experiments | SQLCipher/operation replay/variation feasibility | D02,D03,D05 | 8–12 | 1.6.13;1.8.4 | EXPERIMENT | G-DATA |
| E02 | 3 experiments | Libav service decode/scrub/cache/copy measurements | D04,D05 | 12–18 | 1.6.13;1.8.2 integration | EXPERIMENT | G-MEDIA |
| E03 | 3 experiments | OCIO/ICC/HDR CPU/GPU transform evaluation | D05 | 7–11 | 1.6.14 | EXPERIMENT | shared-colour acceptance; G-GPU if switched |
| E04 | 3 experiments | WebGPU per-op parity, device-loss and hardware fallback | D04,D05,E03 | 15–25 | GPU prototype before1.6.16 | EXPERIMENT | G-GPU |
| E05 | 3 experiments | Capture A/B/C backend and crash-safe writer torture lab | D04,D05,F06 | 15–25 | capture prototype before1.6.17 | EXPERIMENT | G-CAPTURE |
| E06 | 3 experiments | TextSpec multilingual layout/export golden evaluation | D05 | 4–8 | text evaluation before1.6.15 | EXPERIMENT | G-TEXT if new engine needed |
| E07 | 3 experiments | Document editor transaction and pagination/PDF evaluation | D02,D05,E06 | 4–6 | document evaluation before1.6.18 | EXPERIMENT | G-DOCS |
| M01 | 4 data/project migration | New-data adoption decision brief and owner review | E01,F04,F05,T01 | 1–2 | 1.6.13 | PRODUCTION MIGRATION | G-DATA; needs owner |
| M02 | 4 data/project migration | Copy-only converter, manifest/verifier and interrupted-write recovery | D02,D03,E01,F04,F05 | 8–13 | 1.6.13;1.6.18 | APPROVED IMPLEMENTATION | fixture-only until G-MIGRATE |
| M03 | 4 data/project migration | Realistic protected/hidden/decoy migration restore and rollback drills | M02,T01 | 7–11 | 1.6.13;1.6.18 | EXPERIMENT | G-MIGRATE |
| M04 | 4 data/project migration | Existing-data conversion decision brief and owner review | M01,M03 | 1–2 | 1.6.13 earliest;may defer | PRODUCTION MIGRATION | G-MIGRATE; needs owner |
| I01 | 5 major engine implementation | Data adoption vertical slices and variation conflict view | M01 approved; M04 approved for existing data | 12–20 | 1.6.13;1.8.4;1.8.11 | PRODUCTION MIGRATION | G-DATA and G-MIGRATE as applicable |
| I02 | 5 major engine implementation | AI worker adapters/model/backend integration | D03,D04,F03,F06 | 10–16 | 1.6.13 | APPROVED IMPLEMENTATION | model/licence checks; no cloud fallback |
| I03 | 5 major engine implementation | Media service production integration per capability | E02,T02,G-MEDIA approved | 15–25 | 1.8.2;earlier only if approved | PRODUCTION MIGRATION | G-MEDIA |
| I04 | 5 major engine implementation | Shared colour pipeline and studio transforms | E03,E06 | 12–20 | 1.6.14;each studio core | APPROVED IMPLEMENTATION | affected engine gates if replaced |
| I05 | 5 major engine implementation | GPU operation migration by bounded reversible slices | E04,T02,G-GPU approved | 18–30 | 1.6.16;later visual releases | PRODUCTION MIGRATION | G-GPU |
| I06 | 5 major engine implementation | Capture writer/backend and recording recovery integration | E05,G-CAPTURE approved | 15–25 | 1.6.17;Live releases | PRODUCTION MIGRATION | G-CAPTURE |
| I07 | 5 major engine implementation | Document editor/operation bridge and pagination | E07,G-DOCS approved | 8–14 | 1.6.18 | PRODUCTION MIGRATION | G-DOCS; G-MIGRATE if existing data |
| T01 | 6 integration/security/regression | S1/S2/S3 realistic fixtures and encrypted restore lab | D03,D05 | 6–10 | 1.6.13;every affected gate | APPROVED IMPLEMENTATION | G-DATA/G-MIGRATE evidence |
| T02 | 6 integration/security/regression | Cross-backend golden, copy/latency/leak and crash lab | D05,F03 | 6–10 | 1.6.14;GPU/media experiments | APPROVED IMPLEMENTATION | G-GPU/G-MEDIA evidence |
| T03 | 6 integration/security/regression | Cross-studio journeys, update/format rollback and soaks | each corresponding slice | 10–16 | each release;stabilizations | APPROVED IMPLEMENTATION | every QA; never quarantine safety tests |

Base estimate: 238–392 bounded tasks, 238–1176 effort hours (wide envelope, not a schedule). T01..03 are explicit integration work; add a separate20–30% uncertainty reserve only to implementation/experiment work where task-level estimates did not already include it, avoiding double-counting tests. Re-estimate after each prototype/gate using actual measured task durations. Third-party tooling/licence/hardware acquisition is excluded and never purchased by agents.

Critical dependency paths: D01→D02/D03→F04/F05/E01→T01→G-DATA; separately M02→M03→G-MIGRATE. G-DATA does not authorize converting old files. D04/D05→E02/T02→G-MEDIA. D05/E03→E04/T02→G-GPU. Capture/text/documents use the already queued prototype/evaluation gates; do not introduce competing engine programmes.

Gate policy: each explicit gate task writes a reproducible decision brief, records measurements/fixture hashes/current comparison/security/recovery evidence, marks needs owner, and ends only that dependent line. Independent compatible tasks continue. Gate refusal or no decision leaves the existing engine/store active indefinitely; do not schedule automatic self-approval. Approval records must identify gate, scope, evidence and owner decision; generic target approval is insufficient.

Acceptance includes S1 per-profile keyed stores/no equality oracle, S2 actual nondeterministic output retention, S3 realistic protected/hidden/decoy/large/incomplete-recording kill/restore/rollback fixtures. No fallback used for recovery is removed. Broader architecture changes require a demonstrated limitation, measured benefit and explicit owner approval.
