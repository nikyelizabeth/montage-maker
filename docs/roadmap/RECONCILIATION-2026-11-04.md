# Montage Maker roadmap reconciliation (2026-11-04)

Source: owner directive "Master roadmap reorganization & feature-preservation" (2026-11-04 02:40 PT).
Companion files: `feature-inventory.csv` (machine-readable, every old and new feature). Planning drafts live in `planning/roadmap/`. They move into `docs/ROADMAP.md` + `docs/spec/2026-11-04-roadmap-reorg.md` and HANDOFF/CHECKLIST are updated only after 1.6.1 has shipped (safe handoff).

## 1. Current local state and 1.6.1 status (evidence)

- Published: v1.6.0 (master abd7e10). Tags v1.2.0 … v1.6.0 untouched.
- `develop`: all 1.6.1 work, latest b274fe8. Version 1.6.1 prepared (release notes `docs/RELEASE-1.6.1.md`).
- 1.6.1 QA results:
  - F6 (4811e2f): S2 privacy items and small fixes.
  - F6b: panels/backgrounds in-app, all pass.
  - F6c: Browser right-click items, Extract & Convert, 3 Browser windows, WebP on CPU x264 and auto (NVENC): pass. It found one real bug.
  - AF (b274fe8): fixed that bug. Animated transparent GIF/WebP in panels showed white/black in the Preview. `f6c-wx` now 43/43, checked by eye.
  - F6d (bc587ab): menus, Timeline undock/redock, presets, two profiles: pass.
  - npm test 1525/1526 (1 skipped).
- Note: the "animated GIF/WebP timing" item in the directive was investigated. The mismatch was transparency, not frame timing. Frame-by-frame Preview/export comparison at t=0.3 and t=0.8 now matches.
- Release attempt 02:35 STOPPED at `npm test` in the clean main checkout. Two source-text tests assume LF line endings (same class as RF). Nothing was pushed; master restored automatically.
  - Fix queued (0441 RF2, tests only).
  - Second release attempt queued (0442).
  - No new features enter 1.6.1.
- Not verified on real hardware (stays as a 1.6.1 known limitation): a real second monitor or mixed DPI, 125/150% scaling by eye, native OS drag-and-drop onto a panel, and the taskbar title of a locked Browser window.

## 2. Backups and queue reconciliation (done 02:45 PT)

- Full copy: `planning/backups/plan-20261104-0245/` holds the 85 queue files, TASK.md, REPORT.md, reports/ and a queue list.
- The old 1.6.2–1.6.39 tasks (85 files: 52 feature tasks + 33 gate files) were MOVED, not deleted, to `planning/queue-hold/`, with a README. They will not run.
- Live queue now: 0441 RF2 CRLF test fix (running) → 0442 release 1.6.1. Nothing after it.
- **Not started:** anything in the revised roadmap, including 1.6.2 UI cleanup. No revised task files are written to the live queue until you approve section 9.

## 3. Revised release order

The proposed order is kept, with these changes and reasons:

| Release | Content | Change vs your proposal |
|---|---|---|
| 1.6.1 | finish + release | none |
| 1.6.2 | UI/UX refinement (section 4) | Includes the accessibility baseline (half of old Q4). |
| 1.6.3 | keyframes + easing, Ken Burns, speed/reverse/freeze, essential ripple/frame trim + blade/select-right, markers, Paste Attributes, Preview quality/proxy badge (old Q2), Project Notes, editing performance | Old Q2 moves here from 1.6.39. 11 tasks, so split candidate (see 7). |
| 1.6.4 | Documents + text editor | none |
| 1.6.5 | Live capture | none |
| 1.6.6 / 1.6.7 | AI Enhance foundation / advanced | none |
| 1.6.8 / 1.6.9 | Connect: Explorer / Chrome + watch folders | none |
| 1.6.10 | Local AI providers | Small: the OpenAI-compatible adapter (L7) and llama.cpp runtime (L1) already exist. Could be folded into 1.6.6 to save a release (decision 6). |
| 1.6.11 | Advanced timeline | Adds multiple timelines and named/colour rows. |
| 1.6.12 | Colour | Adds HDR care. |
| 1.6.13 | Motion + Effects Library | Old W1 style presets go here, shared with the Effects Library browser. |
| 1.6.14 | Audio + ElevenLabs | Takes old K7 beat sync and K8 ducking. |
| 1.6.15 | Captions, docs→script, fonts, templates | none |
| 1.6.16 | Compositing | none |
| 1.6.17 | Export/delivery | none |
| 1.6.18 | Project management + encrypted portable package | none |
| 1.6.19 | Performance, fullscreen/guides, full accessibility, multi-display, final regression | none |
| 1.7.x | Licensing, signing, beta hardening, 1.0 plan | Plan only now. |

Why UI cleanup must come first: the selection-aware Inspector (UI-7a) is where keyframes, colour and audio controls will live. Building 1.6.3+ controls into the old long Properties stack would mean moving them twice.

