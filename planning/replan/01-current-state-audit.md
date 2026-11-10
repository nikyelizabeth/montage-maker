# 01 — Verified current-state engineering audit (2026-11-09)

Agent: claude-opus. Evidence was read from the develop worktree at `89c1f78d`. Nothing was changed outside `planning/replan/`.
Classes used: **Verified** (passing tests or harness output exist), **Built, unverified** (code exists, but no end-to-end or real-app proof), **Planned only** (specs, queue files or placeholders).
A task marked "done" did not count as proof on its own.

## 1. Product surface

The only studio modes in code are `video | music | combined` (`src/shared/workspaceMode.ts:11`).

| Area | Class | Evidence / gaps |
|---|---|---|
| Video Studio (timeline, effects, transitions, export, split/trim, convert, storyboard) | **Verified** (Windows, one PC) | CHECKLIST A1–A11 and B1. Golden tests: `test/export`, `transitions`, `sceneGolden`, `encoderGolden`. Covered by qa:ui. Known partials are in HANDOFF:1019-1072. Only NVENC and x264 encoders were tried; AMD and Intel are untested (HANDOFF:1047,1063). |
| Music Studio / DAW (`FLAGS.musicStudio` on) | **Verified, Windows, no physical hardware** | J1 stages 1–4 and 8 pass (`docs/journeys/results/1.6.8.md`). Native tests 71/71; test:rt passes. Missing: plugin hosting, physical interfaces and controllers, instrument sends and inserts, loudness targets (DAW-FEATURE-MATRIX:9,15). The 64-frame real-time bar has not been met (1 h @64: 77 misses; HEAD commit `89c1f78d`). |
| Music Video ("combined") | **Built, unverified** | UI exists (`CombinedPlayhead`, `CombinedInspectorCard`, `CombinedMusicLanes`). The end-to-end test 3462i has not been run. J1 stage 5 is "not yet available". |
| Image Studio | **Planned only** | `docs/help/image/README.md` is a placeholder. Image *import* for video exists (`src/main/images.ts`). |
| Live / capture / screen recording | **Planned only** | `planning/queue/4099y0-PLAN-capture-prototype.md`. Audio and MIDI recording inside Music is implemented. |
| Documents | **Planned only** | `4199y0-PLAN-documents-model-evaluation.md` |
| Browser / Private Browsing | **Built, partly verified** | `src/main/browser.ts` (1861 lines). Help pages have shots. Menu actions and downloads were not driven in the app (HANDOFF:1000). |
| Player | **Built, partly verified** | `PlayerApp.tsx`, `test/oplayer.test.ts`. The "Player real page" task (3511) is queued. |
| Library / media index | **Verified** | `library*.test.ts`, `mediaIndex.test.ts`, CHECKLIST C2/C3 |
| AI Assistant | **Built, partly verified** | ORT runtime is tested. Thresholds were tuned on synthetic images only; model pins are not reviewed (HANDOFF:1005-1008). |
| Plugins (VST3/CLAP/AU/LV2) | **Planned only** | "no plugin hosting" (DAW-FEATURE-MATRIX:9). Queue 3519–3570. |
| Export (FFmpeg video; WAV/FLAC/MP3/stems) | **Verified** | J1 harness exports. Golden encoder tests. |
| Profiles / encryption / keyring / guest | **Built, unit-tested, partly in-app** | `keyring`, `profile*`, `vaultFile`, `signOut` tests. Picker, hidden sign-in and Manager dialog were never run in the real app (HANDOFF:1009). Sharing has no UI. |
| Protected media | **Verified** | J1 `--protected` 48/48, only `.mmenc` on disk. `library-protect`, `privateRender` tests. |
| ASIO | **Built, disabled** (`JUCE_ASIO=0`) | Steinberg countersignature is pending (`planning/legal/ASIO-STATUS.md`). |

## 2. Tests and quality infrastructure

- **Unit/integration:** 468 `*.test.ts(x)` files. Last full run: 3077 tests, 3076 pass, 0 fail, 1 skipped (`planning/reports/DAW-D18b.md:38`). Coverage is 94.5 % lines and 87.7 % branches (docs/FLAKY.md:62).
- **Native:** `test:native` 71/71 (only 9 of 15 native test files are wired into the script, `package.json:28`). `test:rt` all passed. Real-time soaks need quiet-PC mode.
- **UI:** `qa:ui` 730 checks, 725 pass, 0 fail, 5 untested (`planning/reports/QA-1.6.8f.md:21`). Axe accessibility runs in the harness. A full PR matrix takes about 13–14 min.
- **Journeys:** only J1 Musician has results: 5 of 8 stages, with test clocks, the on-screen keyboard and a generated clip. J2–J7 are specs only.
- **Flaky / open:** a native WASAPI device-list assertion (70/71 on 2026-11-09); the cause of the audioProtected pre-fix failure; qa:ui 1920x1080@150 launch; `audioEncode` stem-cancel (not registered in FLAKY.md).
- **Gate scripts exist:** `audit:release`, `bench:budgets`, `health:check`, `journeys`.

## 3. Build, packaging, install, update

