# Task

Status: done (superseded: checkpoints 2 and 3 were finished in the AU-mix-tools session; manager may move this file to _to_delete)
Id: AU-mix-tools-ui
Release: 1.8.5
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: AU-mix-tools (cp1 commit 9b5fc1dc7)
Owns: src/renderer/src/components/music/MixAssistant*.tsx (new); music.mixTools* command registration (internal, held); measurement adapter from the shared analysis cache (src/shared/music/mixToolsMeasure*.ts, new); test/mixTools*.test.ts; planning/app/checks/*mix-tools*.mjs; planning/reports/AU-mix-tools.md; docs/MAP.md if regenerated
Must-not-touch: Auto Montage UI files; quantize/creative/ai-music Owns; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; protected audio to cloud without per-use consent
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/mixTools*.test.ts test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts; harness via planning/hw.ps1; full npm test + build before last commit
Patent: none

# Goal
Checkpoint 2 and 3 of AU-mix-tools. Pure planner `src/shared/music/mixTools.ts` already ships (planGainStaging, detectMasking, planMixTools, mixPlanToCommand -> one `batch`).

# Checkpoints
1. Measurement adapter: build `MixTrackMeasure[]` from the shared analysis cache (rms + <=8 bands per track's clips, via `AnalysisCacheMaps`); never a parallel DB; protected analysis stays private (clearPrivate on lock, never snapshotShared); no audio service for video-only projects. Done when: unit test with fixture AnalysisData. Confirm real band centre frequencies of the analyser and pass them as `bandHz` (the planner assumes octave centres 63..8000 by default).
2. `MixAssistant*.tsx` panel using shared components: preview (before/after dB, explain string), per-step checkboxes, Apply = one undo step through the music command path, masking list with suggested EQ cut preview. Register `music.mixTools*` commands (Ctrl K, held, not in exposed-commands.json). Done when: jsdom test preview -> apply -> one undo.
3. Consent: local heuristics by default; any cloud refine only through CloudClient optIn + `allowsProtected()` refuse; test that protected tracks are refused.
4. Harness check (planning/app/checks/*mix-tools*.mjs) in all themes, screenshots; run the qaUi/shortcut/automation/uiSecurity tests; full npm test + build; report; queue `1-UIREVIEW-AU-mix-tools` (template planning/templates/UIREVIEW-TEMPLATE.md).

# Manager decisions
- Merge MX11+12+13 into this single surface (already decided in parent).
- Masking suggestion = bell EQ cut on the yielding (lower average level) track via `setInserts`, merged with existing inserts; master step via `setMaster`.