Version numbers: 1.6.10–1.6.19 sort correctly after 1.6.9 in semver, so the updater is fine. The unpublished old numbers 1.6.31–1.6.39 are retired. They must never be published, because they would outrank 1.6.10–1.6.19.

## 4. 1.6.2 UI cleanup work breakdown (prioritised)

Basis:
- The current 1.6.1 header: menu row in the title bar; File…Help menus; workspace tabs Montage/Library/Convert/Split-Trim/Jobs/Browser; contextual toolbar Save/Import/Text/Effects/Audio; 5-step Quick bar.
- The 1.6.1 QA screenshots (`planning/app/shots/f6d-*`, `t42-24-header-1920.png`).
- The header measures 57 px at 1920 and 85 px at 1280 against the ≤56 target. That gap is fixed in UI-2.
- Your own screenshots were not attached to this message. Send them and I will add specific callouts to the tasks.

1. **UI-1** Theme tokens; System/Light/Dark live; accents (purple default). Everything else uses these tokens.
2. **UI-2** Header/menu/toolbar polish: contrast at DPI, active tab, overflow menu, command agreement; header height ≤56 at 1280 by wrapping/overflow.
3. **UI-7a** Inspector framework: categories, collapsible sections, search, pin, reset, kept state.
4. **UI-7b** Move every Properties control into the new hierarchy. A preservation test enumerates all old controls.
5. **UI-7c** Scope labels (clip/scene/panel/project), inherited/local markers, multi-select.
6. **UI-8** Export settings into the Export workspace/step.
7. **UI-3** Media cards: filter dropdown off the card face (still reachable plus batch); view modes and sizes; badges.
8. **UI-4** Media toolbar Import/Find/Manage; real empty state ("Start with your media").
9. **UI-5** Media virtualisation and performance at 5,000 items (measured).
10. **UI-6** Library clarity: tree, breadcrumbs, copied vs referenced, empty states, batch actions. Nothing from locked areas.
11. **UI-9** Quick Mode refinement and reversible overwrite warnings; novice walkthrough.
12. **UI-10** Empty states for Library/Timeline/Jobs.
13. **UI-11** Accessibility baseline.
14. **UI-12** Bounded QoL list: save state, export readiness, missing media, selection feedback.
15. **UI-13** Detached-window parity.
16. Gate: QA (in-app at 100/150/200% DPI, windowed/maximised, detached, two profiles, encrypted/hidden limits, old projects, real save/reload/export), prep, release.

Total: 14 feature tasks + 3 gate tasks.

## 5. Old-to-new mapping (zero missing)

All 52 old feature tasks map 1:1 to a new release. Two are split, and the union of their criteria is checked at the later gate. Full rows are in `feature-inventory.csv`; each row points back to the original `queue-hold/` file, whose acceptance text stays authoritative.

- K1 K2 K3 K4 K10 E3 → 1.6.3
- E1 → split: essential part 1.6.3, roll/slip/slide 1.6.11
- Q2 → 1.6.3
- K5 K6 C1 C2 C3 C4 → 1.6.12. C4 is built on Paste Attributes but keeps its own criteria.
- K7 K8 A1 A2 A3 A4 → 1.6.14
- K9 K11 T1 T2 T3 → 1.6.15
- M1 M2 W1 → 1.6.13
- E2 E4 E5 E6 E7 → 1.6.11
- X1–X5 → 1.6.16
- W2 W3 W4 O1–O4 → 1.6.17
- P1–P4 → 1.6.18
- Q1 Q3 → 1.6.19
- Q4 → split: baseline 1.6.2, full 1.6.19

Old gate files: 33 (11 releases × qa/prep/release). New gate files: 54 (18 releases × 3). Each keeps the old gate text.

Differences from your starting hypothesis:
- Markers go to 1.6.3 only. 1.6.11 reuses them.
- Style presets go to 1.6.13, not 1.6.17. Export presets in 1.6.17 reuse the same preset store.
- Q2 is in 1.6.3, not 1.6.2.

No merges remove criteria. There are no duplicate tickets: Paste Attributes (new) and C4 Copy Look (old) share one engine but are tracked as two rows.

## 6. New features added

All new features are listed in the CSV with IDs:
- UI-1…13: themes/accents and the rest of the UI work
- ED-PA Paste Attributes, ED-NOTES Project Notes, ED-PERF editing performance
- DOC-1…7 Documents workspace and editor
- LC-1…6 Live capture
- AE-1…12 AI Enhance
- CN-1…11 Connect (Explorer, Chrome, watch folders)
- LA-1…3 Ollama/LM Studio
- TL-MT multiple timelines
- MO-FX Effects Library
- AU-EL1…2 ElevenLabs
- CA-DOC docs→captions/voiceover, CA-TITLE title presets
- CO-HDR HDR care
- PM-PKG encrypted portable project
- PF-SCALE, PF-MD
- LIC-* (1.7.x, plan only)

