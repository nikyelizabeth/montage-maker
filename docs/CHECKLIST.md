# Checklist

## 1.6.21 release checkpoint (2026-11-20)

- [x] QA gate: QA-1.6.21 partial (only `health:check` failed); FIX-QA-1.6.21-health done, `health:check` OK. No QA re-run (manager gate note 2026-11-21).
- [x] PREP-1.6.21: package and lockfile 1.6.21; What's new lists the value/speed graph, panel motion, film looks, effect presets + Preset browser; deferred items stated. Report: planning/reports/PREP-1.6.21.md.

## 1.6.20 release checkpoint (2026-11-20)

- [x] QA-1.6.20 `Result: done` (planning/reports/QA-1.6.20.md): no critical/high open; qa:ui pr 731 checks, 0 fail.
- [x] PREP-1.6.20: package and lockfile 1.6.20; What's new lists curves/wheels, scopes, match colour, copy/paste look + presets, scene detect/apply, optional enhance packs (weights only; still/video enhance jobs not in this cut). Report: planning/reports/PREP-1.6.20.md.

## 1.6.19 release checkpoint (2026-11-20)

- [x] QA-1.6.19c `Result: done` (planning/reports/QA-1.6.19c.md): no critical/high open; native gate at concurrency 1; CLAP editor flake carried as a deferred risk (FIX-QA-1.6.19e done).
- [x] PREP-1.6.19: package and lockfile 1.6.19; What's new (docs/help/whats-new.md) already lists Shared colour; licence checks (heic-decode external module, no Lensfun, RAW deferred) in planning/reports/PREP-1.6.19.md.

## 1.6.18 release checkpoint (2026-11-20)

- [x] QA-1.6.18d `Result: done` (planning/reports/QA-1.6.18d.md): no critical/high open; qa:ui pr blocking 0.
- [x] PREP-1.6.18: package and lockfile 1.6.18; What's new (docs/help/whats-new.md) and HANDOFF updated.

## 1.6.17 release checkpoint (2026-11-20)

- [x] QA-1.6.17-rerun `Result: done` (planning/reports/QA-1.6.17-rerun.md): no critical/high open; qa:ui pr blocking 0; nightly video baselines refreshed with stated cause.
- [x] PREP-1.6.17: package and lockfile 1.6.17; What's new (docs/help/whats-new.md) and HANDOFF updated.

## 1.6.16 release checkpoint (2026-11-20, private draft)

- [x] QA-1.6.16-rerun gate `Result: done (drafts)` (planning/reports/QA-1.6.16.md / QA-1.6.16-rerun.md; product sha `a60d737fa` / FIX `67a0eaaa8`): npm test 6145 / 6135 pass / 0 fail / 10 skipped; qa:ui pr blocking 0; nightly blocking 0; design-tokens HIGH cleared.
- [x] REVIEW-1.6.16 + FIX-REVIEW-1.6.16-ml + FIX-UIREVIEW-FIX-REVIEW-1.6.16-ml + FIX-QA-1.6.16-design-tokens-burnin: 0 critical/high open; gallery mediums remain in queue-hold.
- [x] PREP-1.6.16: package and lockfile 1.6.16; HANDOFF updated; NSIS silent install to `%TEMP%` verified vault hash + vault stays dark without `MM_KEY_VAULT=1`, then uninstalled; typecheck clean; notes in planning/reports/PREP-1.6.16.md and planning/reports/RELEASE-1.6.16.md.
- [x] No unresolved critical/high for a private draft.
- [ ] Before any public release: clear remaining senior-engineer public-build blockers (FFmpeg public-safe gate, ASIO off, packaged sec re-checks); re-confirm browser real OS clicks if it flakes.
- [ ] Unverified here: Scarlett/ASIO soaks, macOS and Linux, real optical burn, real outboard hardware inserts; full test:native under contention; CLAP editor size-held flake (FLAKY.md).

## 1.6.15 release checkpoint (2026-11-18, private draft)

- [x] QA-1.6.15-rerun gate `Result: done (drafts)` (planning/reports/QA-1.6.15.md; product sha `069032932`): npm test 6004 / 5994 pass / 0 fail / 10 skipped; qa:ui pr blocking 0; nightly blocking 0; only ENVIRONMENT-BLOCKED browser real OS clicks for a private draft.
- [x] REVIEW-1.6.15 + FIX-REVIEW-1.6.15-ml + FIX-QA-1.6.15-estimate-btn-a11y: 0 critical/high; medium/low addressed (M1–M4, L1–L13); gallery mediums remain in queue-hold.
- [x] PREP-1.6.15: package and lockfile 1.6.15; HANDOFF updated; NSIS silent install to `%TEMP%` verified vault hash + vault stays dark without `MM_KEY_VAULT=1`, then uninstalled; typecheck clean; notes in planning/reports/PREP-1.6.15.md and planning/reports/RELEASE-1.6.15.md.
- [x] No unresolved critical/high for a private draft (only env-blocked browser real-clicks; allowed for private drafts per CURRENT-RULES).
- [ ] Before any public release: dismiss Bitdefender toast and re-run browser real OS clicks; clear remaining senior-engineer public-build blockers (FFmpeg public-safe gate, ASIO off, packaged sec re-checks).
- [ ] Unverified here: Scarlett/ASIO soaks, macOS and Linux, real optical burn, real outboard hardware inserts; full test:native under contention; CLAP editor size-held flake (FLAKY.md).

## 1.6.14 release checkpoint (2026-11-18, private draft)

- [x] QA-1.6.14 gate `Result: done (drafts)` (planning/reports/QA-1.6.14.md; product sha `2af7e6945`): npm test 5931 / 5921 pass / 0 fail / 10 skipped; qa:ui pr blocking 0; nightly blocking 0; only ENVIRONMENT-BLOCKED browser real OS clicks for a private draft.
- [x] REVIEW-1.6.14 + FIX-REVIEW-1.6.14-ml: 0 critical/high; medium/low addressed or held (L3 note-repeat test-hook gate in queue-hold).
- [x] PREP-1.6.14: package and lockfile 1.6.14; HANDOFF updated; NSIS silent install to `%TEMP%` verified vault hash + vault stays dark without `MM_KEY_VAULT=1`, then uninstalled; typecheck clean; notes in planning/reports/PREP-1.6.14.md and planning/reports/RELEASE-1.6.14.md.
- [x] No unresolved critical/high for a private draft (only env-blocked browser real-clicks; allowed for private drafts per CURRENT-RULES §8).
- [ ] Before any public release: dismiss Bitdefender toast and re-run browser real OS clicks; clear remaining senior-engineer public-build blockers (FFmpeg public-safe gate, ASIO off, packaged sec re-checks).
- [ ] Unverified here: Scarlett/ASIO soaks, macOS and Linux, real optical burn, real outboard hardware inserts; full test:native under contention; CLAP editor size-held flake (FLAKY.md).

## 1.6.13 release checkpoint (2026-11-18, private draft)

- [x] QA-1.6.13 gate `Result: done` for draft/private (planning/reports/QA-1.6.13.md; product sha `ba5af79ad` on the post-FIX rerun): npm test 5877 / 5867 pass / 0 fail / 10 skipped; qa:ui pr blocking 0 (design-tokens pass); nightly blocking 0 after FIX-QA-1.6.13-nightly-baselines; only ENVIRONMENT-BLOCKED browser real OS clicks for a private draft.
- [x] REVIEW-1.6.13 + FIX-REVIEW-1.6.13-ml + FIX-QA-1.6.13-mixer-tokens-music + FIX-QA-1.6.13-nightly-baselines: 0 critical/high; medium/low addressed or held.
- [x] PREP-1.6.13: package and lockfile 1.6.13; HANDOFF updated; NSIS silent install to `%TEMP%` verified vault hash + vault stays dark without `MM_KEY_VAULT=1`, then uninstalled; typecheck clean; notes in planning/reports/PREP-1.6.13.md and planning/reports/RELEASE-1.6.13.md.
- [x] No unresolved critical/high for a private draft (only env-blocked browser real-clicks; allowed for private drafts per CURRENT-RULES §8).
- [ ] Before any public release: dismiss Bitdefender toast and re-run browser real OS clicks; clear remaining senior-engineer public-build blockers (FFmpeg public-safe gate, ASIO off, packaged sec re-checks).
- [ ] Unverified here: Scarlett/ASIO soaks, macOS and Linux, real optical burn, real outboard hardware inserts; CLAP editor size-held flake (FLAKY.md).

## 1.6.12 release checkpoint (2026-11-17, private draft)

