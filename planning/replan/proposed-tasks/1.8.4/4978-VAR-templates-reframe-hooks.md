# Task

Status: queued
Model: sonnet
Id: VAR-templates-reframe-hooks
Release: 1.8.4
Lane: A
Size: medium
Depends: VAR-export-presets
Owns: src/shared/variations/templates.ts, src/shared/variations/reframeProvider.ts, src/shared/variations/slots.ts, test/variationsTemplates.test.ts, docs/spec/linked-variations.md (appendix)
Must-not-touch: stable checkout/data, AI/model code, src/main/ai/
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/variationsTemplates.test.ts
Output: commit sha

## Goal
Make the five named variation kinds usable and leave the extension points. Templates: YouTube 16:9 (full master), TikTok/Reels 9:16 highlights (centre/manual reframe per clip with per-clip offset override, highlight selection by user marks or length cap), lyric video (lyrics/caption text slot + background choice from master media), 1:1 teaser (length cap + user-chosen in/out set), clean version (excluded-items rule from 4968). Hooks, not features: `ReframeProvider` interface (so smart reframe, when it arrives, plugs in), `HighlightSelector` interface (short-form tools 1.8.13), `VariationSlots` (text / caption / audio-mix swap slots with per-slot change tracking for language versions PF2-4, 1.8.11). No provider ships as a fake: UI offers only manual reframe until a real provider is registered.

## Numbered checkpoints
1. Templates. Done when each of the five kinds creates a valid overlay from a fixture master and resolves to the right canvas/duration (tests).
2. Manual reframe. Done when per-clip crop offset overrides survive master edits and conflicts follow 4972 rules (test).
3. Hook interfaces. Done when interfaces + README state units/ranges (px/normalised 0..1, ms) and a test registers a dummy provider only in the test to prove the call path; no user-visible fake.
4. Docs + commit. Done when linked-variations spec appendix lists hooks for PF2-4 and short-form tools; commit.

## Manager decisions
Smart reframe/short-form/language remain separate releases; interfaces only here; no model download or AI call.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: VAR-templates-reframe-hooks ... (Claude)"; update STATE before commit/stop.
