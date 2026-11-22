# Game Audio toolset (1.8.11c / d / e / f): shared acceptance (binding for every task file of these releases)
Agent: Claude (PLAN-game-audio, 2026-11-21). Source: planning/roadmap/ADDENDUM-GAME-AUDIO-2026-11-11.md (owner 2026-11-11 19:35 PT). Every task file points here.

## Scope limits (owner, never plan or build)
Our own in-game audio runtime/middleware; Wwise/FMOD SDK integration; console SDKs. Mirage CREATES, ORGANISES, VALIDATES and EXPORTS game audio as files + metadata. Engine bridges: file/metadata exports first (1.8.11c/d/e); engine plugins only in 1.8.11f after each engine's plugin licence terms are checked (unclear = DEFERRED row in planning/roadmap/DEFERRED-FEATURES.md, no code).

## Standard checkpoints 1 and 3 (checkpoint 2 is task specific)
1. Audit against current source/contracts. Done when exact symbols, predecessor report SHAs, existing test commands and missing behaviour are recorded in the report; verified work is not repeated; if a Depends item is not in the code, stop with `Result: waiting` naming it (never build the dependency here).
3. Verify, document, commit. Done when named checks have real recorded output, failure/recovery cases pass, help page + COVERAGE entry + real harness screenshots (user-visible work) are recorded, `npm run docs:map:check` passes, STATE updated, validated checkpoint committed. Missing dependency/hardware/licence = waiting/partial, never mocked.

## Reuse list (audit at planning time, develop 2026-11-21; never rebuild)
- Present in src/: `src/shared/gameMetadata.ts` (GameMetadata, GameLoopPoints, GameExportProfile registry `registerGameExportProfile`/`listGameExportProfiles`, task 3591g), `src/main/library/loopFind.ts` (LoopFinder), `src/shared/loudnessPresets.ts`, `src/shared/stemVariants.ts` (planStemVariants, format variants), `src/main/interchange/{otio,edl,sendTo}.ts`, `src/main/audioRender.ts`, `src/main/audioEncode.ts`, `src/main/jobs.ts`, `src/main/mediaDuplicates.ts`, `src/shared/sendTo.ts`, `src/main/derivedAudio.ts`, `src/main/audioProtected.ts`.
- Come from earlier planned releases (Depends; not built here): recognition packs CLAP/Whisper/Silero (1.6.x model packs), sampler + convolution + Acoustic Space Designer (1.6.12), universal modulation (R12b-EP2), clip launcher (1.8.7), linked variations / project branching (1.8.4), immersive panner/binaural (1.8.8), ADR/Foley/cue sheets (1.8.9), captions (1.8.3), localization (1.8.11/1.8.11b), OTIO/EDL (1.8.2).
- Native sampler sustain-loop rendering is DEFERRED (DEFERRED-FEATURES, 2026-11-07, DAW-D13c4). The loop designer here renders loops OFFLINE (equal-power crossfade, sample-accurate points) and auditions via the normal player; it never needs the native sustain loop. When that native path lands it is a later in-app audition upgrade, not a Depends.

## Binding rules
- Read docs/MAP.md + module READMEs first; keep dependency directions (core pure, main revalidates, renderer uses the guarded bridge). Reuse operation/undo, project-state, jobs, presets, design tokens, i18n, command registry. No second export/job/loudness/library pipeline.
- Protected projects: game assets, dialogue, scripts, takes and derived banks are encrypted like other media; no plaintext temp files or plaintext in the shared cache; export to a user-chosen folder is the only plaintext sink, behind the existing explicit-export confirmation. Locked/hidden/decoy boundaries and Private Browsing stay enforced. No automatic uploads; no cloud dependency; local export stays the default.
- Video-only projects never start the audio service; RT audio thread never waits on disk/IPC/locks. Game tools are an optional toolset behind a feature flag (ships dark until QA): project without game metadata is byte-identical and opens in older builds (read-only fallback for newer game-metadata versions, backup before migrate).
- Exports are deterministic for a fixed seed/recipe: variation banks record recipe (source hash, seed, parameter ranges, tool version) AND files; naming is stable; engine folders never overwrite without confirmation.
- Open formats only: documented JSON/XML schemas with `schemaVersion`, round-trip tests; metadata written into files (WAV `smpl`/`cue `/`LIST`, OGG comments) verified by re-reading with ffprobe and an independent parser in tests.
- Licensing: no GPL/AGPL product code, no engine SDK files committed, record any new dependency/model in docs/DEPENDENCIES.md; engine trademarks only descriptively (nominative use).
- UI follows docs/spec/ux-guidelines.md, shared components/tokens, one command = one registry entry (Ctrl K), priority tiers per control, all themes, 100/150/200 % scales, taskbar-safe windows; help text behind "?" popovers. Every user-visible feature ships docs/help page + real harness screenshots; every newly possible journey stage ships a fixture tutorial. English-source i18n, pseudo-locale tests.
- Platforms: Windows tested; macOS/Linux labelled tested vs unverified. App/native/GPU runs via `planning/hw.ps1` with isolated TEMP `MONTAGE_USER_DATA`/`MM_DATA`. Never touch stable checkout/data. Never quarantine safety/encryption/integrity/recovery tests.
- Commit rule: targeted tests + `npm run typecheck` per checkpoint; full `npm test` + `npm run build` once before the LAST commit of a task. Commit on develop: `<release> game-audio: <Id> ... (<Agent>)`. No manual push/tag/publish.
- Report planning/reports/<Id>.md: `Agent:`, `Result:`, outputs, screenshots, risks, follow-ups, SHAs.

## Manager decisions already made (planner)
1. Version labels: no free semver slot between 1.8.11b and 1.8.12, so 1.8.11c (G1), 1.8.11d (G2), 1.8.11e (G3), 1.8.11f (later), same precedent as 1.8.4b/1.8.11b: the MANAGER sets the runner semver at each prep. Later milestones (1.8.12+) are NOT renumbered, no scope dropped.
2. Queue prefixes 5278a/b/c/d (sort after 5277zz, before 5280).
3. Loop designer renders offline (see Reuse list); native sustain loop stays DEFERRED.
4. Engine profiles are data (registered via the existing GameExportProfile registry), not code per engine; adding an engine = one profile + tests.
5. Adaptive music = open JSON definition + exported stems; Mirage ships a preview simulator only, never a runtime.
6. Whisper alignment is local-only and consent-free (no upload); any cloud provider path is out of scope.
