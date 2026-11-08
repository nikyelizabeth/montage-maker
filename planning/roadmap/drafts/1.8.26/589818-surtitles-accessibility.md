# Task (DRAFT - activation refresh required)

Status: draft
Model: haiku
Id: STAGE-ST6-1.8.26
Release: 1.8.26
Lane: A
Size: small
Depends: STAGE-ST3E-1.8.26, STAGE-ST1B-1.8.26
Owns: src/shared/, src/main/, src/renderer/src/, test/stageSurtitles.test.ts
Must-not-touch: stable checkout/data, runner/control files, unrelated modules, queues outside activated task
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test <audited feature test files>; npm test; npm run build; npm run docs:map:check; native/harness checks through planning/hw.ps1 when applicable
Output: validated commit SHA(s), planning/reports/STAGE-ST6-1.8.26.md

## Goal and acceptance
Add cue/manual-advanced live captions and translated lyrics on second screen, caption export and audio-description track hooks.

## Numbered checkpoints (1-3 hours each; split before execution if audit exceeds this bound)
1. Audit current contracts and existing implementation for this slice; identify exact symbols, fixtures, prior verified behavior and upstream prerequisite evidence. Done when ownership is bounded, required APIs/tests are named and missing prerequisites are explicit rather than mocked.
2. Complete this slice within existing architecture. Done when: Harness covers manual/cue advancement, translation version links, display disconnect and safe restore; exported captions preserve timing/Unicode; audio-description hooks route an actual selected track or clearly report unavailable; use TextSpec and taskbar-safe windows.
3. Validate and document the checkpoint. Done when required commands and applicable platform/harness evidence are quoted in report, help/tutorial and map are current, findings are resolved or assigned before QA, and validated work is committed with updated STATE.

## Execution contracts
DRAFT ONLY: activation planner must resolve current APIs, narrow Owns to exact files and confirm dependencies. All implementation tasks are Lane A; this Lane B session changes planning only. Read docs/MAP.md and every touched module README plus applicable security, project-state, media-access, timing and recovery contracts. Preserve unknown data, undo, existing features and recovery fallbacks. No independent persistence or clock, no new engine/process or production migration without the relevant owner gate. Text uses TextSpec; Documents changes use existing operations. Protected scripts, contacts, show state, recordings, previews, indexes and backups stay encrypted per profile, never shared caches or plaintext disk. No automatic contact upload. No RT waits on IPC/disk/locks; video-only projects never start audio services.

UI uses docs/spec/ux-guidelines.md, shared tokens/components and command/toolbar/menu/panel/inspector registries. Update feature inventory; preserve shortcut reachability and accessible focus, all states/themes/scales 100/125/150/200%, responsive layouts and taskbar-safe multi-monitor output. Each user-visible journey ships current help/COVERAGE, truthful tutorial and inspected real app-harness screenshots. Tests use isolated temporary MONTAGE_USER_DATA/MM_DATA; hardware/harness/native runs use planning/hw.ps1. Cover Windows/macOS/Linux and label missing hardware/platform evidence untested.

Licence gate: own implementation of cue behavior, not QLab code/assets or a compatibility claim. Review every library, protocol SDK, font, voice/model and imported media licence; docs/DEPENDENCIES.md and notices record actual terms. No GPL/AGPL product bundling without review and owner-approved agreement; LGPL only dynamically linked/user-replaceable with obligations met. No purchases/accounts/installing reference software. If blocked, retain interface, add DEFERRED-FEATURES row with reason/unblock/owner need and report it; never silently drop an ST clause. New architecture/security policy requires a written design and applicable independent review before implementation. Recording, security, native/RT, protected state and release work stay sonnet and Lane A.

Commit rule: update STATE before each validated checkpoint commit and stopping; commit on develop after task checks with subject ending (Codex) or actual agent name. Report Agent, journey status, commits, exact command output, screenshots, deviations and remaining risks. Full tests/build before final implementation checkpoint; regenerate/check docs:map after source/contract changes. Never weaken/quarantine encryption, integrity, recovery, recording or preview/export safety tests. Runner handles publication.
