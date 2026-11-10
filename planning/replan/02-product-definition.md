# 02 — Recommended Montage Mirage 1.0 product definition (PROPOSAL, owner approval needed)

## 1. One-sentence definition

**Montage Mirage 1.0 is a reliable Windows desktop studio for making videos, songs and music videos from one private, recoverable project.** It covers editing, recording and arranging, with optional encryption and correct, repeatable export.

The core value is **one project across Video, Music and Music Video, plus privacy and protection**. That is what competitors do not combine. Breadth (Image, Live, Stage, DJ, Documents) does not create that value and is not in 1.0.

Evidence for the scope: `01-current-state-audit.md`. Only Video, Music, Library, Export and Protected media are Verified today. Music Video is built but unverified.

## 2. Classification

Classes: 1 = Required for 1.0 · 2 = Important for 1.0 if mature by beta freeze · 3 = post-1.0 feature release · 4 = experimental / long-term · 5 = unnecessary or better done differently.

| Studio / subsystem | Class | Evidence today | Condition / note |
|---|---|---|---|
| Video Studio (edit, effects, transitions, titles, export) | **1** | Verified (golden tests, qa:ui) | Fix the transparent-still parity bug. Test AMD and Intel encoders or fall back to x264 automatically. |
| Music Studio (record audio/MIDI, arrange, mix, WAV/FLAC/MP3/stems) | **1** | Verified J1 1–4, 8; native 71/71 | WASAPI only. Default 128-frame buffer, which is met (0/0 per hour). 64 frames is "best effort", not a 1.0 claim. |
| Music Video ("combined") | **1** | Built, unverified (3462i not run) | It is the product's distinguishing journey. If 3462i cannot pass by beta freeze, 1.0 slips. Do not ship without it. |
| Library, media index, import, Convert, split/trim | **1** | Verified | — |
| Project save, autosave, crash recovery, backups, migrations | **1** | Partly verified; 3464 autosave/crash recovery is queued | Recovery tests are a release gate. |
| Profiles, app lock, project password, protected media, keyring | **1** | Unit + J1 protected 48/48; picker/hidden sign-in/Manager never run in the app | Must be driven in the real app before beta. Fix the assistant-chat deletion on encryption enable, and the plain `account-settings.json`. |
| Player page | **2** | Built, partly verified | Ships if 3511 passes. Otherwise use the existing floating player. |
| VST3 plugin hosting (out-of-process, crash-isolated) | **2** | Planned only (1.6.10 queue) | Musicians expect plugins, but in-process hosting is a crash and data-loss risk. Ship in 1.0 **only** if sandboxed hosting passes the crash-isolation and journey tests by beta freeze. Otherwise it becomes the 1.1 headline. |
| ASIO | **2** | Built, off | Only when `ASIO-EXECUTED` exists. WASAPI is enough for 1.0. |
| AI Assistant (local) | **2 → preview flag** | Built, partly verified | Ship behind an "Experimental" toggle, off by default, until thresholds are calibrated on real data. |
| Help, tutorials, first-run onboarding | **1** | About 25 real help pages; many CHECKLIST rows lack help | Every 1.0 feature needs a help page and a truthful tutorial (HD-1/2). |
| Accessibility (keyboard, contrast, all themes, axe) | **1** | axe in qa:ui; all-themes gate | Screen-reader pass on the main flows: real NVDA run, not just markup review. |
| Localization | **3** | No i18n | Externalize strings before 1.0 (cheap, prevents a later rewrite). Translations come post-1.0. |
| Updates (signed, channelled), installer, uninstall | **1** | Unsigned; private feed | See 03 and 08. Signing is a hard 1.0 gate. |
| Commercial licensing / purchase / licence keys | **1 if 1.0 is paid**, otherwise 3 | None | **Owner decision O-4**: free public beta, then paid 1.0, or free 1.0? |
| Opt-in crash/diagnostic reporting ("Send feedback") | **1** | 1.6.9 task | Local bundle plus explicit consent. No silent telemetry. |
| Built-in web Browser / Private Browsing window | **5 (recommend: hide for 1.0)** | Built, partly verified; large security surface (`browser.ts` 1861 lines) | A creator studio does not need a browser. It adds Electron web-content attack surface and review cost. Keep the code behind a flag and ship "Import from URL / open in system browser" instead. **Owner decision O-5.** |
| macOS / Linux | **3** (preview channel after 1.0) | Never built; no native audio build | Windows-only 1.0, stated honestly. See 07. |
| Image Studio | **3** | Planned only | Image import inside Video stays in 1.0. |
| Live Studio / capture / streaming | **4** | Planned only; G-CAPTURE gate | Experiment. Licensing (no libobs/GPL) is unresolved. |
| Documents studio, Stage, Lighting, DJ studios | **4** | Planned only | Long-term. Remove from version slots (see 13). |
| CLAP/AU/LV2, control surfaces, MPE, Ableton Link, comping | **3** | Planned only | Post-1.0 Music feature releases. |
| Montage Core / CIR / runtime SDK / marketplace / distributed render | **4** (contracts only where 10 says so) | 3514q: PARTIAL | Not a 1.0 prerequisite (see 10). |
| Cloud accounts | **5 for 1.0** | Local profiles only | Local-first is a product strength. |