- [x] QA-1.6.12 gate `Result: done` for draft/private (planning/reports/QA-1.6.12.md): npm test 5768 / 5758 pass / 0 fail / 10 skipped; qa:ui pr 723 pass / 3 fail / 1 blocking = browser real OS clicks ENVIRONMENT-BLOCKED; nightly medium visual rows only (no critical/high open for a private draft).
- [x] REVIEW-1.6.12-full + FIX-1.6.12-rt-graph-reclaim + FIX-REVIEW-1.6.12-full-ml + FIX-QA-1.6.12-nightly-baselines: 0 critical; the one high (RtEngine graph reclaim race) fixed; medium/low addressed or held.
- [x] PREP-1.6.12: package and lockfile 1.6.12; HANDOFF updated; NSIS silent install to `%TEMP%` verified vault hash + vault stays dark without `MM_KEY_VAULT=1`, then uninstalled; typecheck clean; notes in planning/reports/prep-1.6.12.md and planning/reports/RELEASE-1.6.12.md.
- [x] No unresolved critical/high for a private draft (only env-blocked browser real-clicks high; allowed for private drafts per CURRENT-RULES §8).
- [ ] Before any public release: dismiss Bitdefender toast and re-run browser real OS clicks; clear remaining senior-engineer public-build blockers (FFmpeg public-safe gate, ASIO off, packaged sec re-checks).
- [ ] Unverified here: Scarlett/ASIO soaks, macOS and Linux, real optical burn, real outboard hardware inserts.

## 1.6.11 release checkpoint (2026-11-14, private draft)

- [x] QA-1.6.11b gate `Result: done` for draft/private (planning/reports/QA-1.6.11b.md): tests 4921 / 4914 pass / 0 fail / 7 skipped; qa:ui 731 checks, 725 pass, 1 blocking check environment-blocked (Bitdefender toast), 5 untested.
- [x] PREP-1.6.11: package and lockfile 1.6.11, HANDOFF updated; typecheck, full `npm test` and `npm run build` run for this commit (counts in planning/reports/PREP-1.6.11.md).
- [x] DAW-E9 time-stretch and pitch shift: non-destructive render with Draft/Normal/High quality (partial: no warp-marker editing UI, no transient detection).
- [x] DAW-E10 vocal production: comp region pick/step/remove, basic monophonic pitch correction, vocal template (partial: formant, harmonies, de-essing, dialogue cleanup, breath/silence detection, note-level editing not built).
- [x] DAW-3589a: saved track/bus/master chains play live and render in the mix export; limiter look-ahead in PDC (export refuses unknown types or more than 8 delay/reverb).
- [x] DAW-G2 multi-output instruments (dev builds): each output bus on its own mixer channel.
- [ ] Partial: ST6b/ST6c LTC follow and MTC follow tested in-service loopback only (21/21); MTC send is generator only; no real two-computer cable or 1 h drift run.
- [ ] Partial: built-in effects are usable behind `musicStudio` but live gain-reduction reading is not shown; automation lanes are largely read-only.
- [ ] Not in 1.6.11: CLAP/AU/LV2 (staged only; VST3 hosting continues), MIDI Clock/MTC sync, de-esser, noise reduction, de-click, transient tools, harmonies, dialogue cleanup, breath detection, note-level vocal editing.
- [ ] Unverified here: native/hardware/real-plugin runs, Scarlett and real ASIO, macOS and Linux, in-app DAW-E screenshots, packaged-app checks. Browser real OS click check blocked by a security toast until the owner dismisses it.
- [ ] Open before any public build: senior-engineer blockers listed in HANDOFF "Unresolved issues" (FFmpeg public-safe profile gate, ASIO off, packaged artifact re-checks, lock-screen capture check, no plugin-host IPC).

## 1.6.8 release checkpoint (2026-11-08)

- [x] QA-1.6.8f gate `Result: done` (planning/reports/QA-1.6.8f.md): qa:ui pr matrix 730 checks, 725 pass, 0 fail, 5 untested, 0 blocking; deterministic shots (no baseline refresh).
- [x] PREP-1.6.8: package and lockfile 1.6.8, release notes [RELEASE-1.6.8.md](RELEASE-1.6.8.md), HANDOFF/checklist/matrix updated; full `npm test` (2912 tests, 2911 pass, 0 fail, 1 skipped), typecheck and build run for this commit.
- [x] Sampler (DAW-D10b, D11b): zones, patch JSON and SFZ import, relink; in-app 17/17, 12/12, 9/9.
- [x] Sample browser and slices (DAW-D13b3, D13b4, D13c2, D13c4): audition, pack index, protected audition.
- [x] Drum pattern storage, step editor and MIDI conversion (DAW-D12b).
- [x] Note transform panel (DAW-D6b) and scale fold for recorded takes (DAW-D7c).
- [x] Mixer strip basics (MX-1c), clip gain envelope with protected reopen (MX-3c), pan law (MX-4b).
- [x] Metronome, count-in and tuner (MU-7b); reverse, consolidate, bounce and comp clear (DAW-CARRY-4b).
- [ ] Partial in 1.6.8: DAW-D7 live-input scale lock and pad/arpeggio audition; DAW-D10/D11 sampler under real audio hardware; DAW-D12 drum maps and other clauses; DAW-D13 key analysis, native loop playback, slice conversion; CARRY-3 sample-level editing; MX-1 remainder (3438b/3438c); MU-7 metronome output routing.
- [ ] Hardware unverified: audible sampler, drum, metronome and tuner output, physical MIDI keyboards, 4K display at 150 %, real multichannel input. macOS and Linux unverified.
- [ ] Not in 1.6.8: time stretch, EXS/NKI import, FLAC/MP3/stems export, plugin hosting.

## 1.6.9 release checkpoint (2026-11-12)

- [x] QA-1.6.9 gate `Result: done` (planning/reports/QA-1.6.9.md, from QA-1.6.9g): qa:ui pr 731 checks, 0 blocking.
- [x] PREP-1.6.9: package and lockfile 1.6.9, release notes [RELEASE-1.6.9.md](RELEASE-1.6.9.md), HANDOFF updated; full `npm test` (3972 pass, 0 fail, 3 skipped), typecheck and build run for this commit.
- [ ] Scope not re-audited in PREP-1.6.9: D14 patterns and arrangement regions, D15 MIDI import/export, D17 song format and stems, CARRY-5, PQ-5, PQ-6, PQ-7.
- [ ] Release build source to be decided by the manager: develop HEAD includes later 1.6.10/1.6.11 work; the QA gate covered 853ba05e.

## 1.6.9 PQ-3 i18n foundation (2026-11-09, partial)

- [x] ADR [adr/2026-11-09-i18n-layer.md](adr/2026-11-09-i18n-layer.md): in-house layer on platform `Intl`, no new dependency.
- [x] `src/shared/i18n.ts` + `i18nCatalogue.ts`: ICU-subset placeholders and plurals, number/date/duration/file-size formatting, `en-XA` pseudo-locale; `test/i18n.test.ts` 6/6.
- [x] `npm run lint:i18n`: fails on new hard-coded user-facing text in changed renderer TSX and on new physical CSS properties (calibrated with a probe line in each file type, reverted).
- [x] PQ-3b: the New Music Project dialog (`NewMusicDialog.tsx`) now reads its text through `t()` (`newMusic.*` keys); `MM_LOCALE=en-XA` (isolated unpackaged runs only) switches it to the pseudo-locale; `planning/app/checks/i18n-pseudo-locale.mjs` 5/5 at 1280x800 (150 %) and 3840x2160 (100 %), no clipping or overlap.
- [ ] Next screen to extract: the template names from `shared/music/starter` (still English inside the dialog), then the next 1.6.9 screen.
- [ ] Not done: RTL testing (logical CSS rule only). No translations produced or bought.

## 1.6.7 release checkpoint (2026-11-07)

