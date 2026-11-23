## STATE (updated 2026-11-23 by Claude)
Last commit: AU-mix-tools cp2+3 (Claude), on top of 9b5fc1dc7; report planning/reports/AU-mix-tools.md (Result: partial)
Done: checkpoints 1, 2, 3 (planner, measure adapter, MixAssistant panel + music.mixAssistant command, harness mix-tools-ui.mjs all pass, full suite green, build ok, MAP regenerated). UIREVIEW queued: planning/queue/2200a12c-UIREVIEW-AU-mix-tools.md
Next action: none for this task; deferred = production decoder feeding the in-memory analysis store (propose to manager).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: AU-mix-tools
Release: 1.8.5
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: AU-contract
Owns: src/shared/music/mixTools*.ts (new pure gain-staging / masking / assistant plan types); src/renderer/src/components/music/MixAssistant*.tsx (new); native analysis hooks only if AU-contract named them (reuse shared analysis cache); commands registration; test/mixTools*.test.ts; planning/app/checks/*mix-tools*.mjs; planning/reports/AU-mix-tools.md; docs/MAP.md if regenerated
Must-not-touch: Auto Montage UI files; quantize/creative/ai-music Owns; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; sending protected audio to cloud without per-use consent
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/mixTools*.test.ts; harness via planning/hw.ps1 for UI check; full npm test + npm run test:native if native touched; build before final
Patent: none

# Goal
Ship **AI mix tools** (MX-11 auto gain staging, MX-12 masking detection, MX-13 mix/master assistant): previewed, undoable suggestions via validated ops; local-first; optional provider only with explicit per-use consent. Fold old 5017â€“5019. Never apply silently; never a second mixer.

# Acceptance
- One-click gain staging sets healthy levels with preview + undo.
- Masking view shows competing bands + suggested EQ move, previewed.
- Assistant suggestions are genre/target-aware through ops registry; one undo per applied plan.
- Protected audio never leaves the profile without consent; AI opt-in before download/network.
- RT callback never waits; video-only never starts audio service.
- UI uses shared components; all themes; commands in Ctrl K.

# Done when
Targeted + harness evidence quoted; typecheck green; UIREVIEW unblocked.

# Checkpoints
1. Implement pure staging/masking/assistant plan + tests. Done when fixtures pass.
2. UI + commands + protected/consent paths. Done when harness covers preview/apply/undo.
3. Typecheck + relevant native if touched; commit.

# Manager rules (1.8.5 Audio + Auto Montage)
- Additive only; protected plaintext forbidden; AI opt-in + secure keys; no GPL/paid accounts; RT never waits; nothing in exposed-commands.json; OWNER-PRESENT for real-device.
- PREP version = next after 1.8.4b (ask manager if unclear); R Depends PREP + R-release-1.8.4b.

# Manager decisions
- Merge MX11+MX12+MX13 into this single feature Id.
- Model opus because analysis/DSP-adjacent + new assistant UI surface.
- New screen â‡’ UIREVIEW-AU-mix-tools.
