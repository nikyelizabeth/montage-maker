# Task

Status: queued
Model: haiku
Id: PLAN-1.8.9

## Goal
BREADTH-FIRST ORDER OVERRIDE (owner 2026-11-06 03:35; planning/roadmap/RELEASE-MAP.md and planning/roadmap/OWNER-BREADTH-FIRST-2026-11-06.txt): this file is now release **1.8.9 Image design** (source: 5900-PLAN-1.8.2.md). This override wins over any version number, file-number range or gate name further down. Version numbers inside notes below come from earlier maps: resolve them by milestone name through RELEASE-MAP.md.
File names: tasks 5155-5190 (steps of 1-5), review `5195-REVIEW-1.8.7.md`, gates `5197-QA-1.8.7.md`, `5198-prep-1.8.7.md`, `5199-R-release-1.8.7.md` (Kind: release, Version: 1.8.9). If this release must be split, the second part uses prefixes `5199za`, `5199zb` ... with gates `5199zw-REVIEW`, `5199zx-QA`, `5199zy-prep`, `5199zz-R-release`, and RELEASE-MAP.md is updated.

Scope = the source plan MINUS what 1.7.3 already delivered (IM-1 thumbnail maker, IG-7 social templates, basic typography): advanced typography, paths, layer styles, IM-11 animated images, IM-12 mockups, IM-13 print tools, IG-8 collage, IG-12 vector tools, IG-15 pixel art, and the gap-closer G9-IMG-2 16/32-bit and HDR editing.

Write the queue task files for release **1.8.2 Image Studio graphic design** (planning only, numbers 5901-5999). Source: planning/roadmap/ADDENDUM-IMAGE-STUDIO-2026-11-04.txt (its 1.8.2 section = this 1.8.2 release), ADDENDUM-ENGINE-ARCHITECTURE-2026-11-04.txt, the assessment https://claude.ai/artifact/CXRjkRRU8v85PXSsQSuvQB, docs/ROADMAP.md, earlier reports. Start only after the 1.7.x Live Studio releases are published unless the owner reorders; otherwise Result: waiting and stop.
Rules: reuse the Visual Operation Registry, render plan, document/link model, colour policy and resource tiers (Stage A), the crop editor, AI Enhance models, keyring/crypto, jobs and Library; never duplicate an operation; offline/cached paths for video paint/retouch work without GPU adoption; still masks are not video masks (tracking/propagation marked partial until verified); no untested platform/format claims (PSD fidelity documented). Haiku by default; sonnet for the document format/migrations, GPU/tile engine, linking/caches, protected storage, AI model licensing, release QA; per-release sonnet review before QA; Kind: release, Version: 1.8.2. Put the commit rule into every generated task.

Hardware accessibility (owner 17:33): tier features by measured hardware class (camera count, resolutions, tile sizes) with automatic limits and clear messages; offline fallbacks where real-time is impossible; never require a GPU for core features.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): add one task for this release's onboarding steps + help pages (PQ-4, once its foundation exists in 1.6.12) and one for i18n extraction of the areas this release touches (PQ-3); new formats follow PQ-2; new processes register with PQ-1. These do not count toward the split limit.
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.10 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

Suite-first order (owner 2026-11-06; planning/roadmap/OWNER-REORDER-2026-11-06.txt): this studio now follows 1.6.31 and reuses the finished shared foundations: 1.6.14 Documents, 1.6.15 AI foundation, 1.6.16 capture engine, 1.6.17 colour, 1.6.18 effects, 1.6.19 compositing, 1.6.26 tracking. Map any old 1.6.10+ number in notes or addenda through that file.

Demo project (owner 2026-11-06; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt PQ-7): add one task for this release's small licence-clean demo project showing what is new (Help > What's new).

Documents/Image (owner 2026-11-06 02:29; planning/roadmap/ADDENDUM-DOCS-IMAGE-2026-11-06.txt): also write tasks for IM-1 thumbnail maker, IM-11 animated images, IM-12 mockups, IM-13 print tools.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): the FIRST task of this release is a PQ-8 dependency refresh within current majors; the QA gate file must run `npm run audit:release` (PQ-8) and `npm run bench:budgets` (PQ-9) as blockers per the addendum.

Image improvements (owner 2026-11-06 03:22; planning/roadmap/ADDENDUM-IMAGE-PLUS-2026-11-06.txt): also write tasks for IG-7 social templates + carousel splitter, IG-8 collage maker, IG-12 vector shape tools, IG-15 pixel art mode.
If this release exceeds the size target, split it by user-visible slice and update planning/roadmap/RELEASE-MAP.md (later unpublished 1.8.x numbers shift).

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt): QA gates run RH-1 restore + crash drills (long randomized run in stabilization releases); plugin/extension/browser-source work follows RH-2; anything cloud/web follows the RH-3 encryption model.