- [x] QA-1.6.7 gate `Result: done` (planning/reports/QA-1.6.7.md, final status from QA-1.6.7k): tempo-change MIDI record/play, take lock/unlock recovery, PQ-1 crash diagnostics, 610 s real-workload benchmark with 0 xruns, `test:native` 48/48, stall-check race fixed (3x 12/12).
- [x] PREP-1.6.7: package and lockfile 1.6.7, release notes [RELEASE-1.6.7.md](RELEASE-1.6.7.md), HANDOFF/checklist/matrix updated; full `npm test`, typecheck and build run for this commit.
- [x] MIDI recording (D3) in-app: record 15/15, unplaced-take recovery 10/10, graceful quit 9/9 (behind `musicStudio`).
- [x] Piano roll and controller editing (D4/D5) in-app: play and WAV render 11/11, protected reopen 10/10.
- [x] Built-in synth preset picker (D9) with help. Bounce to audio / Freeze track are documented in help but were not separately exercised in QA-1.6.7 (unit and native parity tests only).
- [x] PQ-1 local crash diagnostics (no upload) and PQ-2 rolling backups with restore-as-copy.
- [x] CARRY-1 input latency compensation and protected take placement; CARRY-2 mixer routing UI (output, group/return, sends, polarity).
- [ ] Not in 1.6.7: FLAC/MP3/stems export (WAV only), MX-1/3/4 and MU-3/7 in-app checks (1.6.8), PQ-3, PQ-5, PQ-6, PQ-7 (1.6.9), instrument patch editor, plugin hosting.
- [ ] Hardware unverified: physical MIDI keyboard, real device unplug (simulated only), 4K display, real 4-input recording. macOS and Linux unverified.
- [ ] Not simulated: a real Windows sign-out during MIDI recording; a file written by a released 1.6.6 build (a v3 rewrite was used).
- [ ] Open from D4/D3: detached Music editor host (CARRY-5), MIDI lock durability decision (D3j).

- [x] PQ-8 dependency install checkpoint: within-major Electron/Vite/React-plugin refresh, public-registry lockfile, licence/version log and required checks recorded (Agent: Codex). Native WASAPI flake remains open; this is not release QA clearance.
- [ ] PQ-9 measured budgets and EN-10 supply-chain inventory/policy (original PQ-8-9 task continues with Claude).

- [x] DAW-D8c-F1 timing: measured 960-sample onset gap, fixed shared-clock Play/Locate scheduling; immediate Stop supersedes queued starts without unbounded RT work. See the task report for measured service/app/native evidence; no release gate claimed.
- [x] DAW-D8c-F1 export safety: packaged native service runs with product `--instruments` and no test hooks; real-app protected MIDI-only MMENC2 export authenticates with audible PCM, isolated TEMP/profile plaintext scan clean, mid-instrument cancel leaves no output/partial. Native solo evidence remains at 3328a22.

## 1.6.7 dormant instrument DSP (2026-11-06)

- [x] D8 real JUCE leaf: fixed voices, envelope/filter/LFO, explicit scope/refusal, direct/serialized adapter bit parity, no guarded allocation/deallocation.
- [x] D8a optional expected-generation queue consumption: forced cancellation/replacement retention, clock/observer/counters and guarded SPSC evidence; no production caller.
- [x] D8b dormant existing-mixer source boundary, real JUCE single-advance/crossfade/routing and control-reclamation tests; default/service/offline route still refuses.
- [ ] D8 production service graph/master/insert integration, concurrent generation isolation, transport/chase/loop/offline actual-service parity and user-facing instrument controls/help.

## 1.6.7 MIDI data editor checkpoint (2026-11-06)

- [x] D5 data-only CC/bend/pressure/program/SysEx7 event editing, discrete lane/paged list, preserved unknown/order/bytes, guarded undo and protected reopen; help/tutorial shipped.
- [ ] Native controller/SysEx playback/transmission, instruments and MIDI2/MPE beyond explicit later gates.

- [x] D4 docked data-only note create/select/move/resize/delete/velocity, shared Inspector/undo, plain/protected save-reopen and current help/tutorial.
- [ ] D4 detached editor host (common CARRY-5), physical4K/screen-reader/macOS/Linux evidence.
- [ ] D3j production MIDI lock/native-only durability decision; MIDI recording stays hidden.

## 1.6.7 MIDI port foundation (2026-11-06)

- [x] D2a explicit input lifetime, bounded capture/activity, protected preferences and lock closure.
- [x] D2b output workers, opaque routing, cancellation/panic acknowledgement, explicit output setup and native timestamp mapping; Windows deterministic fixtures only.
- [ ] Physical MIDI timing/loopback and macOS/Linux verification.
- [ ] D3 durable MIDI recording/overdub/punch, track routing UI, instruments and release QA.

## 1.6.6 release checkpoint (2026-11-06)

- [x] QA-1.6.6b: full JS suite, typecheck, build, native build, native/capture tests and isolated in-app protection/recording/privacy checks pass; no critical/high open in the gate.
- [x] C1 setup/devices and C5 crash-safe recording store: tested on Windows; physical multichannel remains untested.
- [~] C2/C2b input capture: production record/arm/monitor/meters work; protected clip placement, input latency compensation, count-in/pre-roll remain unavailable.
- [~] C3 loop/punch and C4/C6 editing: recording windows and existing move/trim/delete/undo work; comp/take selection and additional clip-edit controls remain unavailable.
- [~] C7 mixer/C8 processors: direct audio gain/pan/mute/solo/master work; built-in DSP core tested, GUI inserts and group/send/output routing unavailable.
- [x] C9 stop on lock/logout/quit and protected recovery: production wiring, unit/native checks and in-app lock/graceful-quit recovery pass.
- [~] C10 detached windows: transport dock/detach tested; arrangement/music mixer/plugin bodies unavailable; physical multi-monitor restore untested.
- [~] C11 protected placement, C12 derived operations and C13 routing remain partial as described in [1.6.6-availability.md](1.6.6-availability.md); carry into the next plan. No mock feature marked complete.

Spec: [spec/2026-10-30-editing-release-and-library.md](spec/2026-10-30-editing-release-and-library.md). Status: `[ ]` open, `[~]` partly done (see HANDOFF), `[x]` done and verified.

## Phase A
- [x] A0 Spec, checklist, handoff; separate stable/dev identity and data folders
- [x] A1 Effect scopes (project, scene, panel in scene, clip) and stable randomization; project v4 migration
- [x] A2 Filters (9 + None as listed in the spec, strengths, single/stack/random/cycle, dynamic mode off by default, composition effects); their full controls are part of A5
- [x] A3 Transitions (10 kinds, pools, weights, every Nth, probability, boundary editing, clamping)
- [x] A4 Overlay presets (11 procedural), clip target, blend modes, pools, inheritance
- [x] A5 Effect UI (Quick/Advanced), multi-select, previews, help, performance, estimator terms
- [x] A6 Display titles
- [x] A7 Mixer, EQ, normalization/limiter, monitor volume
- [x] A8 Audio quality (export, Convert; Split / Trim reuses it in A11)
- [x] A9 Equal-part export
- [x] A10 Estimator completion and toolbar estimate
- [x] A11 Split / Trim workspace (fast and precise)

## Phase B
- [x] B1 Verification matrix (spec section 16), estimated vs actual
- [x] B2 Packaged 1.1.0 (NSIS + zip), tag, stable branch, dev worktree, release notes

## Phase C (on `develop`, development identity)
- [x] C1 Protection/data model and migrations
- [x] C2 Library organization/references/titles/views
- [x] C3 Preparation/caches/duplicates
- [x] C4 Shared-password encrypted folders and access layer
- [x] C5 Independent folder passwords and locks
- [x] C6 Individual project protection
- [x] C7 Whole-Library encryption/migrations
- [x] C8 Protected outputs/backups/restore/relocation
- [x] C9 First-run setup
- [x] C10 Tutorial button, contextual tours, help audit
- [x] C11 Security review, performance, packaged testing, regressions

## Phase D (on `develop`, development identity; spec [spec/2026-10-31-browser-extraction-editing.md](spec/2026-10-31-browser-extraction-editing.md))
Product decisions for D5, D7, D10, D11, D12: [spec/2026-11-01-phase-d-decisions.md](spec/2026-11-01-phase-d-decisions.md)
- [x] D1 Integration interfaces confirmed ([PHASE-D-INTEGRATION.md](PHASE-D-INTEGRATION.md)); regression baseline; hover previews (a few in-app checks left for D12, see HANDOFF)
- [x] D2 Repeating text/scripts, text timeline tracks; preview panel selection, text editing, media drag/replace/framing (complete 2026-11-02; remaining by-eye checks in HANDOFF)
  - [x] Repeat schedules in the text model and timing (shared by preview and export)
  - [x] Schedule controls and appearance list in the Text panel (in-app check pending)
  - [x] Long scripts (§18): split by length, source kept, fit to range/scenes with refit, reports and explicit fixes, search (in-app check pending)
  - [x] Scrolling text (§18) (export crop verified with FFmpeg in tests; in-app export check pending)
  - [x] Text timeline tracks (§19)
  - [x] Select panels in the preview (§20): hit test, scoped actions, Replace/Add media, Reveal in timeline, keyboard (panel monitor action waits for D3)
  - [x] Add and edit text in the preview (§21)
  - [x] Drag media and overlays in the preview: drop to replace/insert, framing, layout editing (§22) — 22a drop, 22b framing/overlay drags, 22c scene-layout editing; QA pass with no blockers
  - [x] Backgrounds, free-form scenes, timeline stretching (plan: spec/2026-11-01-d2-backgrounds-plan.md) — B1–B10, QA pass (B11) with no blockers
  - [x] Shared behaviour for text and preview editing (§23): Quick/Advanced exposure, one timing model, parts keep script timing, estimator text term, bounded long scripts, text forgotten on lock; QA pass with no blockers
