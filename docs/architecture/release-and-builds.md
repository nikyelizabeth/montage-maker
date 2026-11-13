# Release and builds

## Where to start

1. Automated release: [`planning/release-auto.ps1`](../../planning/release-auto.ps1) (only authorized publisher)
2. Package script: [`scripts/dist.mjs`](../../scripts/dist.mjs) — agents **never** run `npm run dist:stable`
3. Native build: `npm run build:native` → [`scripts/build-native.mjs`](../../scripts/build-native.mjs)
4. Codec / FFmpeg policy: [`docs/CODEC-LICENSING.md`](../CODEC-LICENSING.md), [`docs/DEPENDENCIES.md`](../DEPENDENCIES.md)
5. Licensing split decision: [`planning/roadmap/DECISION-2026-11-06-licensing-split.md`](../../planning/roadmap/DECISION-2026-11-06-licensing-split.md)
6. ASIO legal status: [`planning/legal/ASIO-STATUS.md`](../../planning/legal/ASIO-STATUS.md)
7. Public distribution hold: [`planning/legal/PUBLIC-DISTRIBUTION.md`](../../planning/legal/PUBLIC-DISTRIBUTION.md)

## Dev builds (private)

Owner schedule (CURRENT-RULES): private **dev builds** at **10:00, 14:00, 18:00, 22:00** when `develop` changed, **and** after a user-visible **major** feature.

- Major feature final commit subjects include `[major]` (never on fixes/docs/refactors).
- Publish only to the **private** releases repo; never change repo visibility; drafts until public OK exists.
- Manager may trigger `DEVBUILD-NOW` between sessions when the tree is clean (not during QUIET).
- Channel identity: Dev vs Stable separate AppData (`src/main/channel.ts`).

Essential checks for speed; numbered milestone releases get fuller QA.

## Release-auto stages (milestone)

`release-auto.ps1` runs in the **main checkout** (not this worktree): merge/test/build/tag/publish. Agents do not publish, push tags, or edit `..\montage-maker` by hand.

Typical gate chain (manager queues; agents do not promote queue files):

1. Dependency / prep tasks as required for the version  
2. **REVIEW-*** / **QA-*** (typecheck, full tests, build, native, harness, `audit:release`, `health:check` when present)  
3. **PREP-*** then **R-release-*** (runner invokes release-auto)  
4. Copy `planning/release-result.md` into the report when finishing an R-* task  

Unresolved critical/high data-loss, security, rendering, recording-loss, or plugin-security bugs block publish.

FFmpeg gate (when wired): refuse unless `ffmpeg -version` identifies the Montage Mirage build and corresponding source archive exists under `artifacts/ffmpeg/…`.

## FFmpeg profiles: private vs public-safe

| Profile | Intent |
|---|---|
| **Private / internal** | Full capability builds used in private development (may include GPL components historically used for encode) |
| **Public-safe (release)** | Owner 2026-11-13: **LGPL**, **no x264/x265/GPL** in release packages; remove remaining libx264 call sites for that profile; no `ffmpeg-static` in release packages; release gate blocks GPL/x264/x265 |

Defaults and encoder matrices must not be silently changed for “licensing convenience” without owner decision. OS encoders (e.g. Media Foundation) may be preferred for H.264/HEVC/AAC in product policy tasks — that is not a patent clearance claim. Keep codec identity accurate in diagnostics/docs even when UI uses friendly names (e.g. Edit master (MOV)).

Evidence and notices: `docs/CODEC-LICENSING.md`, `docs/codec-evidence/`, shared notices modules.

## ASIO-off rule

- CMake ships with **`JUCE_ASIO=0`** (`native/audio-service/CMakeLists.txt`).
- Internal ASIO integration/testing allowed when SDK is present via `MM_ASIO_SDK_DIR` — **never commit ASIO SDK files**.
- **Never publish or share an ASIO-enabled build** until `planning/legal/ASIO-EXECUTED` exists (owner confirms).
- WASAPI must stay supported always.

## Licence gates

- Proprietary product: no GPL/AGPL **in product builds** without licensing review + owner agreement; LGPL only dynamically linked and replaceable; MIT/BSD/Apache fine.
- Record licences in `docs/DEPENDENCIES.md` / `docs/policies/dependencies.md`.
- Features blocked by licence → **DEFERRED** (keep interface; list in deferred-features docs) — never silent removal.
- No purchases, account creation, or attorney engagement by agents — log “needs owner”.
- Patent-sensitive copied features: follow `planning/legal/PATENT-CHECKLIST.md` (agents do not read patents themselves).

## How to change X safely

| Change | Gate |
|---|---|
| New dependency | Public npm only; record licence; `npm audit --omit=dev`; lockfile commit |
| FFmpeg build flags / encoders | Owner for distribution profile; update CODEC-LICENSING + notices |
| ASIO-on publish | Blocked until ASIO-EXECUTED |
| Stable packaging | Never from agent lanes |
| Public GitHub release | Blocked until PUBLIC-RELEASE-OK |

## How it's tested

- Release QA task: full `npm test`, `build`, `build:native`, `test:native`, harness subset, `qa:ui` PR matrix, `audit:release`, `health:check`
- Smoke start of the built app is part of release-auto
- Native timing soaks under QUIET when measuring RT performance

## Rules you must not break

- Only `release-auto.ps1` publishes; no hand tags from agents.
- Never touch Stable 1.2.0 install/data paths.
- Never weaken security/QA gates to ship.
- Dev builds must not silently break Stable users’ data (migrations: backup, read-only fallback, isolated risky schemas).
