# Task

Status: queued
Id: POST-SFXb
Release: 1.8.9
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: POST-SFX
Owns: src/renderer/src/components/music/SfxSpotting*.tsx (new); src/shared/commands.ts (SFX spotting entries, held); src/main/library/service.ts (persist `Asset.sfx` via existing library ops only); src/shared/montage/ops (spotting link ops, one undo step each); test/sfxSpotting*.test.ts; planning/reports/POST-SFXb.md
Must-not-touch: ADR/Foley/conform/delivery/spectral UI; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; auto-download/marketplace
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/sfxSpotting*.test.ts; node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts

# Goal
Ship the UI and wiring for SFX spotting on top of `src/shared/music/sfxSpotting.ts` (model, licence gate, online gate, Library `sfx` filter and `Asset.sfx` provenance already done in POST-SFX).

# Checkpoints
1. Library: edit an asset's SFX licence/attribution (shared Library inspector patterns, additive `Asset.sfx`), and an SFX filter chip bound to `LibraryQuery.sfx`. Done when a test shows the edit persists and the filter narrows results.
2. Project ops `sfx.place` / `sfx.remove` (one undo step each, using `placeSfx`/`removeSfx`, `pruneSfxLinks` on marker delete). Done when op + undo tests pass; sealed asset with locked area is refused.
3. `SfxSpotting*.tsx` panel: marker list, search box (local Library only), Place button, refusal reasons shown, all themes, keyboard reachable, labels/tooltips, >=24px targets, empty state; online search toggle default OFF, hidden/denied when locked/decoy (`onlineSearchAllowed`); (i) popover for explanations. Commands registered HELD (not in exposed-commands.json). Done when qaUi + shortcut/automation/uiSecurity tests pass.
4. Credits: `sfxCredits` feeds the credits text. Done when a test shows CC BY attribution reaches the export credits.

# Manager decisions already made
- Online search stays out of this task unless the toggle only gates a stub that makes no network call; no purchases, no auto-download.
- Protected projects never send marker or cue text (`onlineQueryFor` returns '').