- [x] D3 Shared-state detachable workspaces and montage-panel monitors (plan: `docs/spec/2026-11-01-d3-plan.md`)
  - [x] D3.1 Window registry, IPC sender validation, fan-out, shutdown fix
  - [x] D3.2 Multi-window playback/wanted state, editor-only flush, lock path, suspend/resume
  - [x] D3.3a Publisher/replica/`rev` protocol (no UI)
  - [x] D3.3b View-mode bootstrap, intents, undo/redo intents
  - [x] D3.4 Pop-out UI (Timeline view; other panels deferred), layout persistence, Dock all/Reset
  - [x] D3.6 Pop-out for Properties, Media/Music, Mixer, Jobs and each large section (Preview and Library tools still open)
  - [x] D3.5 Panel monitors (Panel content mode; crop-of-final deferred), then `qa-engineer` (no blockers left)
- [x] D4 Isolated Browser workspace, homepage/startup, bookmarks, popup blocking, Browser lock (design `docs/spec/2026-11-02-d4-browser-design.md`; pop-out Browser window finished with D5; deferred: history viewer, per-site permission prompts)
- [x] D5 Remembered sessions and optional saved passwords (sealed store: DPAPI + app-lock key; isolated-world capture and click-to-fill; management screen with authenticated reveal/copy; remembered sign-ins list; deferred: two-step logins, iframe forms, security-log entries for reveal/copy, in-app check of the lock-bound path)
- [x] D6 Media on this page sidebar (detection and listing: isolated-world scan plus network-observed media, filters, grouping, selection and the D7 hand-off `setMediaHandler`; deferred: iframes/shadow DOM, auto-refresh on dynamic pages, in-app preview, blob/MSE streams, in-app check of the lock path, see HANDOFF D6)
- [x] D7 Extraction and Extract & Convert (design `docs/spec/2026-11-02-d7-extraction-design.md`; direct files and HLS through the Browser session, Download selected and Extract & Convert to MP4/GIF/sound, folder and/or Library destination, Jobs entry with pause/resume/cancel/retry, pause on Browser lock; hardening pass done: Enhanced Compatibility mode, failure explanations, HLS byte ranges, orphan staging sweep, working Pause while converting, in-app lock and kill checks; later: DASH, separate HLS audio and From/To range added; deferred: persisted extraction jobs and DASH edge cases, see HANDOFF D7)
- [x] D8 Library destination integration (encrypted folders, metadata, preparation, references, lock/recovery; page provenance stored under the destination's protection; fixed Extract & Convert into encrypted Library folders; deferred: unit tests for delivery/transfer provenance, in-app kill-mid-download and lock-during-conversion checks, see HANDOFF D8). Security pass (D7/D8): address-pinning proxy against DNS rebinding, per-hop cookies, path-token redaction, see HANDOFF)
- [x] D9 Custom thumbnails and captures (the two last gaps closed: whole-scene collapse on the timeline and full-output-size capture while playing; per-panel "Use panel as thumbnail" added later on the preview panel card, not yet on the Panels pane or monitor window; see HANDOFF "D9 gaps closed" and "Use panel as thumbnail" for what was not checked by eye)
- [x] D10 Security settings, PIN/password policies, password-after-lock, Argon2id, decoy access, project auto-close, persistent Lock (design `docs/spec/2026-11-02-d10-security-design.md`; Argon2id via hash-wasm with verified lazy migration, persistent attempt limit that really disables the PIN, PIN 4-8 digits, password after 8 h, encrypted security log and failed-attempt alert, Library/Jobs section locks, project auto-close at unlock, decoy session, Security page with unlock gate; deferrals listed in HANDOFF Unresolved issues)
- [x] D11 Background download/export policies, hide/restore, completion actions (design `docs/spec/2026-11-02-d11-background-design.md`: tray hide/restore, close-while-running choice, per-type hidden permission, keep-awake, queue-while-locked option (encryption off), completion notify/sound/open folder/Library, quit/sleep with countdown, export completion choice keep/close/ask, manual-lock ask; deferred: scoped background authorization ("Keep protected jobs running while locked") and the "keep them running this time" lock choice, see HANDOFF D11)
- [x] D12 About/updates (licences list, updater re-verified); packaged integration (dev-identity `--dir` package run with isolated data) and regression (696 tests, hazard list); Phase D is complete except the D9 gaps and the D7 leftovers, see HANDOFF
- [x] F3 Browser right-click menu (links and media, uses the D7 jobs) and bookmarks bar (`showOnBar`, drag to reorder, overflow, set home page, bookmark link/page to bar or list); `test/browserMenu.test.ts`; see HANDOFF F3
- [x] F5 Background layers: F5a core (stack of layers with opacity/blend/enabled, export and preview, `background.*` ops) and F5b Timeline group "Backgrounds (N)" with a row per layer (eye, lock, name, opacity, blend, reorder, delete), Properties > Background layer list; `test/bgLayers*.test.ts`, `test/bgBand.test.ts`; see HANDOFF F5b
- [x] G6 Clear media scope: panel menu, card and drop chooser name three scopes (this clip, this scene only, whole panel), each one undo step; `panelScope.ts`, `panelDropScope.ts`, `test/panelScope.test.ts`, `planning/app/checks/g6-run.mjs`; see HANDOFF G6
- [x] G7 Several Browser windows (new window, move tabs between windows by menu or drag, merge all, open link in new window, remembered at restart, Browser lock closes all); `shared/browserWindows.ts`, `test/browserWindows.test.ts`, `planning/app/checks/g7-run.mjs`; see HANDOFF G7
- [x] G5 Background areas (backgrounds side by side): layer `area` + fit (fill/fit/stretch), Split background (2 side by side, 2 stacked, 3 columns, 2x2, match panel layout) from the Backgrounds menu, Properties and the Preview right-click, area handles in the Preview, Timeline area badge; same picture in Preview and export; `test/bgAreas.test.ts`, `planning/app/checks/g5-run.mjs`; feather not done; see HANDOFF G5
- [x] F7 Still (1-frame) GIFs work like images (kind decided by frame count at scan; zero/missing duration guards); `test/stillGif.test.ts`; see HANDOFF F7
- [x] U4/U4b Update verification (requirements §12): install-on-close rechecks every blocker; installed-build run 1.5.98 → 1.5.99 with a local feed (`planning/app/checks/u4b-*.mjs`); silent install, shut-down before installer, other-profile recheck, migration fixes; QA + senior review done, deferred items in HANDOFF; `test/updateInstall.test.ts`, `test/updateDataSafety.test.ts`.
- [x] U3 Update data safety and security (requirements §7, 8, 10, 11): versioned data-migration hook with backup/verify/restore (`main/dataMigration.ts`), What's New once per installed version, token-in-package build check (`scripts/check-no-tokens.mjs`), HTTPS-only/local-feed guard, signing hooks (disabled), `docs/UPDATES-DATA-AND-SECURITY.md`, `docs/spec/2026-11-03-public-1.0-transition.md`; `test/updateDataSafety.test.ts`.
- [x] U2 Save before updating (requirements §4, 5, 6): save dialog and Update Without Saving confirmation, Save Project & Update (save, verify, recheck blockers, restart), automatic save preference, Restart & Install Now / Install When I Close / Later, other-profile blockers; `InstallUpdateFlow.tsx`, `test/updateInstall.test.ts`.
- [x] U1 Updates (requirements `docs/spec/2026-11-03-updates-safe-saving-requirements.md` §1, 2, 3, 9): 30-minute checks with shared next-check time and backoff, stable-only filter, update notice (`UpdateNotice.tsx`), Preferences → Updates (`UpdateSettingsSection.tsx`); `test/updates.test.ts`. §4-8, 10-12 follow in later U tasks.

- 1.3.0 released 2026-11-02 (D1, D2, extras, updater); tag `v1.3.0`, branch `stable/1.3`.

## HDR export (plan: `docs/spec/2026-11-01-hdr-plan.md`)
- [x] A1-A3 HDR input: detection, tone mapping to SDR in segments, backgrounds, overlays, proxies, thumbnails, Split/Trim, Convert
- [x] B0 Spike: output-signal chains, 10-bit compositing, NVENC metadata (tests)
- [x] B1 `RenderSettings.hdr` (hidden), format/encoder matrix, refusals, encoder arguments and cache tags
- [x] B4 UI (Advanced export, presets, preview note, 5 s sample, help); QA pass without blockers; real exports probed (HLG, PQ, SDR unchanged)
- [x] B2+B3 10-bit segments, joins, scene graph, shaped transitions, overlays/text, backgrounds (real-FFmpeg end-to-end tests)

## Operation layer and media indexing (design: [spec/2026-11-02-operation-layer-design.md](spec/2026-11-02-operation-layer-design.md))
- [x] Operation layer (pure `shared/oplayer/`): 15 project + 5 Library operations, closed JSON schema, dry run, risk, assistant approval by plan hash, atomic batches
- [x] Wiring: `store/ops.ts` (one undo step per project batch, Library batches with inverses), `ops` intent for views, content-free audit (`main/opsAudit.ts`)
- [x] Media indexing: shots, brightness, loudness, silence, sound activity stored on the item (`Asset.analysis`), phase of the preparation loop, Library search terms, Storage dialog controls, "Analyse again now"
- [ ] Deferred: numeric search filters, transcript engine (hook only), embeddings/near-duplicates, audit viewer UI, assistant UI

## Timeline, Storyboard and Media plan ([spec/2026-11-02-tsm-plan.md](spec/2026-11-02-tsm-plan.md))
- [x] A1 Redraw lifecycle + repro harness (detached measurements still to be taken, see HANDOFF)
- [x] A2 Row heights and space distribution (pure `timelineLayout`, density in Rows popover)
- [x] A3 Resizable label column and row height, shared `timelineView` view-state store (docked and detached)
- [x] A4 Popover placement (`placePopover`) for Select matching, Rows and context menus; double-click on a clip jumps to its start and selects it
- [x] A5 Stage A verification (in-app checks docked and detached at 900x500, DPR 1.5, DPR 2; dock/undock keeps zoom and horizontal scroll; 3/40/64-panel measurements and hidden-rows continuity not done, see HANDOFF)
- [x] B1 Pure group layout (`layoutGroups`, `groupAt`) + rows fill free vertical space (`fillRowHeight`); not wired into drawing yet
- [x] B2 Panels group in the canvas: header ("Panels (N)", arrow), fold to a merged-span summary strip, `collapsedGroups` in the shared view state; not in-app verified (B7)
- [x] B3 Music, Overlays, Text groups: headers (arrow, count, "+"), fold to a summary strip, `bottomLayout`; bands stay pinned (not scrolled with the stack); not in-app verified (B7)
- [x] B4 (labels and names, task 9): `PanelConfig.name`, `shared/montage/panelName.ts`, op `panel.rename`, rename by double-click on the timeline label and a field in Panel settings; names shown in Timeline rows/targets, Panels panel, Assign dialog, panel visibility note; not in-app verified (B7)
- [x] B5 (task 10, stage-end verification): full tests 791/791, typecheck, build; detached Timeline at 900x500 and 1400x800 DPR 1.5 with 16 panels: rows fill the window (screenshots `planning/app/shots/t29-10-det-*.png`). Not checked in-app: collapse of each group, 64 panels, rename display, export with groups collapsed (see HANDOFF)
- [x] C1 (task 11, clock rate + shared transport state): `Clock.rate/dir`, `Engine.setRate/stop`, `UiClock.rate/dir`, `COMMANDS.rate/stop`, `RemotePreview` extrapolation, music muted off rate 1; typecheck, `transport.test.ts` (7), `uiSync.test.ts`. No UI yet; not in-app verified (C7)
- [x] C2 (task 12, reverse spike): measured with `planning/app/checks/t29-12-reverse.js`; decision "do not ship reverse"; numbers in the plan
- [x] C2b (task 30, reverse playback): ships on proxies (half-frame seek is exact, ~100 seeks/s); `playReverse`, `VideoPool.dir`, `reverse` command, Reverse control in `TransportBar`; typecheck, `transport.test.ts` (10), full `npm test` 846/846, build; in-app docked + detached (screenshots `planning/app/shots/t30-*.png`)
- [x] C3 (task 13, `TransportBar`): shared component in Preview and Timeline toolbars (docked and detached), `rateLabel`/`rateButtons` in `shared/transport.ts`; typecheck, `transport.test.ts` (8). Not in-app verified (C7)
- [x] C4 (task 14, panel operations): holder registry, `panelStructure.ts` add/remove with remap, ops `panel.add`/`panel.remove`; typecheck, `panelStructure.test.ts` (8). `panel.restore`/`panel.move` and all UI are later (C5/C6)
- [x] C5 (task 15, panel UI): Timeline "+"/label menu (Add, Rename, Remove with confirmation), shared `AddPanelButton` in the Layout panel, `store/panelStructure.ts`; typecheck, `panelStructure.test.ts` (9). Not in-app verified (C7)
- [x] C6 (task 16, reorder panels): `panel.move` op + `movePanel` remap, "Move panel up/down" in the Timeline label menu; typecheck, `panelStructure.test.ts` (11). Not in-app verified (C7)
- [x] C7 (task 17, stage C verification): full tests, typecheck, build pass; `qa-engineer` no blockers (deferred risks in HANDOFF); in-app check partial (add/undo, speeds, Stop); manual checks remain
- [x] D1 (task 18, outline model): `shared/storyboardOutline.ts`, `Scene.name` + op `scene.rename` (inserted scenes only); typecheck, `storyboardOutline.test.ts` (5). No UI yet
- [x] D2 (task 19, outline UI): Tiles | Outline switch, `StoryboardOutline.tsx` virtualised list, `sbMode`/`sbOpen` in the timelineView state; typecheck, `storyboardOutline.test.ts` (6), `timelineView.test.ts` (10). Not in-app verified (D5)
- [x] D3 (task 20, Storyboard actions): layout select for inserted scenes, Add panel, Show in Timeline, selection scrolls the strip; typecheck, scene/storyboard tests. Not in-app verified (D5). Scene-scoped restore and generated-scene layout change not done
- [x] D4 (task 21, scene duplicate): op `scene.duplicate` + `duplicateScene` (inserted scenes only; new ids, texts/overlays copied, links dropped); typecheck, `sceneDuplicate.test.ts` (2). No UI button yet
- [x] D5 (task 22, stage D verification): full tests 819/819, typecheck, build; Outline, select, layout edit seen in the docked app. Not checked: detached window, 200-scene performance, Show in Timeline effect
- [x] E1 (task 23, media order): pure `shared/mediaOrder.ts` (sort, group, usage, flatten to virtual rows); typecheck, `mediaOrder.test.ts` (13). No UI yet (E2)
- [x] E2 (task 24, Media tab sort/group UI): sort/group/usage controls in `MediaLibrary`, `UiPrefs.media` persisted; typecheck, `mediaOrder.test.ts` (13). Not in-app verified (E6)
- [x] E3 (task 25, Library group-by/sort): sort by favourites and recently used, `LibraryPrefs.groupBy` (month, type, folder, favourites, tag), `groupAssets`; typecheck, `library-ops.test.ts` (12). Not in-app verified (E6)
- [x] E4 (task 26, project duplicate scan): `shared/mediaDuplicates.ts`, `main/mediaDuplicates.ts`, IPC `media:findDuplicates`/`cancelDuplicates`/`dupProgress`, `MetaEntry.sha256`; typecheck, `media-duplicates.test.ts` (5). No UI yet (E5)
- [x] E5 (task 27, Remove duplicates dialog + merge): `shared/montage/mediaMerge.ts`, op `media.mergeDuplicates` (review risk), `store/mediaMerge.ts`, `MediaDuplicatesDialog`, button on the Media tab; typecheck, `media-merge.test.ts` (6), `oplayer.test.ts`. Not in-app verified (E6)
- [~] E6 (task 28, final verification): typecheck, full `npm test` 844/844, build clean; `qa-engineer` over stage E: no blockers. In-app checks of Media sort/group, duplicates dialog/merge and Library group-by NOT done (no media files could be created unattended); left for the owner
- [ ] B6-B7

## AI indexing and assistant (plan: [spec/2026-11-02-ai-plan.md](spec/2026-11-02-ai-plan.md))
- [x] D1a model manager core (`shared/models.ts`, `main/models/download.ts`, `test/models.test.ts`; pin route proven on the real CDN)
- [x] D1b settings and UI (`shared/ai.ts`, `shared/entitlements.ts` capabilities, `main/models/manager.ts`, `models:*` IPC, `ModelDialog.tsx`, `test/ai-settings.test.ts`)
- [x] I1b Tier 1 quality signals (`shared/mediaIndex.ts`: blur, exposure, resolution/length classes, dHash, `groupNearDuplicates`, `mergeAnalysis`, `ANALYSIS_VERSION` 2; `main/library/analyse.ts` quality pass; `test/mediaIndex.test.ts`). No duplicate-group UI yet
- [x] I2b (indexing plumbing)
- [x] O1 operation layer delta (`main/opsApproval.ts`, `ops:policy|approve|redeem`, `store/ops.ts` proofs, `library.createFolder|createCollection|addToCollection`, `mayUseProtected` flag, move risk; `test/opsApproval.test.ts`)
- [x] S0 security-log kinds with rate limiting (`securityLog.ts` AI kinds + `RATE_LIMITED`; hooks: model download/verify/remove, ops redeem by source; worker, assistant and cloud hooks arrive with I2/L tasks; `test/securityLogAi.test.ts`)
- [x] V1 stage-end 1 verification (1009 tests, build, in-app checks, `qa-engineer` no blockers; model download, lock-during-indexing and near-duplicate UI not verifiable in-app, see HANDOFF)
- [x] E1 index worker + CLIP embedding API (`main/index/{clipTokenizer,clipTensor,clipImage,embedCore,worker,embedService,embedMain}.ts`, pinned `clip-vit-b32-q`; 5.9 items/s CPU, cold start 1.5 s, peak 645 MB; `test/clipEmbed.test.ts`; worker not yet run inside Electron's utilityProcess)
- [x] E2a vector sidecar (`main/library/vectors.ts`, store load/save/purge, purge on remove and on leaving an area; `test/vectors.test.ts` 9)
- [x] E2b-1 embedding phase (`main/library/embedder.ts`, `main/index/semantic.ts`, `shared/vocabulary.ts`, `MediaAnalysis.semantic`; phase in `prepare.ts`; `test/embedder.test.ts` 12; Smart level cannot be chosen in the UI yet)
- [x] E2b-2 (stale logic, orphan pruning, near-duplicate refinement, lock/crash tests)
- [x] S1 search by meaning (`rankByMeaning`, `Embedder.search`, `library:similar`, "Similar items" in the Library view; `test/search.test.ts` 6)
- [x] S2 smart collections, folder/title suggestions, "Sort new items automatically" (`shared/smart.ts`, `main/index/suggest.ts`, `main/library/suggestions.ts`, `SmartPanel.tsx`; `test/suggest.test.ts` 14)
- [x] V2 stage-end 2: meaning search verified in-app (9/9 known scenes first), protected `vec` file is ciphertext, lock/unlock loop, apply/undo of a folder suggestion, quit during indexing; found and fixed: no UI switch for Smart (Storage checkbox), worker init race, `library:sorted` delivery entry; Help topic "Media analysis and search"; `qa-engineer` run
- [x] L1a LLM runtime manager (pure part): llama.cpp + Qwen3 manifest entries (unpinned until L1b), safe zip extraction, `main/ai/llamaServer.ts` (argument/env builder, health, idle exit, kill on lock/decoy/quit, parent-exit watchdog), "Assistant model" dialog; `test/llama.test.ts` (18)
- [~] L1b pins + downloader retries done (both zips and the GGUF pinned to publisher digests; 3 attempts per file; zip file lists real; `test/models.test.ts` 17). **Measurement pending**: the 2.5 GB model failed its hash on 3 of 3 attempts on this network (tokens/s, memory, cold start, server-gone checks not run; script `planning/app/checks/ai-l1b-measure.mjs` is ready)
- [x] L2 assistant core (Ask mode, main + pure): `shared/assistant/digest.ts` (project digest, fenced/cleaned untrusted text, protected excluded), `shared/assistant/helpRetrieval.ts` (top-3 Help topics as data), `main/ai/assistant.ts` (conversation engine, constrained JSON reply, tool list from `operationSchema()`, size/rate limits, cancel/timeout); `test/assistant.test.ts` (11, fake local model server). Not wired to a channel yet (L3); real-model behaviour unverified (L1b measurement still pending)
- [x] L3 assistant UI (Ask mode): `assistant:status|ask|cancel|clear` channels (decoy neutral replies), `AssistantPanel.tsx` dock + TopBar "Assistant" button, `store/assistant.ts` (in-memory conversation, digest from the Library snapshot, cleared on lock), not-installed state with model download, protected-visibility banner, disabled Suggest/Edit, Stop; in-app check of the not-installed panel only (no real model)
- [x] L4a Suggest/Edit logic (no UI): `shared/assistant/suggest.ts` (reply parse, codes-only findings, repair loop `runSuggestLoop`, `mayAutoApply`, typed tool list), `Assistant.suggest/repair/finish` (max 2 repairs), channels `assistant:suggest|repair|finish` (decoy neutral; mode read from the profile's settings in main), `store/assistant.ts` `suggestChanges`/`applyProposal` (main-minted token, one undo step, audited); `test/assistantSuggest.test.ts` (10, fake local model server, fuzz). No UI yet (L4b); real-model behaviour unverified
- [x] L4b Suggest/Edit UI: mode switch in `AssistantPanel.tsx` (saved as `ai.mode`, Edit asks once per session), change card with per-op checkboxes, risk badges, length before/after, Apply/Reject/Undo; `store/assistant.ts` `approveChange` (re-dry-runs the ticked subset), `undoChange`, `subsetBatch` in `suggest.ts` (+1 test). Real-model check not done (no LLM installed; L1b pending)
- [x] Q-L mid-stage QA over L1-L4: full `npm test` 1131/1132 (1 skipped), build OK, `qa-engineer` run; fixed a start-vs-lock race in `LlamaServer.doStart` (re-check after `freePort`) and a late reply surviving `clear()` in `Assistant.complete`; +1 test. Deferred items in HANDOFF
- [x] L5 Guided creation (pure logic): `src/shared/assistant/montagePlan.ts` (`buildMontagePlan`, `parseStyleReply` + `GUIDED_STYLE_SCHEMA`, `iterationBatch`), `test/montagePlan.test.ts` (7). Not yet wired to the model or the panel (see plan section 9)
- [x] L6 Pre-export checks and settings advice (pure logic): `src/shared/assistant/preExport.ts` (`checkBeforeExport`: missing media, pacing, loudness, text overlap; `targetAdvice` for YouTube/phone/TV with `estimateOutputBytes`; `phraseFindings`/`phraseAdvice`), `test/preExport.test.ts` (7). Not yet wired to the panel or the export dialog (see plan section 9)
- [x] L7 Optional cloud (main side): `src/shared/assistant/cloud.ts` (adapters openai-compatible / anthropic, URL and key checks, exact outgoing text), `src/main/ai/cloud.ts` (`CloudClient`, key sealed in `cloud.bin`), `cloud:*` channels + preload `cloud`, consent dialog in main, `cloud-consent` log; `test/cloud.test.ts` (8, fake local endpoint). No settings/panel UI yet (the profile switch `ai.cloud.enabled` is settable through `cloud:setEnabled`)
- [~] V3 Stage-end 3 (partial, 2026-11-03): full tests/build pass; Ask with the real model and lock-kills-server verified in-app; two bugs fixed (blank panel after the first question, plain app lock not stopping llama-server). Open: Suggest with the real model produced no valid change, Edit and guided creation not checked (guided creation has no model call or panel entry yet). See HANDOFF Verification log
- [x] AI-ONECHAT One assistant chat (no Ask/Suggest/Edit modes) and multiple chats: unified prompt (answer, or answer + batch), change card always inline, `ai.autoApply` ("Apply small, safe changes automatically", off by default), chat list (new, switch, rename, delete with confirm, search by title, project label), `main/ai/chatStore.ts` (encrypted per-profile file, guests/decoy memory only), `shared/assistant/chats.ts`, help topic `assistant`; `test/assistantChats.test.ts`. See HANDOFF
- [x] Z1 Final AI security pass (2026-11-03): `qa-engineer` then `senior-engineer` over the whole AI surface; QA fixes (cloud busy race, chat store serialization and reset race, plaintext chat file removal, AI stop on quit, atomic key file) with tests; SECURITY.md, help topic (`assistant`) and release notes draft (`docs/RELEASE-NOTES-AI-DRAFT.md`). Open items listed in HANDOFF "Unresolved issues". See HANDOFF
- [x] F2 Storyboard scene pictures (2026-11-03, for 1.6.0): tiles and outline show a capture of the composed Preview at the middle of each scene (320 px wide, JPEG data URL held in memory only), lazily for scenes on screen, one at a time and only while paused; cached per scene by a content key, protected-media pictures dropped on lock; first-clip thumbnail as placeholder. `shared/sceneCapture.ts`, `preview/sceneShots.ts`, `components/SceneShot.tsx`, engine `withFrameAt`. `test/sceneCapture.test.ts` (3). In-app checks `planning/app/shots/f2-*.png`. See HANDOFF
- [x] F8 Panel right-click menu and resize (2026-11-03, for 1.6.0): one grouped menu for a panel (Add: filter/effect, overlay, text; Media; Look: opacity, fit; Effects on the panel; Arrange: resize/move, reset to layout, montage-wide move/remove; Rename; Delete with confirm) in the Preview (right-click on the picture, menu key/Shift+F10 for the selected panel) and the Timeline (panel row label; "Panel N menu…" on a clip). `shared/montage/panelMenu.ts` (state, `clearPanelEffects`), `components/PanelMenu.tsx`, `store/panelMenu.ts`, `ContextMenu` groups. "Resize / move" opens layout editing with that panel selected (handles, snapping, Alt, Esc, live size readout, custom layout, Reset). `test/panelMenu.test.ts` (9). Shots `planning/app/shots/f8-*.png`. See HANDOFF
- [x] F8b Resize and move panels directly in the Preview (2026-11-03, for 1.6.0): a selected panel shows 8 handles at once (paused, no other mode) and dragging its body moves it; a click still only selects (4 px drag threshold). Reuses `dragPanel`/`editedLayout` (snap, Alt, size readout, Esc, one undo step per drag, generated layout becomes custom with a note). `shared/montage/panelDirect.ts`, `components/PanelDirect.tsx`, `LayerHandles` `direct` prop. `test/panelDirect.test.ts` (4). Shots `planning/app/shots/f8b-*.png`. Release notes line: "Select a panel in the Preview to resize or move it with handles." See HANDOFF
- [x] G1 Duplicate panel + panel properties plan (2026-11-03, for 1.6.1): `panel.duplicate` op (`shared/montage/panelDuplicate.ts`): new last panel with the original's config, name "<name> copy", media assignments, and in each generated scene its clips (new ids), effects, flip, offset, opacity; offset in custom layouts, next free cell otherwise; one undo step. Items in the Preview right-click menu (Arrange), the Timeline row menu and the panel card. Plan for z-order, border/corner/shadow, per-panel background (G2-G4): [spec/2026-11-03-panel-props-plan.md](spec/2026-11-03-panel-props-plan.md). `test/panelDuplicate.test.ts` (4). In-app check not run (see HANDOFF)
- [x] F1b (2026-11-03): adding a panel to one scene doesn't raise the Rebuild banner (`keepCurrent`); T+/+ Add panel/Draw panel moved to a tools row above the picture so they're visible at the default size. `test/previewAddPanel.test.ts` (11). Shots `planning/app/shots/f1b-*.png`.
- [x] F1 Preview: "+ Add panel" and "Draw panel" (2026-11-03, for 1.6.0): shared `AddPanelButton` with a `scene` prop on the Preview toolbar and the panel card; Draw panel mode (drag a rectangle on the picture, live outline + size readout, snapping as the layout editor, min size, clamped, Esc; also in focus mode); new op `scene.addPanel` (batch `panel.add` + `scene.addPanel`, one undo step, scene gets a custom layout, other scenes untouched); the new panel is selected with its card open. `test/previewAddPanel.test.ts` (10). In-app checks `planning/app/shots/f1-*.png`. See HANDOFF
- [x] QF QA follow-ups (2026-11-03): scene picture key memoised + on-screen first, saved still GIFs become images on open (+ `-pattern_type none`), chats re-sealed (not deleted) when encryption changes, real bookmark outcome messages, new tests for stacked backgrounds, blend/alpha parity, load repair and Preview add panel. Typecheck, `npm test` twice (1305 pass, 1 skipped), build. See HANDOFF
- [x] TS Test suite stall (2026-11-03): racy fixed waits fixed in `test/cloud.test.ts` (Z1 busy ask) and `test/migration.test.ts` (random-bytes marker); `npm test` has `--test-timeout=60000`; `planning/app/checks/suite-loop.mjs` repeats the suite. 8 clean runs. See HANDOFF

- [x] G2 Panel stacking order (1.6.1): `ScenePanel.z`, `shared/montage/panelLook.ts` (`drawOrder`, `restack`), op `panel.restack`, menu items + card buttons + Ctrl+] / Ctrl+[ (Shift: front/back); Preview and export order through `drawOrder` ([spec/2026-11-03-panel-props-plan.md](spec/2026-11-03-panel-props-plan.md)). In-app Preview/export pixel comparison with real media still open (see HANDOFF).
- [x] G3 Panel borders, rounded corners, shadow (1.6.1): `ScenePanel.border/radius/shadow`, `shared/montage/panelEdges.ts`, ops `panel.setEdges` / `panel.copyEdges`, `main/panelEdgesGraph.ts` (export), `compositor.ts` (Preview), card fields (`PanelEdgesFields.tsx`) + right-click "Border & corners" + Apply to all panels. Tests `test/panelEdges.test.ts` (incl. real FFmpeg pixel checks); in-app Preview vs export 2x2 check `planning/app/checks/g3-run.mjs` (mean diff 1.22 vs 1.15 without edges). See HANDOFF.
- [x] G4 Per-panel backgrounds (1.6.1): `ScenePanel.bg` (colour or `layerMedia` picture/video, opacity), `shared/montage/panelBackground.ts`, ops `panel.setBackground` / `panel.copyBackground`, export via `planPanelBackground` + panel-sized background segments as the panel's `SlicePad`, Preview `paintPanelBg` + `panelBgVideos`, card fieldset (`PanelBackgroundFields.tsx`) + right-click "Background". Tests `test/panelBackground.test.ts`; in-app Preview vs export `planning/app/checks/g4-run.mjs` (mean diff 1.4). See HANDOFF.

- [x] BX Browser Extract & Convert fix (1.6.1): dialog no longer hidden behind the page area (`.modal-backdrop` z-index), one format dialog (keep / MP4 / WebM / MOV / GIF / audio / PNG / JPEG / WebP, quality, size, destination, file name, remembered choice) for the right-click menu and the media sidebar; new Convert ops `videoToWebm`, `videoToMov`, `imageConvert`; `test/extract.test.ts`. See HANDOFF BX.
- [x] AX Transparent images export with their transparency (1.6.1): a PNG/WebP/GIF with alpha in a panel is laid on the cell's backdrop (per-panel/project colour, or its background slice) like the Preview, instead of showing the raw colour under transparent pixels; `test/seeThrough.test.ts`. See HANDOFF AX.
- [x] WX/WX2 WebP and image formats (1.6.1): still/alpha WebP export via sharp pipe; animated WebP plays (converted once to a cached video via `localFile`/`localArgs`, like a GIF); TIFF through sharp; unsupported picture formats named at import; `test/webp.test.ts`, `test/animatedWebp.test.ts`. See HANDOFF WX2.

- [ ] UI, menu and workspace plan ([spec/2026-11-03-ui-plan.md](spec/2026-11-03-ui-plan.md), 15.1): P1 `advancedLayout` + wiring done (build notes: [spec/2026-11-03-ui-plan-build-notes.md](spec/2026-11-03-ui-plan-build-notes.md)); P2 `DetachedRail`, section rows, `workspace.focus`, scroll memory done (Preview pop-out/rail deferred: no full-composition view yet); P3 stage-end done (Jobs/Browser banner, all-panels and 5-cycle checks; Stage P complete); H1 `theme.ts` + `accelerator.ts` + header/shortcut measurements done; H2a registry core (`commands.ts`, `menuModel.ts`, `store/commands.ts`, command map) done; H2b App handlers registered, old dropdowns render from the registry (`store/menuItems.ts`) done; H2c `useShortcuts` + `shared/shortcuts.ts` replace the three App.tsx key handlers done (pop-out forwarding deferred); H3a `Popup` (portal, flyouts) + `placeFlyout` + `menuNav` + ContextMenu migration done; H3b `MenuBar` (roving focus, Alt/F10, mnemonics, hover-switch, aria) + `menuNav` mnemonic helpers done (component not mounted until H5/H6); H4a Windows chrome (`shared/chrome.ts`, integrated title bar, no default menu, dark native theme, `window:*` channels, F11, DEV badge, Exit fullscreen) done; H4b macOS native menu + Linux fallback done (unverified on those platforms); H5 `Header` (two rows) + `shared/headerLayout.ts` + `icons.tsx` replace `TopBar`, MenuBar mounted, Project/View/Settings/Tutorial/Mixer removed from the bar done; H6 menus part 1 (Edit, Trim, Timeline, Clip, View, Playback bound to the registry; TimelineView/PreviewPlayer register handlers while mounted) done; H7 menus part 2 (Media menu, Sign out, Help > Keyboard shortcuts from the registry; other menus already bound) done; H8 contextual toolbar (`shared/toolbarModel.ts`, Montage only, tools in header row 2/3, `UiPrefs.toolbar`, Preferences > Toolbar, Reset) done; H9 Command Search (`shared/commandSearch.ts`, `CommandSearch.tsx`, Ctrl/Cmd+Shift+P, static registry only) done; H10 stage-end done (Stage H complete; open: 200 % zoom header overflow, 1280 px header is 3 rows/85 px); W1a `windowState` + startup plan + wiring + Preferences > Startup done (relaunch restore only unit-tested); W1b Setup window-opening option, editor re-clamp on display events, decoy geometry read-only rule done (display change not tested on real hardware); W2 `windowPlacement` + pop-out wiring + Preferences auto-place + Window > Arrange / Reset positions done (geometry unit-tested only; not seen in-app or on multi-monitor); W3 workspace presets (`workspacePreset.ts`, built-ins, custom in `window-state.json`, Window/View menu items, Save/Manage dialogs, Restore default) done (save/apply/rename/delete/default/profile isolation checked in-app; multi-display only unit-tested); W4 stage-end done (full tests, build, 6 pop-out/dock and 3 preset cycles without window or DOM growth; Stage W complete); S1 security/profile integration pass done (`test/uiSecurity.test.ts` 9 tests, SECURITY.md paragraph, monitor windows now block title updates); S2 final done (full tests 1520/1519 pass, build, perf and visual pass, senior-engineer + qa-engineer: no blockers; Command Search closes on lock; stages H, P, W, S complete; untested: multi-monitor/mixed DPI, macOS, Linux, 200 % zoom)

## Roadmap 2026-11-04 (approved; [ROADMAP.md](ROADMAP.md), inventory [roadmap/feature-inventory.csv](roadmap/feature-inventory.csv))
- [x] Roadmap, feature inventory, directive and decisions recorded in `docs/` (docs only).
- [ ] 1.6.2 UI cleanup: next (plan `docs/spec/2026-11-04-ui-cleanup-plan.md`).
- [x] Media player addendum (2026-11-04 03:03 PT, [roadmap/ADDENDUM-PLAYER-2026-11-04.txt](roadmap/ADDENDUM-PLAYER-2026-11-04.txt), CSV rows MP-1..MP-4) recorded; every release from the old 1.6.4 on shifted by one (docs only).
- [ ] Basic unified media player inside 1.6.2 (MP-1 task 2112, MP-2 task 2114).
- [x] DAW v2 addendum (2026-11-04 03:40 PT, [roadmap/ADDENDUM-DAW-v2-2026-11-04.txt](roadmap/ADDENDUM-DAW-v2-2026-11-04.txt), traceability [roadmap/DAW-TRACEABILITY-2026-11-04.md](roadmap/DAW-TRACEABILITY-2026-11-04.md), CSV rows SH-1..3, BR-1, DAW-B..G, DAW-OVERLAP) recorded; DAW releases 1.6.5–1.6.9 inserted, every later release shifted +5 (docs only).
- [ ] 1.6.2 additions from the DAW addendum: SH1 Home + project types + startup preference · SH2 context navigation + workspace presets · SH3 internal music primitives · BR1 Montage Mirage display name · UI7a/UI13 DAW extension points (flag `musicStudio`, off; no mock DAW screens).
- [ ] 1.6.3 essential editing · 1.6.4 Advanced Media Player (MP-3) · 1.6.5 DAW foundation (engine ADR) · 1.6.6 DAW recording/mixer · 1.6.7 DAW MIDI/instruments · 1.6.8 DAW plugins/precision editing · 1.6.9 DAW mastering + music/video · 1.6.10 Documents · 1.6.11 live capture · 1.6.12/1.6.13 AI Enhance · 1.6.14/1.6.15 Connect · 1.6.16 local AI (or in 1.6.12) · 1.6.17 timeline · 1.6.18 colour · 1.6.19 motion/effects · 1.6.20 audio/ElevenLabs · 1.6.21 captions/templates · 1.6.22 compositing · 1.6.23 export · 1.6.24 project management · 1.6.25 performance/accessibility/final coverage · 1.7.x licensing/signing (plan only). All planned, none started.
- [x] 1.6.5 DAW foundation build (B0–B10): engine ADR, audio service, music project model, playback, Mix as WAV, Music Studio workspace, journeys (B10a headless, B10b in-app) and failure drills (B10c); `FLAGS.musicStudio` turned ON in B10d (`src/shared/startup.ts`). Open: 1.6.5 review/QA, then release.
- [x] Unified rendering architecture addendum (2026-11-04 16:27 PT, [roadmap/ADDENDUM-ARCH-2026-11-04.txt](roadmap/ADDENDUM-ARCH-2026-11-04.txt)) recorded.
- [x] ARCH-1 (1.6.5, req 1, 2, 4, 5; [spec/2026-11-04-timing-model.md](spec/2026-11-04-timing-model.md)): timebase video conversions + fixtures · transport authority contract and pure rules (`transportAuthority.ts`) · audio service protocol v2 (hello negotiation, `transportState`/`deviceLost`/`deviceRestored`, `getLatency`, `setClockMaster`, null device, `renderOffline` shape) · null device + automatic device-loss fallback · named pipe now created by the service with a current-user-only DACL, client pid check · RT-isolation tests. Open for later tasks: renderer wiring of the follower (1.6.9), `renderOffline` implementation (DAW-B8), video model migration (1.6.17, list in the timing spec).
- Old queue held in `planning/queue-hold/` until the 1.6.25 gate confirms coverage.

## After Phase D (planned, not started)
- [ ] E0 User profiles on one PC (design: [spec/2026-11-01-user-profiles-design.md](spec/2026-11-01-user-profiles-design.md); build plan [spec/2026-11-02-profiles-plan.md](spec/2026-11-02-profiles-plan.md): P0 spike, P1 foundations (`main/profileContext.ts`, per-role work folders, `MM_ENABLE_LOCK`) and P2 registry (`shared/profiles.ts`, `main/profileRegistry.ts`, crypto design doc) and P3 guards (`main/runRegistry.ts`: run registry, updater owner, heavy-job token) done; P4 stage-end verification done, Stage P1 complete; P5 launcher and picker role done (`main/launcher.ts`, `main/pickerRole.ts`; hidden-profile location handover, picker window and sign-out wiring still to come); P6 migration done (`main/migration.ts`, stub "Set up profiles…" in Settings > Profile); P7 picker window and sign-out done (`main/pickerPage.ts`, `shared/signOut.ts`; tray for a kept-running process still to come); P8 Profile Manager done (`main/profileManager.ts`, `shared/profileAdmin.ts`, `shared/entitlements.ts`, `ProfileManagerDialog.tsx`; approval in the picker not built); next P9 stage-end verification); P10 visibility and privacy done (`shared/privacy.ts`, `main/profilePrivacy.ts`, `main/usernameSignIn.ts`, picker username form, hidden create/hide/unhide/delete in the Manager; plan 13b); P11 sharing done (`shared/sharing.ts`, `main/sharedArea.ts`; reviewed design in plan 5.6; no IPC/UI wiring yet); P12 encrypted shared Library folders core done (`main/shareCrypto.ts`, `sharedArea.ts` library methods; no IPC/UI/key-file wiring yet); P13 stage-end verification done (tests/build/legacy smoke; hidden and share/revoke in-app checks not possible until sharing is wired); P14 docs and threat model done (SECURITY.md "User profiles", Help topic `profiles`); P15 final verification and reviews done (qa-engineer + senior-engineer; migration rollback blocker fixed; sharing ships core-only; deferred risks in HANDOFF); P-ACC add-account entry points, admin setting for who may create accounts, and Guest account done (plan 13c; `shared/accounts.ts`, `main/guest.ts`, `AddAccountDialog.tsx`))
