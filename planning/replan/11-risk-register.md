# 11 — Technical risk and mitigation register

Likelihood (L) and impact (I) are rated H, M or L. The owner of each risk is a role.

| # | Risk | L | I | Evidence | Mitigation | Owner |
|---|---|---|---|---|---|---|
| R1 | Legal review turnaround (codecs, GPL FFmpeg + JUCE, LGPL, EULA) delays the public release indefinitely | H | H | `PUBLIC-DISTRIBUTION.md`; there is no lawyer engaged yet | Engage now (O-2). Prepare the build-time public codec profile so encoders can be dropped without blocking. | Owner |
| R2 | Music Video (3462i) fails end to end, and the core differentiator is unproven | M | H | 3462i not run; harness files missing | Run first in cycle 1. Scope fixes as P0. If it is infeasible by beta, 1.0 slips. Do not ship without it. | Claude (lane A) |
| R3 | Unsigned builds give SmartScreen blocks and low tester trust | H | H | HANDOFF:1011,1067 | O-3 Azure Trusted Signing before the first outside alpha | Owner |
| R4 | Identity/importer carries the keyring wrongly, so a protected profile is lost or exposed | M | H | brand.ts keeps 1.6.1 encryption contexts | Copy-only import. Senior review. Protected-profile import tests. The old install stays intact. | Claude Opus |
| R5 | CI first-run reveals many environment failures | H | M | CI has never run | Expected. Budget 1–2 tasks. Run CI on Windows and Ubuntu before making checks required. | Cursor |
| R6 | Single PC contention (soaks, qa:ui, native builds) continues to idle lanes | H | M | 04 §9 | Hosted CI, a self-hosted runner with scheduled quiet windows, qa:ui shards | Manager |
| R7 | Cross-lane merge conflicts on planning and binary files | H | M | 150 conflicts in 3.2 days | Branch-per-task PRs. Runner stops committing shared planning files. Screenshot PNGs go to CI artifacts or LFS, not develop. | Manager / Cursor |
| R8 | Agents with broad local permissions (Codex full access, Cursor `--force`, Antigravity skip-permissions) perform destructive git or release actions | M | H | `agents.json` | Wrappers with deny lists. Fine-grained tokens. Tag and release rulesets (06 §6). | Owner / Manager |
| R9 | Preview/export parity bugs (transparent still) reach users | M | H | HANDOFF unresolved | Fix in M1. Parity tests are never quarantined. Golden scene corpus. | Claude |
| R10 | Data loss on opt-in encryption (assistant chats deleted) | M | H | HANDOFF F4 | Fix in M1 (migrate, don't delete). Recovery suite row. | Claude |
| R11 | Real-time glitches on users' hardware (USB interfaces, Bluetooth, other GPUs) | M | H | Only owner devices tested; the default device offers no 64-frame mode | 128-frame default. Device hot-unplug tests. Tester matrix (07 §3). Honest system requirements. | Claude / testers |
| R12 | Plugin hosting (VST3) crashes take down the session and lose data | H (in-process) | H | Planned only | Out-of-process host only. Class 2 for 1.0. Autosave before plugin load. | Claude Opus |
| R13 | Planning sprawl consumes capacity (50 PLAN files; many research tasks per day) | H | M | 04 §9 | Planning cap (09 §5). Archive version-slot PLAN files (13). | Manager |
| R14 | Rule drift: CURRENT-RULES grows, sessions read contradictory or outdated rules | H | M | About 200 lines, appended daily | RULES-CORE split plus decision records (09 §3) | Manager |
| R15 | Large files (`styles.css` 8.9k, `TimelineView` 4.4k, `main/index.ts` 3.1k lines) slow agents and cause conflicts | H | M | 01 §7 | Opportunistic extraction only when a task touches them. No standalone refactor before 1.0, except splitting `styles.css` per area (low risk). | Cursor |
| R16 | Auto-update on the private feed fails for testers | H | M | The repo is private | New public or alpha feed (03, 08). Interim: manual download for testers. | Owner |
| R17 | Windows Insider dev PC hides problems seen on stock Windows 10/11 | M | M | OS 10.0.26300 | A stock Win10/11 VM in the release QA (07 §2) | Manager |
| R18 | GitHub Actions cost exceeds the plan | M | L | 08 §4 estimate | Path filters, self-hosted runner for heavy Windows jobs, cap the macOS nightly | Owner |
| R19 | Flaky native WASAPI device test and the `audioEncode` stem-cancel test erode trust in gates | M | M | FLAKY.md | Fix rather than quarantine. Flake detector. | Claude |
| R20 | No i18n means a later retrofit touches every screen | H | M | No locale system | String externalization in M2–M3, done per screen | Cursor |
| R21 | ASIO countersignature never arrives | M | L | ASIO-STATUS pending | WASAPI-only 1.0. ASIO is class 2. | Owner |
| R22 | Codec patent exposure (H.264/AAC/HEVC) at distribution | M | H | Owner rule 13:23 | Legal packet. Build-time profile drops encoders the lawyer flags. OS encoders are not presented as risk-free. | Owner / legal |
