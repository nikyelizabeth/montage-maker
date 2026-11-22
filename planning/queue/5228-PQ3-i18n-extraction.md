# Task

Status: queued
Id: PQ3-i18n-extraction
Release: 1.8.10
Lane: A
Agents: claude
Model: haiku
Size: medium
Owns: src/shared/i18n/ (or the existing string catalogue), src/renderer/src/components/ (string extraction for areas touched in 1.8.10 only), test/i18n*.test.ts
Must-not-touch: stable checkout/data, runner infrastructure, behaviour of any control
Tests: npm run typecheck; the i18n extraction test (existing or new test/i18n*.test.ts)
Depends: PQ4-help-onboarding
Output: validated commit SHA, count of strings extracted, test output

## Goal
PQ-3: extract user-visible strings from the areas this release touched (AI, assistant, enhance, music practice and songwriting, export estimate) into the string catalogue. No change in English text.

## Numbered checkpoints
1. Grep the touched areas for hard-coded user-visible strings. Done when the count is in the report.
2. Extract with identical English text; the catalogue test passes.
3. Commit.

## Binding
planning/replan/1.8.10-common-rules.md.

## Manager decisions
- Extraction only; no translation work in this release.
