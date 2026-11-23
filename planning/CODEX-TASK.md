## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (VAR-export-recipes CP1+CP2 shared logic)
Done: CP1 pure preset refs/batch plan/parity (shared/variations/exportPreset.ts); CP2 five templates, manual reframe, hook interfaces, slots; test/variationsExport.test.ts 6/6; typecheck clean
Next action: CP3 done (Export variations dialog mode in VariationsDialog.tsx; typecheck clean; qaUi/shortcut/automation/uiSecurity 99/99 + variationsExport pass); write planning/reports/VAR-export-recipes.md, set Status: done, add CODEX-LOG line
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: VAR-export-recipes
Release: 1.8.4
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: VAR-core
Owns: src/shared/variations/exportPreset.ts; src/shared/variations/templates.ts; src/shared/variations/reframeProvider.ts; src/shared/variations/slots.ts; src/shared/exportGoals.ts (additive refs only); src/main/jobs.ts (batch enqueue only); src/renderer/src/components/ExportNormal.tsx + ExportSetup.tsx (variation chip/selector only); test/variationsExport.test.ts test/variationsTemplates.test.ts; planning/reports/VAR-export-recipes.md; planning/app/checks/ optional export-variations harness; planning/app/shots/var-export-*
Must-not-touch: encoder defaults; ffmpeg build; docs/CODEC-LICENSING.md content changes; docs/help (lane B); Variations manager files except documented hooks; BRANCH-* UI; docs/automation/exposed-commands.json; stable checkout/data; AI/model downloads; src/main/ai/
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/variationsExport.test.ts test/variationsTemplates.test.ts (+ export-goal/estimate tests touched); preview/export parity fixtures for 3 sample variations; full suite before final if CSS/tokens
Patent: none

# Goal
Ship **variation-specific export** + the five named recipes with **manual** reframe only, plus hook interfaces for later smart reframe / short-form / language slots. Fold old 4976 + 4978 (+ drafts 496009â€“010). No second preset system; no fake AI providers in UI.

# Acceptance
- Each variation references an existing export goal/preset; missing preset falls back to master with visible notice.
- â€œExport allâ€ enqueues one job per selected variation; output names include variation name; never overwrite without existing confirm; protected outputs follow existing sealed rules; cancel/lock safe.
- Preview resolver output equals export resolver for 3 fixtures (frame/duration/crop).
- Templates: YouTube 16:9, TikTok/Reels 9:16 (centre/manual crop + user highlight marks/length cap), lyric (text slot + background from master), 1:1 teaser (length cap + in/out), clean (exclusions from VAR-core).
- `ReframeProvider` / `HighlightSelector` / `VariationSlots` interfaces + README units/ranges; dummy provider only in tests; UI offers manual reframe only until a real provider registers.
- No codec/default/FFmpeg build change; no network.

# Done when
Targeted tests + parity quote real output; typecheck green; report committed.

# Checkpoints
1. Preset refs + batch export + parity. Done when tests pass.
2. Five templates + manual reframe + hook interfaces. Done when tests pass; no user-visible fake provider.
3. Typecheck + commit.

# Manager rules (1.8.4 Linked variations + branching)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; never delete/overwrite existing project, version, or key; protected projects never write plaintext.
- No network calls or paid services; no GPL/AGPL deps.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.4.
- Export estimate chip stays visible (owner rule).

# Manager decisions
- Merge 4976+4978; smart/short-form/language = hooks only â†’ 90-DEFERRED.
- No UIREVIEW required (medium; export chip only, no new screen) unless activation adds a full new export surface â€” then manager queues one.

## Manager notes
- Shared ui components only; run test/ui/qaUi.test.ts before finishing.