- Windows NSIS (per-user, assisted) and zip only. The mac and linux blocks have no targets (`package.json:70-98`).
- Identity is still `Montage Maker` / `com.montagemaker.app`. The "Montage Mirage" name is display text only (`src/shared/brand.ts:2-7`).
- Stable and dev are separate on appId, productName, data folder, work folder, output folder and update channel (`latest` vs `preview`) (`src/main/channel.ts:10-23`, `scripts/dist.mjs:49`).
- **No code signing** (HANDOFF:1011, 1067: SmartScreen warnings).
- Updates use electron-updater 6.8 against the GitHub repo `nikyelizabeth/montage-maker-releases`, which is now **private**. Auto-update does not work for anyone without a token (`planning/legal/PUBLIC-DISTRIBUTION.md:7`).
- `allowDowngrade=false`. The app's own channel filters accept only plain `x.y.z` on `latest` and `-preview.*` on `preview` (`src/shared/updates.ts:341-345,388,394-399`).
- Releases come only from `planning/release-auto.ps1`: plain `x.y.z`, a draft until `planning/legal/PUBLIC-RELEASE-OK` exists, stable channel only (`:25,:313`).
- Tags: v1.1.0 … v1.6.8, all plain stable tags.
- The local-feed installed-build update test passed (U4b, HANDOFF:999). The packaged `dist` has never been run unattended (QA-1.6.5 blocker, HANDOFF).

## 4. Cross-platform

- CI (`.github/workflows/ci.yml`): Windows full (including native), Ubuntu with an xvfb smoke, macOS behind `MM_CI_MACOS`.
- **No workflow has ever run** (no push by rule; `planning/reports/PQ-5.md:35`, `docs/CI.md:12-14`).
- The native audio service is MSVC-only, so macOS and Linux have **no audio engine build**.
- There are 18 `process.platform` branches. ACL hardening is Windows-only (`library/access.ts:130`).
- **Verdict: Windows-only in practice.** macOS and Linux are untested everywhere.

## 5. Security, licensing, legal

- Three independent protections: app lock, project password, Library protection (`docs/SECURITY.md`). The format, keyring and vault have integer format versions with refuse-newer rules.
- `PUBLIC-RELEASE-OK` **does not exist**. Neither does `ASIO-EXECUTED`.
- Public release needs: FFmpeg GPL corresponding source (3495f2; own build 6.1.1-montage-mirage exists on lane-b), the licence and codec-patent packet (3495f3), legal advice on H.264/HEVC/AAC, the ProRes naming and authorization item (3495f4), and the JUCE notice and licence-tier confirmation (HANDOFF:997).
- ffprobe is a different, older build (4.0.2) from the FFmpeg 6.1.1 build.
- `docs/legal/` does not exist. Legal material lives in `planning/legal/` and `docs/CODEC-LICENSING.md` ("needs owner/legal review").

## 6. Documentation, onboarding, localization, accessibility

- `docs/help`: 38 files, about 25 real pages. Image, Live, Capture and Documents are placeholders. `COVERAGE.md` marks most CHECKLIST rows as missing help.
- **No i18n** (no locale files or library). That is a hard limit on non-English markets.
- Accessibility: axe runs in qa:ui across themes; there are accessibility settings; screen-reader behaviour was checked from markup only (HANDOFF:1050).
- Onboarding exists (first-run, lock/login with PIN pad), with fidelity work in 1.6.8.

## 7. Known defects and technical debt (top items)

The full list is in HANDOFF "Unresolved issues" (line 993+).

1. Transparent stills are opaque in export but transparent in Preview (a preview/export parity bug).
2. The packaged build was never run unattended. Unbounded `.part` render files.
3. Turning on encryption deletes plain assistant chats instead of migrating them (data loss on an opt-in path).
4. `account-settings.json` is plain text; the guest wipe is a single overwrite.
5. Guest launch at the process cap leaves a stray folder.
6. Profile sharing has no re-key on member removal.
7. TSM audio is muted at every rate except 1x, which contradicts the spec.
8. Intermittent full-suite stall (F4).
9. 13 DEFERRED-FEATURES rows; 24 unchecked CHECKLIST items.
10. Very large files: `styles.css` 8901 lines, `TimelineView.tsx` 4352, `Main.cpp` 3194, `main/index.ts` 3132, `App.tsx` 2585, `LibraryView.tsx` 2313, `render.ts` 2200. These raise per-task context cost and merge conflicts.

## 8. Development operation (see 05 and §9 below for throughput)

- **Agents:** lane A = Claude (Sonnet by default, Opus by task line). Lane B = Cursor first (`planning/agents.json`).
- **Agent permissions:** Codex runs with `sandbox_mode=danger-full-access`. Cursor runs with `--force --trust`. Only Claude has explicit allow and deny lists (no push, reset, tag, rm or dist:stable). That asymmetry is a governance risk (see 09 and 11).
- **Runner:** `planning/run-agents.ps1` with markdown queue files (`planning/queue`, `queue-b`, `queue-gated`). The rule source is `CURRENT-RULES.md`, about 200 lines of accreted owner and manager rules.
- **GitHub:** the source repo is used for tags and releases only. No issues or Projects are used. CI has never run.

## 9. Throughput and bottlenecks

See section 9 of `04-dependency-sequence.md` and the evidence block in `00-EXECUTIVE-SUMMARY.md`. The measurements are kept in one place, in 04 §9.
