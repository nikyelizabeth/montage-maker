# Task

Status: queued
Model: sonnet
Id: VAR-core-resolver
Release: 1.8.4
Lane: A
Size: medium
Depends: VAR-design-model
Owns: src/shared/variations/ (new: model.ts, resolve.ts, README.md), test/variations*.test.ts
Must-not-touch: stable checkout/data, src/main/storage.ts, renderer UI, native/
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/variations*.test.ts
Output: commit sha

## Goal
Pure, UI- and Electron-independent core (Montage Runtime rule): variation overlay types, per-item inherit/override flags, stable item ids, and `resolveVariation(master, overlay) -> effective project` shared by preview and export. Variation kinds as data presets: youtube-16x9, vertical-9x16, square-1x1-teaser, lyric-video, clean-version, custom. No storage, no UI.

## Numbered checkpoints
1. Types + flags. Done when model.ts matches the approved spec and unknown fields round-trip (test).
2. Resolver. Done when tests prove: inherited items follow master; overridden items keep their override; removed master item drops from variation unless overridden; deterministic output (same input -> byte-identical JSON); 1000-clip project resolves under a documented bound.
3. Clean-version rule. Done when a "clean" variation can mark items excluded (e.g. flagged clips/lyrics) and the resolver omits them, tested.
4. README + MAP. Done when src/shared/variations/README.md states public interface and allowed dependencies, MAP check passes, commit.

## Manager decisions
Pure functions; no Electron/fs imports; unknown-field preservation; ids never reused.

## Binding acceptance and execution
See 00-overview.md binding block. Journey stage: J1 stage 7.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: VAR-core-resolver ... (Claude)"; update STATE before commit/stop.
