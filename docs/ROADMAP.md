# Montage Maker roadmap (approved 2026-11-04)

Master plan after 1.6.1. Approved by the owner on 2026-11-04. Permanent references in [roadmap/](roadmap/):
- [RECONCILIATION-2026-11-04.md](roadmap/RECONCILIATION-2026-11-04.md): old-to-new mapping, dependencies, blockers, task counts.
- [feature-inventory.csv](roadmap/feature-inventory.csv): every old and new feature (one row each) with status, evidence, new release/task, acceptance pointer, dependencies, security notes. **Look up a feature here first.**
- [DIRECTIVE-2026-11-04.txt](roadmap/DIRECTIVE-2026-11-04.txt): the owner's requirements (section B = 1.6.2 UI cleanup; D = per-release requirements).
- [DECISIONS-2026-11-04.txt](roadmap/DECISIONS-2026-11-04.txt): the owner's decisions and the 02:53 addendum.
- [ADDENDUM-PLAYER-2026-11-04.txt](roadmap/ADDENDUM-PLAYER-2026-11-04.txt): the owner's 03:03 PT integrated media player addendum (CSV rows MP-1..MP-4). It shifted every release from the old 1.6.4 onward by one; numbering in the table below is current, and other documents written earlier in the day (RECONCILIATION, DIRECTIVE, DECISIONS) may still use the pre-addendum numbers.

If this file and the directive disagree about detail, the directive and the original task files in `planning/queue-hold/` win. Nothing may be silently dropped: a feature that moves is changed in the CSV, never deleted.

## Release order

| Release | Content |
|---|---|
| 1.6.1 | Finish and release (no new features). |
| 1.6.2 | UI/UX refinement: themes/accents, header/menu polish, Inspector, Export step, Media cards/toolbar/virtualisation, Library, Quick Mode, empty states, accessibility baseline, QoL list, detached parity. **Plus the basic integrated media player** (MP-1 task 2112, MP-2 task 2114). Plan: `docs/spec/2026-11-04-ui-cleanup-plan.md`. |
| 1.6.3 | Keyframes + easing, Ken Burns, speed/reverse/freeze, essential ripple/frame trim, blade/select-right, markers, Paste Attributes, Preview quality/proxy badge (old Q2), Project Notes, editing performance. Split if too large. |
| 1.6.4 | **Advanced Media Player** (MP-3): playlists/queue, A/B repeat, frame-by-frame, subtitle/audio track selection, normalization, comparison viewing, send range to Timeline, saved size/position, exports/Jobs/Browser sources. |
| 1.6.5 | Documents workspace + text editor. |
| 1.6.6 | Live capture (livestream recordings open in the unified player, MP-4). |
| 1.6.7 | AI Enhance foundation (enhancement controls reachable from the player, MP-4). |
| 1.6.8 | Advanced AI Enhance. |
| 1.6.9 | Connect: Explorer integration (Explorer "Open in Montage Maker player", MP-4). |
| 1.6.10 | Connect: Chrome extension, watch folders. |
| 1.6.11 | Local AI providers (Ollama, LM Studio), unless folded into 1.6.7 (only if low risk). |
| 1.6.12 | Advanced timeline (roll/slip/slide, J/L, nesting, multiple timelines, tracks, shortcuts, history). |
| 1.6.13 | Colour (incl. HDR care). |
| 1.6.14 | Motion + Effects Library (incl. old W1 style presets). |
| 1.6.15 | Audio + ElevenLabs (incl. beat sync, ducking). |
| 1.6.16 | Captions, documents-to-script, fonts, templates. |
| 1.6.17 | Compositing. |
| 1.6.18 | Export/delivery. |
| 1.6.19 | Project management + encrypted portable package. |
| 1.6.20 | Performance, fullscreen/guides, full accessibility, multi-display, final regression. |
| 1.7.x | Licensing, code signing, beta hardening, 1.0 transition. **Plan only**; nothing is purchased. |

Why 1.6.2 first: the selection-aware Inspector is where keyframes, colour and audio controls will live; building them into the old long Properties stack would mean moving them twice.

## Owner decisions (2026-11-04)

