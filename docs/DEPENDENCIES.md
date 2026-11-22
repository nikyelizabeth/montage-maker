# Dependencies

Inventory of what ships in or builds Montage Mirage. Gate: `npm run audit:release` (QA runs it as a blocker).
Policy: `docs/policies/dependencies.md`; SBOM + licence check: `npm run sbom -- --check`.
Rules: pin/refresh within current majors only; never auto-accept breaking or security-sensitive upgrades; GPL/AGPL code needs a licensing review and owner agreement (see planning/roadmap/DECISION-2026-11-06-licensing-split.md).

## Bundled engines (checked 2026-11-06 by `npm run audit:release`)
| Component | Version | Source |
|---|---|---|
| Electron | 45.4.1 | npm devDependency `^45.4.1` (was 45.3.2; Chromium/Node versions to be re-read from the packaged build); prior note Chromium 156.0.8078.80, Node 24.22.2 |
| FFmpeg binary | release tag b6.1.1 | npm `ffmpeg-static` 5.3.0 |
| sharp | 0.35.5 | npm dependency (within-major tip; no bump in COLOUR-deps) |
| libvips | 8.18.7 (`sharp.versions.vips`) | bundled in `@img/sharp-win32-x64` |
| AAF (not adopted) | none | Deferred 2026-11-22 (IX-AAF-licence): AMWA AAF SDK / pyaaf2 / Avid PTSL licences unverified; nothing added to the build. See docs/spec/pro-ingest-interchange.md |
| JUCE | 9.0.5 | vendored in `native/third_party/JUCE` (VENDORED.txt, JUCE.spdx.json) |
| Fonts: Inter, Space Grotesk, Share Tech Mono, Courier Prime | npm `@fontsource/*` | SIL OFL 1.1 (LICENSE checked in each package); woff2 bundled offline via `src/renderer/src/fonts/fonts.css` |

## Production npm dependencies
electron-updater ^6.8.11, ffmpeg-static ^5.3.0, ffprobe-static ^3.1.0, hash-wasm 4.13.0 (pinned), heic-decode ^2.1.0, immer ^11.2.10, katex ^0.16.47 (resolved 0.16.47, MIT — Documents math/LaTeX render; DOC-script-math-maps), pdf-lib ^1.17.1 (resolved 1.17.1, MIT — Documents PDF annotate / form fill / visual stamp bake; DOC-pdf; no PKI crypto sign), sharp ^0.35.5.