## 3. Measurable 1.0 acceptance criteria (release-readiness scorecard inputs; see 09 §6)

| Area | Criterion (all evidence-based, from CI or harness artifacts) |
|---|---|
| Stability | 0 open critical/high bugs. Full `npm test` 0 fail on 3 consecutive CI runs. 0 crashes in 3462i plus J1/J2/J4 journeys × 5 runs each. Flaky rate < 0.5 % over 2 weeks. |
| Functionality | Journeys J1 Musician (all 8 stages), J2 YouTuber, J4 Filmmaker, and Combined 3462i pass end to end in the **packaged, signed** build. |
| Performance | `bench:budgets` all green (startup, project open, timeline scrub, export speed vs baseline ±10 %). Audio 0 overruns per hour at 128 frames on the reference PC. |
| Real-time | `test:rt` pass. 1 h soak at 128 frames with 0 overruns on a quiet PC. No IPC/disk/lock waits on the audio thread (static check plus soak). |
| UX | `qa:ui` PR matrix 0 fail; nightly all-themes matrix 0 high; fidelity SIGNOFF for every 1.0 screen; feature inventory complete. |
| Project compatibility | Every project format version since 1.4 opens (golden corpus). Newer-format files open read-only. The migration tests keep the original. |
| Install / update | Clean install, upgrade from the previous beta, uninstall, and reinstall keeping data all pass on Windows 10 22H2 and Windows 11 (VM plus physical). The signed installer shows no SmartScreen block once reputation is established. Update from N-1 works on the public feed. |
| Recovery | Kill during save, export, record and encryption migration means no data loss (recovery test suite). Autosave restore works. |
| Security | SECURITY.md threat model reviewed. Encryption, key and lock tests are 100 % green. No plaintext derived from protected media touches disk (J1 `--protected`). `npm audit --omit=dev` shows 0 high. Dependency licences all on the allowlist. |
| Legal | `PUBLIC-RELEASE-OK` exists. EULA and privacy policy are in the installer and About. FFmpeg source is published. Codec decisions are applied in the build-time profile. |
| Documentation | Every 1.0 feature has a help page with real screenshots. Getting-started tutorials exist for Video, Music and Music Video. Release notes exist. |
| Cross-platform | Windows 10 and 11 x64 only, stated on the download page. Hosted CI green on Windows. Linux/macOS CI builds run only as "compile + unit" health checks; they do not claim support. |

## 4. What 1.0 explicitly is not

It has no Image, Live, Documents, Stage or DJ studios, no macOS or Linux support, no cloud, and no plugin formats other than VST3 (if mature). Translations are not in 1.0, the AI Assistant is experimental, and the built-in browser is hidden (if O-5 is approved). These features are not cancelled; they are sequenced in 03 and 13.

## 5. Benefit, cost, risk and path impact of this definition

- **Benefit:** it turns a 47-version path into one cohesive scope that mostly already exists, so time goes to hardening rather than breadth.
- **Cost:** breadth studios move out by about 12 months or more. Some planned work is deferred (see 13).
- **Risk:** Music Video has not been proven end to end, and that is the largest scope risk. Mitigation: run 3462i first in the execution cycle (12).
- **Path impact:** this is the single largest reduction of the path to 1.0.