Already partly built, so these tasks audit and extend rather than rebuild:
- AI assistant + operation layer (L1–L7)
- Model manager with pinned SHA-256 (D1a)
- Media indexing/embeddings
- Proxies + reverse playback (C2b)
- Panel geometry + media scope (G1–G6)
- Timed text (D2)
- Updates/safe saving (U1–U4)
- HDR
- Jobs and background policies (D11)
- Browser extraction (D7)

## 7. Dependencies, blockers, security, test gates, sizes

**Key dependencies:**
- UI-1 tokens → all UI.
- UI-7a Inspector → K1/K2 and every later control.
- K1 keyframes → K3, M1, M2, A1, X2.
- K10 markers → K7, O2, TL.
- DOC → CA-DOC, AI scripts.
- K9 → T1.
- AE → EX enhance export.
- CN → profiles registry/crypto + Library import.
- W2 → W3.
- Paste Attributes → C4.

**Release blockers (every release):**
- Any Preview≠export mismatch.
- Data loss, or a save/reload/upgrade failure on old projects.
- Any protected-data leak (names, thumbnails, indexes, caches, temp files) across lock/decoy/hidden boundaries.
- A failing test in the clean main checkout.
- Updater regression.
- A feature that is only half wired (an inert button).

**Security and licensing:**
- Connect: shell extension + native messaging host are new attack surface. Authenticated handoff, no key access, path/URL validation, size caps.
- Chrome extension: store review and distribution decision.
- Live capture: DRM and permissions — never bypass; explicit audio grants.
- AI Enhance/Audio models: commercial licence audit and pinned hashes before any weights ship.
- ElevenLabs: user key, consent per upload, no cloning without rights.
- Local AI endpoints: loopback-only by default, SSRF guards.
- Documents: full-text indexes, snippets and temp files encrypted.

**Test gate per release:** qa-engineer + senior-engineer review, then in-app checks:
- 100/150/200% DPI
- detached windows
- two profiles
- encrypted/hidden limits
- old project formats
- real save/reload/export
- frame/audio comparisons
- simulated failed save, interruption and update-while-busy
- clean-checkout npm test

**Estimated tasks:** about 121 feature tasks + 54 gate tasks ≈ 175 queue files, compared with 85 old.

| Release | Feature tasks | Release | Feature tasks |
|---|---|---|---|
| 1.6.2 | 14 | 1.6.11 | 8 |
| 1.6.3 | 11 (split) | 1.6.12 | 7 |
| 1.6.4 | 7 | 1.6.13 | 4 |
| 1.6.5 | 6 | 1.6.14 | 8 |
| 1.6.6 | 6 | 1.6.15 | 7 |
| 1.6.7 | 6 | 1.6.16 | 5 |
| 1.6.8 | 6 | 1.6.17 | 7 |
| 1.6.9 | 5 | 1.6.18 | 5 |
| 1.6.10 | 3 | 1.6.19 | 6 |

**Scope to split if it grows:**
- 1.6.3 — split essentials across 1.6.3 and a following patch.
- 1.6.6 and 1.6.7 — model/licence work can stall.
- 1.6.8 — shell extension packaging.
- 1.6.11 — multiple timelines is the riskiest model change.

**Effort:** at the recent pace (about 30–40 min per task, about 1.3% weekly usage per hour), this is roughly 100+ hours of queue time. That is about 2–3 weekly usage budgets with your 92% stop.

## 8. Files

Planning drafts:
- `planning/roadmap/RECONCILIATION-2026-11-04.md` (this file)
- `planning/roadmap/feature-inventory.csv`

Backup and hold:
- `planning/backups/plan-20261104-0245/` (backup)
- `planning/queue-hold/` (old tasks, held)

After 1.6.1 ships and you approve:
- `docs/ROADMAP.md` (master)
- `docs/spec/2026-11-04-roadmap-reorg.md` (directive + this reconciliation)
- HANDOFF and CHECKLIST updated
- the new 1.6.2 task files written to the live queue

## 9. Decisions needed from you

1. **Approve the revised order** in section 3, including Q2→1.6.3, W1→1.6.13 and the two splits (E1, Q4).
2. **Releases:** may 1.6.2–1.6.19 release automatically after their QA gate, as the old 1.6.2–1.6.39 were approved? Or do you want to approve each one?
3. **Retire 1.6.31–1.6.39 numbering** (never published).
4. **Splitting:** if 1.6.3 gets too big, renumber the following releases (1.6.4 becomes 1.6.5, and so on), or ship the remainder as part of the next release?
5. **Connect packaging:** an optional component of the main installer (recommended), or a separate installer?
6. **Fold 1.6.10 local AI into 1.6.6?** It is about 3 tasks.
7. **Chrome extension distribution:** Chrome Web Store (developer account and review), or an unpacked/sideloaded extension for now?
8. **ElevenLabs:** confirm it is user-key-only and optional, with no bundled key or cost.
9. **Code signing certificate and licensing payment provider** for 1.7.x. Both have costs; this can be planned now and bought later.
10. **Your screenshots** for the 1.6.2 UI tasks: attach them if you want specific fixes called out.