## Checked advisories
| Date | Scope | Result |
|---|---|---|
| 2026-11-20 | 4922-CA-PQ8-refresh (1.8.3 PQ-8, Agent: claude): `npm update` within current majors, lockfile only (package.json ranges unchanged): 55 changed / 26 added / 7 removed transitive packages (e.g. undici 7.30.2 / 8.13.1, @babel/* 7.29.x, postcss 8.5.33, tar 7.5.23, semver, tslib 2.9.1; electron 45.4.1 already recorded). No new direct deps, no direct major bumps; licences unchanged (all MIT/ISC/BSD/Apache-2.0 families). `npm audit --omit=dev`: 0 vulnerabilities (6 moderate in dev-only tree, not packaged). `npm run typecheck` clean. | 0 production vulnerabilities |
| 2026-11-21 | PQ8-dependency-refresh (1.8.10 PQ-8, Agent: claude): `npm update --dry-run` shows no in-range change (katex 0.16.47 => 0.16.47 only); package.json and package-lock.json unchanged; no licence changes. `npm audit --omit=dev`: 1 low, katex 0.11.0 - 0.18.1 prototype pollution GHSA-238p-pmpm-9mq7; the fix is katex 0.19.1, outside the `^0.16.47` range (0.x minor = breaking), so it is deferred to 5225 (major upgrades). `audit:release`: no high/critical production advisories. | 1 low (katex), deferred to 5225 |
| 2026-11-20 | COLOUR-deps (1.6.19 PQ-8): `npm audit --omit=dev` | 0 vulnerabilities after electron 45.4.1 + axe-core 4.14.1 within-major refresh |
| 2026-11-06 | `npm audit --omit=dev` | 0 vulnerabilities (info/low/moderate/high/critical all 0) |
| 2026-11-06 | PQ-8 refresh: `npm audit --omit=dev` / `audit:release` | 0 production vulnerabilities after install |
| 2026-11-06 | Full `npm audit` (includes development tools) | 6 moderate, 0 high/critical: minimatch GHSA-g3hv-75wg-m249 and five affected packaging ancestors; development dependency tree, absent from production audit. No force-fix or major downgrade applied. |
| 2026-11-06 | Electron release notes 45.2.0 through 45.2.3 | Reviewed before refresh: upstream Chromium/V8 fixes, Chromium/Node updates and window/CSS fixes; 45.2.3 includes upstream FFmpeg fixes. This is not a complete vendor-advisory clearance for release QA. |
| 2026-11-06 | JUCE latest release | Official latest is 9.0.5, matching vendored version; no refresh available. |

Add a row each time the gate is run for a release. Advisories for Electron/FFmpeg/libvips/JUCE are not covered by npm audit: check the vendor release notes manually and record them here.

## Runtime support status (MT6-runtime-support-check, 2026-11-21, Agent: claude)
Installed versions are read from the repo. Vendor end-of-support dates could NOT be verified in this session (no web access for the agent), so the date columns are deliberately "unverified"; no date is guessed. Re-check each against the source column and fill in.

| Component | Installed (source in repo) | Vendor support policy (source to check) | End-of-support date | Status |
|---|---|---|---|---|
| Electron | 45.4.1 (`package.json` `^45.4.1`) | Vendor supports only the latest few stable majors; see https://www.electronjs.org/docs/latest/tutorial/electron-timelines | unverified | Newest major line in use; a new major is due on the vendor's roughly 8-week cadence, so a major upgrade will become due within about 3 majors (about 6 months); plan 5225 |
| Node (dev/build) | `@types/node ^26.6.6`; the runtime in the app is Electron's bundled Node | https://nodejs.org/en/about/previous-releases | unverified | Not a separate shipped runtime; follows Electron |
| JUCE | 9.0.5 (`native/third_party/JUCE`, VENDORED.txt) | https://github.com/juce-framework/JUCE/releases (no published EOL schedule) | none published | Matches latest as of the 2026-11-06 check; not re-checked today |
| FFmpeg | self-built n9.0.2 (`scripts/ffmpeg/versions.json`); the table above still lists `ffmpeg-static` b6.1.1 (npm fallback) | https://ffmpeg.org/download.html (release branches get security fixes only while listed) | unverified | The shipped build is the self-built one; the b6.1.1 npm binary is an older branch and should be checked first |

Result: partial. Table written; dates await a manual check against the sources above. No upgrade follow-up was written because no end-of-support date within 6 months was confirmed. If the owner finds one, add a Sonnet task in planning/queue/ after 5225.

## HRTF sources (IMM-HRTF-licences, 2026-11-21; see docs/spec/binaural-hrtf.md)
| Source | Code licence | Data licence | Status |
|---|---|---|---|
| Own synthesised spherical-head model | Ours | none | Chosen default; nothing third-party bundled |
| libmysofa | BSD-3-Clause (unverified, no web access that day) | n/a | Not bundled; needs verification before adoption |
| SADIE II, ITA | n/a | CC BY 4.0 (unverified) | Not bundled; needs verification |
| MIT KEMAR, CIPIC, ARI (CC BY-SA, unverified) | n/a | unclear | Not bundled; needs owner/legal |

## Optional on-demand enhance model packs (AE-manifest, 2026-11-20)

Catalogue only in `src/shared/models.ts` (`MODELS`); **not** bundled in the installer; download/verify is AE-download. Still/video enhance jobs remain deferred. Pins from `planning/research/recognition/models/{real-esrgan,rife}.md` + `measure-av/pins.json`. Proprietary-safe: no GPL model code; nothing auto-networked.

| Id | Role | Size | SHA-256 (file) | Code licence | Weights licence | Notes |
|---|---|---:|---|---|---|---|
| `real-esrgan-x4` | upscale | 67040989 (`RealESRGAN_x4.pth`) | `aa00f09ad753d88576b21ed977e97d634976377031b178acc3b5b238df463400` | BSD-3-Clause (`xinntao/Real-ESRGAN`) | BSD-3-Clause mirror (`ai-forever/Real-ESRGAN` @ `8110204e…`); legal packet for training-data Qs (#1015/#1016) | scale 4, tile 400, overlap 10, fp32, non-temporal; runtime path (ncnn/ORT) later |
| `rife49` | interpolate | 21458882 (`rife49.onnx`) | `76e4cef9ab42fa7dd4e8f6e4aba47462051e3faa969e4bca6479784fbab0ac6f` | MIT (`hzwer/Practical-RIFE`) | MIT (`edgetools/rife` @ `321b593c…`) | temporal frame-pair; scale 1 |
| `yunet-2023mar` | live-track | 232589 (`face_detection_yunet_2023mar.onnx`) | `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4` | MIT, Copyright (c) 2020 Shiqi Yu (`opencv/opencv_zoo`) | HF mirror `opencv/face_detection_yunet` @ `3cc26e7f…` (upstream zoo `f12e1279…`) | optional on-demand LIVE auto-framing face detector; opt-in download, sha256-verified |

## Optional on-demand captions runtime (4924-CA-K9-runtime, 2026-11-22)

Catalogue only in `src/shared/models.ts` (`MODELS`); **not** bundled in the installer; download/verify is AE-download. Opt-in via Preferences → Advanced → Captions. Proprietary-safe: MIT engine + MIT Whisper weights; nothing auto-networked; no cloud transcription.

| Id | Role | Size | SHA-256 (file) | Code licence | Weights licence | Notes |
|---|---|---:|---|---|---|---|
| `whisper-b5907-cpu` | stt-runtime | 9168428 (`whisper-bin-x64.zip`) | `ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b` | MIT (`ggml-org/whisper.cpp` @ `b5907`) | n/a (runtime binary) | GitHub asset digest; extract list strips `Release/`; required exe `whisper-cli.exe` |
| `whisper-ggml-base` | stt | 147951465 (`ggml-base.bin`) | `60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe` | MIT (`whisper.cpp`) | MIT (OpenAI Whisper) | HF `ggerganov/whisper.cpp` @ `5359861c…`; x-linked-etag pin |

CUDA GPU zip (`whisper-bin-win-cuda-12.4.0-x64.zip`, ~700 MB) is deferred (size + CUDA toolkit coupling); CPU is the shipping default.

Unreviewed enhance weights must not be added to `MODELS` or shipped. Tamper / empty hash / path-escape downloads stay refused by the existing model manager.

## Live virtual camera (LIVE-virtual-cam, 2026-11-21)
No third-party virtual-camera adapter, driver or SDK is bundled or linked. `src/shared/live/virtualCamera.ts` is first-party TypeScript (sink interface, null sink, safety coupling). No licence rows are added because no dependency is added; a future adapter needs its row here and owner approval first (no GPL; LGPL only dynamically linked; no signed-driver purchase in-session).

## Refresh log
| Date | Change |
|---|---|
| 2026-11-22 | Agent: cursor (4924-CA-K9-runtime / 1.8.3). **No new npm packages.** On-demand captions: whisper.cpp `b5907` Windows CPU zip (MIT) + `ggml-base.bin` from HF `ggerganov/whisper.cpp` @ `5359861c…` (OpenAI Whisper MIT weights). Digests from GitHub `digest` / HF `x-linked-etag`. CUDA GPU zip deferred. |
| 2026-11-22 | Agent: cursor (IMG-merges / 1.7.3 IM-10). **No new packages.** Photo merges (panorama / HDR / focus stack) use first-party TypeScript (MIT) over already-shipped **sharp** / libvips (Apache-2.0 / LGPL dynamic). Refused GPL: Hugin / enblend / libpano13. OpenCV WASM (Apache-2.0) auto feature-match panorama deferred (size + notices). Lensfun still deferred (LEGAL-lensfun). No purchases; no network merge APIs. |
| 2026-11-21 | Agent: cursor (DOC-script-math-maps / 1.6.24). Added production dependency **katex** `^0.16.47` (resolved **0.16.47**, licence **MIT**; corrected 2026-11-21, an earlier note said 0.19.1) for Documents math/LaTeX rendering. No MathJax. About notice + NOTICE_PACKAGES row added. `npm audit --omit=dev` re-check owed with next PQ-8. |
| 2026-11-21 | Agent: cursor (DOC-pdf / 1.6.24). Licence review: **pdf-lib** `^1.17.1` (resolved **1.17.1**, licence **MIT**) chosen for PDF create/inspect AcroForm/bake annotations + visual stamps. Rejected GPL PDF stacks. **pdfjs-dist** (Apache-2.0) deferred this cut — Chromium iframe blob preview + pdf-lib bake covers annotate/save; full page-raster viewer can follow under G-DOCS. Crypto/PKI digital signature deferred (90-DEFERRED; purchase/cert). About notice + NOTICE_PACKAGES row added. `npm audit --omit=dev`: 1 low (pre-existing katex advisory), no new production advisories from pdf-lib. |
| 2026-11-20 | Agent: cursor (AE-manifest / 1.6.20). Optional enhance catalogue pins Real-ESRGAN x4 + RIFE v4.9 (sizes/SHA-256/code vs weights licences). No npm packages; weights not bundled. |
| 2026-11-20 | Agent: cursor (COLOUR-deps / 1.6.19 PQ-8). Stills/colour/image stack inventory: sharp 0.35.5 (Apache-2.0) and heic-decode 2.1.0 (ISC) already at within-major tip; no colour/RAW/OCIO libraries installed (manager: later COLOUR-* tasks). Within-major PQ-8 bumps: electron 45.3.2 -> 45.4.1 (MIT), axe-core 4.14.0 -> 4.14.1 (MPL-2.0, test-only, never packaged). Licences unchanged; no new packages. `npm audit --omit=dev`: 0. `npm outdated` after refresh: none. |
| 2026-11-20 | Agent: cursor (COLOUR-HEIC / 1.6.19). No new packages. HEIC decode routing: Windows prefers OS WIC/Microsoft HEIF Image Extensions (WinRT BitmapDecoder via PowerShell bridge in `src/main/heicOs.ts`); falls back to existing heic-decode 2.1.0 / libheif (LGPL-3.0). Notices use-line updated. HEVC-in-HEIC patents remain counsel items — no clearance claim. |
| 2026-11-20 | Agent: cursor (COLOUR-lens / 1.6.19 SF-11). No new packages. Builtin lens profiles are first-party synthetic (see Lens profiles section). Lensfun not linked. |
| 2026-11-06 | Baseline recorded; no dependency was upgraded in this step (refresh within current majors still to do: `npm outdated` was not runnable in the unattended session). |
| 2026-11-06 | Agent: Codex. Public npm registry refresh: Electron 45.1.0 -> 45.2.3, Vite 8.3.5 -> 8.3.6, @vitejs/plugin-react 6.1.2 -> 6.2.1. All three remain MIT in both old/new lockfile metadata and registry responses; no licence changes or new packages. Integrity hashes committed in package-lock.json. |
| 2026-11-14 | Agent: Claude (4842-PQ8-refresh). `npm run maint:apply -- --level=minor`: electron 45.2.3 -> 45.3.2 (MIT), @vitejs/plugin-react 6.2.1 -> 6.3.0 (MIT), hash-wasm 4.12.0 -> 4.13.0 (MIT), playwright-core 1.65.0 -> 1.65.1 (Apache-2.0); licences re-checked via `npm view`, unchanged, no new packages. `npm audit --omit=dev`: 0 vulnerabilities. Typecheck + full npm test + build passed inside maint:apply. Electron 45 is still the latest major (45.3.2 = latest stable); no advisory review of upstream Electron 45.3.x notes was possible here, owed to release QA. Pinned natives (not changed): ffmpeg 6.1.1 (latest 9.0.2, major), svt-av1 1.8.0 (latest 4.3.0, major), libvpx 1.14.1 (1.17.0), zimg 3.0.5 (3.0.6); JUCE 9.0.5 current. Majors deferred to separate bounded tasks: @babel/parser 7 -> 8.1.2, FFmpeg, SVT-AV1 (FFmpeg rebuild needs owner tarballs in artifacts/ffmpeg/src). |
| 2026-11-14 | Agent: Claude (SEC-key-vault cp3-b-2b-ii-b-2a). `native/vault` gained Argon2id (RFC 9106) and scrypt (RFC 7914) as OWN implementations (BLAKE2b, Argon2 compression, Salsa20/8, PBKDF2 over Windows CNG HMAC). No third-party source was copied or linked, so no new licence enters the product; the approval's "CC0/Apache Argon2 reference, BSD-2 scrypt" fallback was not needed. Correctness is proven against independent implementations (hash-wasm 4.13.0 MIT for Argon2id, node:crypto scrypt) in test/vaultKdf.test.ts. |
| 2026-11-06 | `deps:outdated` after refresh reports only @babel/parser 7.29.12 -> 8.1.0; major upgrade deferred to a separate planned upgrade. FFmpeg/sharp and other direct npm packages have no wanted update. JUCE stays 9.0.5. |
| 2026-11-13 | MAINT-babel-parser-8.1.2-b: dev dependency `@babel/parser` 7.29.14 -> 8.1.2 (MIT; used only by `scripts/check-boundaries.mjs` and `scripts/health/metrics.mjs`, never shipped). Babel 8 no longer accepts a generic arrow `<T>(...)` when the jsx plugin is on; source arrows changed to `<T,>(...)` (type-only, no behaviour change). `check-boundaries.mjs` parse errors now name the file. `npm audit --omit=dev`: 0. |
| 2026-11-07 | Agent: Claude. Added devDependencies for accessibility tests (test-only, not packaged): `axe-core` (licence **MPL-2.0**, not MIT as the task assumed; unmodified, file-level copyleft, never bundled into the app, so no obligation on product code) and `jsdom` (MIT). `npm audit --omit=dev`: 0 vulnerabilities. |
| 2026-11-10 | Agent: Claude. Self-built FFmpeg gains **SVT-AV1 1.8.0** (`--enable-libsvtav1`; licence **BSD-3-Clause-Clear + AOMedia Patent License 1.0**, GPL-compatible; static, encoder only) for the CPU AV1 export option (owner decision 2026-11-10). **libaom 3.8.2** (BSD-2-Clause + AOM patent licence) stays as the last fallback. Pinned in `scripts/ffmpeg/versions.json`. No npm package added; no purchase. |
| 2026-11-14 | Agent: Claude. Self-built private/dev GPL FFmpeg bumped **6.1.1 -> 9.0.2** (`9.0.2-montage-mirage`, gcc 16.2.0 MSYS2; owner-run build, `artifacts/ffmpeg/buildconf.txt`), with **libvpx 1.17.0**, **SVT-AV1 4.3.0**, **zimg 3.0.6** (pins + sha256 in `scripts/ffmpeg/versions.json`). Licences unchanged (GPL build private/dev only; libvpx BSD-3-Clause, SVT-AV1 BSD-3-Clause-Clear + AOM patent licence, zimg WTFPL-style/permissive). Corresponding-source tarball regenerated (sha256 5e776a48…2d06). No export default changed; public-safe (LGPL) profile not rebuilt, still needs an owner run. |
| 2026-11-11 | Agent: claude-opus. DAW-GAP-MT1 live loudness/true-peak meters: **own code** (`native/audio-service/src/Loudness.h`, `MeterTap.h`; ITU-R BS.1770-4 / EBU R128 algorithms implemented from the public recommendations), no library added. libebur128 (MIT) was not vendored either: one small header avoids a new dependency and its review. FFmpeg's `ebur128` filter stays a QA/offline cross-check only, never linked into `mm-audio-service`. No licence change. |
| 2026-11-12 | Agent: claude-opus. DAW-E9b: `signalsmith-stretch` 1.3.2 (**MIT**, no dependencies) installed as a devDependency only to measure it with `npm run bench:stretch`, then removed again (not better than the own stretch backend on polyphonic/speech material; docs/spec/time-stretch-comparison.md). Net change to package.json / package-lock.json: none apart from the `bench:stretch` script. The bench adapter (`scripts/bench/signalsmithStretch.ts`) returns null when the package is absent; to re-measure run `npm install --no-save signalsmith-stretch@1.3.2` first. |
| 2026-11-12 | Agent: claude-opus. TEST-windows-background-and-desktop2: devDependency `koffi` 3.3.7 (**MIT**, prebuilt N-API binaries as `@koromix/koffi-<platform>` optional packages, all MIT). Test-only: `src/main/testDesktop.ts` loads it lazily under test hooks to call the documented Windows `IVirtualDesktopManager::MoveWindowToDesktop`; never packaged (electron-builder ships `out/**` only, and the require is a runtime call that the bundle does not inline). `npm audit --omit=dev`: 0 vulnerabilities. |
| 2026-11-14 | Agent: claude-opus. R12b export sample-rate conversion + final-stage dither: **own code** (`src/main/exportResample.ts`, windowed-sinc resampler and the service's TPDF quantiser), no library added. libsamplerate (BSD-2), soxr (LGPL-2.1) and speexdsp (BSD-3) were considered; own code avoids a new native dependency and keeps output bit-identical across platforms. No licence change. |

Refresh sources: [Electron 45.2.0](https://releases.electronjs.org/release/v45.2.0), [45.2.1](https://releases.electronjs.org/release/v45.2.1), [45.2.2](https://releases.electronjs.org/release/v45.2.2), [45.2.3](https://releases.electronjs.org/release/v45.2.3), [JUCE 9.0.5](https://github.com/juce-framework/JUCE/releases/tag/9.0.5), [minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249).

Codex decision: retain the existing FFmpeg binary/export defaults and JUCE licence arrangement. No codec/build/licence switch is part of this refresh. Release QA still owes the complete Electron/FFmpeg/libvips/JUCE advisory assessment; EN-10 inventory/policy and PQ-9 budgets remain in the original task.

## G-3 plugin format SDKs (draft — not yet linked in product builds)

Primary-source matrix: `planning/legal/G3-PLUGIN-FORMAT-LICENCES.md` (R12a-G3-licence-matrix, Agent: cursor; first 2026-11-10 Lane C, **re-verified 2026-11-13 Lane B** — texts unchanged). No SDK blobs in git; builders fetch per that note. VST2 explicitly out.

| Format | Version / pin | Licence | Source (primary) | Ship OK? | Obligations |
|---|---|---|---|---|---|
| CLAP | **1.2.10** (`clap-1.2.10.tar.gz` sha256 `58fdb977c6678859c15d57942378b651399178f49a3a8ecad1813b9f231dc096`, artifacts/clap-sdk/DOWNLOADED.txt; pin 1.x >= 1.2.0 in native/audio-service/cmake/clap-sdk.cmake) | MIT | https://github.com/free-audio/clap (`LICENSE`) | **YES** | Copyright + MIT text in shipped notices (src/shared/notices.ts `CLAP`); headers compiled into mm-plugin-scanner/mm-plugin-host only when the SDK is present (MM_CLAP_HOSTING=AUTO) |
| LV2 | fetch at implement (record SHA) | ISC | https://github.com/lv2/lv2 (`COPYING`) | **YES** | Keep copyright + ISC notice on distributed headers; do not ship GPL plugins inside Mirage |
| AU host (macOS) | Xcode / macOS SDK | Apple platform frameworks (not redistributed) | System `AudioUnit` / `AudioToolbox` | **YES** | Dynamic link only; never vendor system SDK into git; Win/Linux = N/A |
| Apple AudioUnitSDK (optional helpers) | fetch at implement if needed | Apache-2.0 | https://github.com/apple/AudioUnitSDK (`LICENSE.txt`) | **YES** if used | Apache licence + NOTICE retention; no Apple trademark/logo grant (§6) |
| AU Logo (marketing) | — | Apple Logo License Agreement | https://developer.apple.com/licensing-trademarks/files/audio_units_host.pdf | **NO** | Deferred — host without Apple logo until owner-signed agreement |
| VST2 | — | Steinberg (SDK no longer licensed) | — | **NO** | See DEFERRED-FEATURES; do not fetch |

| Date | Change |
|---|---|
| 2026-11-14 | Agent: claude-opus (Lane A, R12a-G3-CLAP-native cp1). CLAP SDK 1.2.10 (MIT) linked into the plug-in scanner (headers only, outside git); notice added; app-side CLAP discovery still dark. |
| 2026-11-13 | Agent: cursor (Lane B). G-3 primary sources re-fetched (CLAP MIT, LV2 ISC, AudioUnitSDK Apache-2.0, AU logo PDF); ship decisions unchanged; no packages installed; no product link yet. |
| 2026-11-10 | Agent: cursor (Lane C). G-3 licence matrix draft rows added from primary fetches; no packages installed; no product link yet. |

## Optional external video I/O SDKs (not shipped until go)

Packet: `planning/legal/VIDEO-IO-SDK.md` (LEGAL-video-io-sdk-licence-review, 2026-11-10). **No SDK files are committed.** Phase 2 backends stay optional (user-installed vendor runtime). Do not activate About/`notices.ts` rows until manager accepts the packet go/no-go and 3514j4 ships a backend.

| Component | Licence | Fee | Redistributed today | Notice status |
|---|---|---|---|---|
| Blackmagic Design Desktop Video SDK (DeckLink / UltraStudio interfaces) | Blackmagic SDK EULA (royalty-free) | None identified | **No** — not shipped until go | Placeholder below; headers-only build against `MM_BLACKMAGIC_SDK_DIR` planned |
| AJA libajantv2 (NTV2 open-source path) | MIT (Copyright (c) 2023 AJA Video Systems) | None (MIT); Developer Program enrollment terms untested | **No** — not shipped until go | Placeholder below; Win/macOS drivers stay user-installed retail (not MIT) |

### Intended About / third-party notices text (do not wire until go)

**Blackmagic** (not shipped until go):

```text
Name: Blackmagic Design Desktop Video SDK (DeckLink / UltraStudio interfaces)
Use: Optional professional video output / capture via user-installed Desktop Video runtime
Licence: Blackmagic Software Development Kit EULA (royalty-free). SDK headers used at build time only; runtime libraries come from the user's Desktop Video installation. DeckLink, UltraStudio and Blackmagic Design are trademarks of Blackmagic Design Pty. Ltd.
Source: https://www.blackmagicdesign.com/developer/products/capture-and-playback/sdk-and-software
Status: NOT SHIPPED until manager accepts planning/legal/VIDEO-IO-SDK.md go/no-go; no SDK files in Mirage packages.
```

**AJA** (not shipped until go):

```text
Name: AJA libajantv2 (NTV2 SDK, open-source path)
Use: Optional professional video I/O via user-installed AJA desktop drivers (Windows/macOS retail installer)
Licence: MIT License, Copyright (c) 2023 AJA Video Systems. Full permission notice retained in third-party notices when the library (or substantial portions) is redistributed. AJA drivers are not open-source and are not redistributed by Montage Mirage.
Source: https://github.com/aja-video/libajantv2
Status: NOT SHIPPED until manager accepts planning/legal/VIDEO-IO-SDK.md go/no-go; no proprietary AJA drivers in Mirage packages.
```

## Lens / distortion profiles (COLOUR-lens, 2026-11-20)

Primary matrix: `planning/reports/CO-lens-licence-matrix.md`. Attribution file: `docs/help/video/lens-profiles-ATTRIBUTION.md`.

| Component | Version / pin | Licence | Source | Ship OK? | Obligations |
|---|---|---|---|---|---|
| Mirage synthetic lens profiles (`mm.phone-wide-mild`, `mm.phone-ultrawide`, `mm.action-cam-fisheye`) | product 1.6.19 | First-party Montage Mirage | `src/shared/colour/builtinLensProfiles.ts` | **YES** | Keep provenance; not OEM factory packs |
| User-imported Mirage lens JSON | per file | User-authored | User file via Inspector › Lens › Import JSON | **YES** | User retains rights; coeffs stored on clip |
| Lensfun database (`data/db`) | — | CC BY-SA 3.0 | https://github.com/lensfun/lensfun | **Deferred** 1.6.21+ | Not shipped until legal task |
| Lensfun library (`libs/`) | — | LGPL-3.0 | same | **Deferred** 1.6.21+ | Dynamic+replaceable only if ever linked |
| Adobe LCP factory library | — | Adobe EULA | — | **NO** | User-created LCP import only (future); never bundle Adobe DB |

## Mirage Web prototype (devDependencies, 2026-11-13, WEB-local-first-prototype)

| Package | Version | Licence | Use | Shipped in desktop? |
|---|---|---|---|---|
| playwright-core | 1.65.1 | Apache-2.0 | Headless browser test driver; no browser download (`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`, uses installed Edge/Chrome channel) | No (dev only) |
| mp4-muxer | 5.2.2 | MIT | MP4 muxing for WebCodecs export in `web/` (deprecated upstream in favour of Mediabunny; revisit) | No (web prototype only) |

No ffmpeg.wasm: FFmpeg stays GPL, so it is not put in a hosted page without legal review.
