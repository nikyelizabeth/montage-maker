# Checklist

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
- [x] F1b (2026-11-03): adding a panel to one scene doesn't raise the Rebuild banner (`keepCurrent`); T+/+ Add panel/Draw panel moved to a tools row above the picture so they're visible at the default size. `test/previewAddPanel.test.ts` (11). Shots `planning/app/shots/f1b-*.png`.
- [x] F1 Preview: "+ Add panel" and "Draw panel" (2026-11-03, for 1.6.0): shared `AddPanelButton` with a `scene` prop on the Preview toolbar and the panel card; Draw panel mode (drag a rectangle on the picture, live outline + size readout, snapping as the layout editor, min size, clamped, Esc; also in focus mode); new op `scene.addPanel` (batch `panel.add` + `scene.addPanel`, one undo step, scene gets a custom layout, other scenes untouched); the new panel is selected with its card open. `test/previewAddPanel.test.ts` (10). In-app checks `planning/app/shots/f1-*.png`. See HANDOFF
- [x] QF QA follow-ups (2026-11-03): scene picture key memoised + on-screen first, saved still GIFs become images on open (+ `-pattern_type none`), chats re-sealed (not deleted) when encryption changes, real bookmark outcome messages, new tests for stacked backgrounds, blend/alpha parity, load repair and Preview add panel. Typecheck, `npm test` twice (1305 pass, 1 skipped), build. See HANDOFF
- [x] TS Test suite stall (2026-11-03): racy fixed waits fixed in `test/cloud.test.ts` (Z1 busy ask) and `test/migration.test.ts` (random-bytes marker); `npm test` has `--test-timeout=60000`; `planning/app/checks/suite-loop.mjs` repeats the suite. 8 clean runs. See HANDOFF

## After Phase D (planned, not started)
- [ ] E0 User profiles on one PC (design: [spec/2026-11-01-user-profiles-design.md](spec/2026-11-01-user-profiles-design.md); build plan [spec/2026-11-02-profiles-plan.md](spec/2026-11-02-profiles-plan.md): P0 spike, P1 foundations (`main/profileContext.ts`, per-role work folders, `MM_ENABLE_LOCK`) and P2 registry (`shared/profiles.ts`, `main/profileRegistry.ts`, crypto design doc) and P3 guards (`main/runRegistry.ts`: run registry, updater owner, heavy-job token) done; P4 stage-end verification done, Stage P1 complete; P5 launcher and picker role done (`main/launcher.ts`, `main/pickerRole.ts`; hidden-profile location handover, picker window and sign-out wiring still to come); P6 migration done (`main/migration.ts`, stub "Set up profiles…" in Settings > Profile); P7 picker window and sign-out done (`main/pickerPage.ts`, `shared/signOut.ts`; tray for a kept-running process still to come); P8 Profile Manager done (`main/profileManager.ts`, `shared/profileAdmin.ts`, `shared/entitlements.ts`, `ProfileManagerDialog.tsx`; approval in the picker not built); next P9 stage-end verification); P10 visibility and privacy done (`shared/privacy.ts`, `main/profilePrivacy.ts`, `main/usernameSignIn.ts`, picker username form, hidden create/hide/unhide/delete in the Manager; plan 13b); P11 sharing done (`shared/sharing.ts`, `main/sharedArea.ts`; reviewed design in plan 5.6; no IPC/UI wiring yet); P12 encrypted shared Library folders core done (`main/shareCrypto.ts`, `sharedArea.ts` library methods; no IPC/UI/key-file wiring yet); P13 stage-end verification done (tests/build/legacy smoke; hidden and share/revoke in-app checks not possible until sharing is wired); P14 docs and threat model done (SECURITY.md "User profiles", Help topic `profiles`); P15 final verification and reviews done (qa-engineer + senior-engineer; migration rollback blocker fixed; sharing ships core-only; deferred risks in HANDOFF); P-ACC add-account entry points, admin setting for who may create accounts, and Guest account done (plan 13c; `shared/accounts.ts`, `main/guest.ts`, `AddAccountDialog.tsx`))
