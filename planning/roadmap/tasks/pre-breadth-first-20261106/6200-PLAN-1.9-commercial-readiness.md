# Task

Status: queued
Model: sonnet
Id: PLAN-1.9-commercial-readiness

## Goal
Write the queue task files for the approved **1.9.x commercial readiness** releases (licensing, code signing, beta hardening, 1.0 transition) from docs/ROADMAP.md, feature-inventory LIC-* rows and docs/spec/2026-11-03-public-1.0-transition.md (planning only, numbers 6201-6299). Only work that needs no purchase or subscription is queued as implementation (Free/Pro entitlements, activation flow, device limits, offline grace, staged release, beta hardening, signing pipeline prepared but unsigned); every purchase (code-signing certificate, JUCE tier, any service) is listed in the report as an owner decision and never bought or signed up for. Haiku by default; sonnet for licensing/activation security, signing pipeline, release QA; per-release sonnet review before QA. Put the commit rule into every generated task. Preserve published version numbers and updater compatibility.

Hardware accessibility (owner 2026-11-04 17:33; planning/roadmap/ADDENDUM-HARDWARE-ADAPTIVE-2026-11-04.txt): installer size budget, optional components (Connect, AI models, instrument libraries), efficient updates, and minimum/recommended specs published only from measurements.

Order (owner 2026-11-04 17:35): commercial readiness runs after everything else is complete (after Image Studio 1.8.x), as releases 1.9.x. It was 1.7.x in docs/ROADMAP.md; Live Studio is now 1.7.x and Image Studio 1.8.x.

Scalability/formats/AI (owner 2026-11-04 17:41; planning/roadmap/ADDENDUM-SCALE-FORMATS-AI-2026-11-04.txt): review codec and format licences (HEVC, AAC, ProRes and others in use) before commercial sale.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): decide whether to drop the Linux/macOS "beta" labels and confirm macOS signing status (PQ-5) and list for the owner, never buy: Apple Developer Program, Linux packaging/signing costs, translation services, any crash-report/diagnostics upload endpoint. Privacy policy text must describe PQ-1 (local only, user-saved diagnostics).

Suite-first order (owner 2026-11-06; planning/roadmap/OWNER-REORDER-2026-11-06.txt): this studio now follows 1.6.31 and reuses the finished shared foundations: 1.6.14 Documents, 1.6.15 AI foundation, 1.6.16 capture engine, 1.6.17 colour, 1.6.18 effects, 1.6.19 compositing, 1.6.26 tracking. Map any old 1.6.10+ number in notes or addenda through that file.

Future plans (owner 2026-11-06): list planning/roadmap/FUTURE-PLANS.md in the 1.9 report as the post-1.0 backlog; do not schedule them without owner approval.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): also plan PQ-10 security review before 1.0 (adversarial tests; findings fixed or owner-accepted), PQ-11 user manual + simple website (costs listed for the owner, never bought) and PQ-12 repository backup with a restore test.