- **Releases publish automatically after their QA gate** (owner, 2026-11-04 02:53; supersedes the 02:50 rule "ask before each stable publication"). Still never publish with an unresolved critical or high data-loss, security or rendering bug. Implementation tasks need no approval between them.
- **Version numbers:** the unpublished 1.6.31–1.6.39 numbering is retired and must never be published (they would outrank 1.6.10–1.6.19 in semver). Published numbers and updater compatibility are unchanged.
- **Splitting:** smaller, well-tested releases are preferred; add releases when a feature needs it, and preserve all functionality. Candidates: 1.6.3 (11 tasks), 1.6.7/1.6.8 (model and licence work), 1.6.9 (shell extension), 1.6.12 (multiple timelines).
- **Connect** is an optional component of the main installer, with an Explorer-integration on/off toggle. The Chrome extension is a separate optional install, unpacked/developer install first; Chrome Web Store later for the public release (design so the move needs no major rework). Minimal permissions; the extension never sees credentials or keys. Connect must authenticate into encrypted profiles and reach individual Libraries, nested folders and projects.
- **ElevenLabs** is optional and uses each user's own API key only. No bundled key, no cost to Montage Maker, and users are told that ElevenLabs may charge for API use.
- **Local AI (Ollama, LM Studio)** is folded into 1.6.7 only if that is low risk; otherwise it stays in 1.6.11 (CSV rows LA-1..3).
- **Integrated media player** (addendum 03:03 PT): basic player in 1.6.2 (MP1/MP2), advanced player as its own release 1.6.4 (MP-3), later features wire their media into the same player (MP-4); no second player or engine. Source playback never moves the project playhead; protected media only in an unlocked session. Never trade away security, reliability or AI edit permissions to combine tasks.
- **Signing and licensing** are planned now; nothing is purchased or subscribed to. Code signing must be done before a commercial public release. Free/Pro, account entitlements, device approval and account recovery are preserved in the plan (see `docs/spec/2026-11-03-public-1.0-transition.md`).
- **1.6.2** refines the 1.6.1 header, named menus, workspace tabs, contextual toolbar, Command Search and 5-step Quick bar; it does not rebuild them. Light/Dark/Follow System and accent colours are kept.
- **Preservation:** no function may be lost, merged away or downgraded. Every moved control gets a preservation test.

## How releases are split

- Per release: feature tasks, then three gate tasks (qa, prep, release). Tasks are written to the live queue one release at a time, from the CSV rows and the matching `planning/queue-hold/` task text (whose acceptance criteria stay authoritative).
- Release blockers (every release): Preview≠export mismatch; data loss or an old project failing to load/save/upgrade; any protected-data leak across lock/decoy/hidden boundaries; a failing test in the clean main checkout; updater regression; a half-wired (inert) feature.
- Gate: qa-engineer + senior-engineer review, in-app checks (100/150/200% DPI, detached windows, two profiles, encrypted/hidden limits, old project formats, real save/reload/export, frame/audio comparisons, failed save/interruption/update-while-busy), clean-checkout `npm test`.
- Split tasks (E1 → 1.6.3 + 1.6.12; Q4 → 1.6.2 + 1.6.20) are checked as a union of the original criteria at the later gate. If a release is split, following releases may be renumbered; published numbers never change.

## Where each feature lives

`docs/roadmap/feature-inventory.csv`: `Feature ID`, original source (the `planning/queue-hold/` task file for old features), status (a–f as in the directive), evidence, new release/task, acceptance pointer, dependencies, security notes. Row groups: K/M/C/E/A/T/X/W/O/P/Q (old queue), UI-1..13 (1.6.2), MP-1..4 (1.6.2 / 1.6.4 / later), ED-* (1.6.3), DOC (1.6.5), LC (1.6.6), AE (1.6.7–8), CN (1.6.9–10), LA, TL-MT, MO-FX, AU-EL, CA-*, CO-HDR, PM-PKG, PF-*, LIC-*.

## Held queue

The 85 old task files (1.6.2–1.6.39) were moved, not deleted, to `planning/queue-hold/`; a full copy is in `planning/backups/plan-20261104-0245/`. Keep both until the 1.6.20 gate confirms every CSV row is covered.
