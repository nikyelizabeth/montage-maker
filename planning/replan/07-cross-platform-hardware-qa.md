# 07 — Cross-platform testing and hardware QA plan (PROPOSAL)

**Principle: hosted CI proves that code builds and that logic and UI behave on clean VMs. It does not prove compatibility with physical audio interfaces, GPUs, cameras, displays or real-time behaviour.** Every hardware claim needs a physical-device run recorded in the matrix below.

## 1. Where each test layer runs

| Layer | Hosted CI (GitHub runners) | Owner PC (self-hosted, RTX 4080) | Other physical devices / testers |
|---|---|---|---|
| 1. Unit/integration (`npm test`, 3077 tests) | **Windows + Ubuntu on every PR**; macOS nightly | Only when a change is local and pre-push | — |
| 2. Native engine (`build:native`, `test:native`, ctest) | Windows (MSVC) build plus null-device tests on PR | Real WASAPI devices | Testers' interfaces |
| 3. UI/E2E (`qa:ui` sharded, journeys) | Windows: qa:ui PR shards (about 4 × 3–4 min), nightly all-themes matrix | Journeys with GPU encoders | — |
| 4. Packaging/install | Windows: NSIS build, silent install/upgrade/uninstall on the runner VM | Signed build smoke | Windows 10 22H2 VM / spare PC |
| 5. Project compatibility | Golden project corpus (all format versions) on every PR | — | — |
| 6. Performance / real-time | **Not on hosted runners** (noisy neighbours, no audio device). Bench budgets only as coarse regression flags. | **Authoritative**: quiet-window soaks at 128 and 64 frames, `bench:budgets` | — |
| 7. Manual exploratory | — | Owner session per milestone (charter-based, 60 min) | Alpha/beta testers |
| 8. Hardware compatibility | — | NVIDIA NVENC, WASAPI default device | AMD/Intel GPUs, USB interfaces, MIDI controllers, multi-monitor |

**Self-hosted runner**: yes, on the owner PC. Use labels `self-hosted, windows, gpu-nvidia, audio`. Only machine-exclusive jobs run there (soaks, GPU encoder tests, journeys), and the existing HW-LOCK / QUIET logic serializes them.

**Security**: the self-hosted runner only runs workflows from `develop`/`release/*` on the private repo, never from forks or PRs by untrusted authors. It uses a separate Windows user with no access to the stable install or data (CLAUDE.md rule).

## 2. Platforms

| OS | 1.0 status | CI job | Notes |
|---|---|---|---|
| Windows 11 x64 | Supported | `windows-latest` full | Primary |
| Windows 10 22H2 x64 | Supported | `windows-2022` install test | Plus one physical or VM check per RC |
| Windows on ARM64 | Not supported | none | x64 emulation is untested |
| macOS (arm64/x64) | **Not supported in 1.0** | nightly `macos-14` typecheck + unit only (cost 10×) | No native audio build (MSVC-only). Port is a post-1.0 milestone. |
| Ubuntu 22.04/24.04 x64 | Not supported in 1.0 | PR unit + xvfb launch smoke | Health signal only |

## 3. Hardware matrices (fill as evidence arrives; empty cell = **untested**)

**CPU/GPU encoders**:

| GPU | Export H.264 | Export HEVC | Preview | Who |
|---|---|---|---|---|
| NVIDIA RTX 4080 (NVENC) | owner PC | owner PC | owner PC | owner PC |
| AMD (AMF) | tester | tester | tester | tester needed |
| Intel iGPU (QSV) | tester | tester | tester | tester needed |
| No GPU encoder (x264 fallback) | CI runner | CI runner | CI runner | hosted |

**Memory**: 8 GB (minimum claim, tester), 16 GB, 32 GB+ (owner). Pass = the J4 project (4K, 10 min) exports without swap-death.

**Displays**: 1366×768, 1920×1080 @100/125/150 %, 2560×1440, 4K @200 %, dual monitor with mixed DPI, taskbar on every edge. The automatable parts run in qa:ui (sizes and scales). Multi-monitor needs a physical run.

**Audio**: Sample rates 44.1, 48 and 96 kHz × buffers 64, 128, 256 and 512 × devices:

| Device | Shared mode | Exclusive mode | Who |
|---|---|---|---|
| Onboard Realtek | — | — | tester |
| Odyssey/NVIDIA HDMI | 480 frames only | 144–704 frames only | owner PC |
| **Focusrite Scarlett 2i2 (owner-owned; 3rd gen; driver recorded by 3462i0)** | WASAPI shared + exclusive | ASIO (internal opt-in build only) | owner PC — official matrix device, plan in reports/HW-SCARLETT-TEST-PLAN.md |
| Other USB interfaces (Behringer etc.) | — | — | testers |
| Bluetooth output | — | — | latency warning check |

Pass = 1 h at 128 frames with 0 overruns, plus device hot-unplug recovery.

**OS versions**: Windows 10 22H2, Windows 11 23H2 and 24H2. Windows Insider (the owner PC runs 26300) is not representative, so the release QA must include a non-Insider machine or VM.

## 4. Tester build distribution and diagnostics

- Tester builds come from CI artifacts on the `alpha` channel feed of the new identity (03). They are signed and per-platform. A download page lists the build sha.
- Testers are invited by the owner. Feed access goes through a private release repo plus token, or through a signed generic feed URL.
- **In-app "Send feedback"** (1.6.9 task) produces a diagnostics bundle: app version and sha, OS build, GPU and driver, audio device, sample rate and buffer, the last 1,000 log lines, the crash minidump if any, and the project format version.
  - The bundle **never includes media or project content**. Protected profiles exclude paths.
  - The user previews the bundle and explicitly consents before upload. The bundle can also be saved locally.
- The bug form (06 §4) requires the bundle id.

## 5. Benefit, cost, risk, impact

- **Benefit**: it removes about 40 % of the test load from the single PC (unit, qa:ui and packaging move to hosted runners). It gives honest platform claims and real tester coverage of AMD/Intel and USB audio.
- **Cost**:
  - GitHub Actions minutes: Windows runners bill at 2×. A rough budget is about 6,000–10,000 Windows minutes per month for PR plus nightly; check the plan quota.
  - Owner time to recruit 3–5 testers.
  - (Removed 2026-11-09: no USB interface purchase — the owner already owns a Focusrite Scarlett 2i2.)
- **Risk**: hosted-runner flakiness (GPU-less, so ffmpeg must use software encoders), and secrets exposure on the self-hosted runner if misconfigured. Mitigation: PR jobs never run on self-hosted.
- **Impact on 1.0**: the install, packaging and hardware matrix rows are 1.0 acceptance criteria. Without testers, 1.0 can only claim "tested on NVIDIA and the owner's audio setup".
