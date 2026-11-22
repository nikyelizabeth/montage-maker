# Task

Status: queued
Model: haiku
Id: L-titles-graphics
Release: 1.8.11
Lane: A
Size: small
Owns: src/shared/ existing TextSpec/variation resolution; src/renderer/src/ text Inspector; src/main/ text render adapter; test/ text goldens; docs/help/video/localized-text.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; test/text.test.ts; test/textShared.test.ts; test/textFit.test.ts; activated TextSpec goldens
Depends: L-version-ui; shared text evaluation and applicable G-TEXT
Output: commit SHA(s) + planning/reports/L-titles-graphics.md

## Goal
Bind localized titles AND graphics text to stable existing text objects. Reuse text layout/font fallback, brand styles and colour transforms; explicit wording/layout overrides keep their source relationship. No new text/colour engine. Journey: J4 stage 6.

## Numbered checkpoints
1. Audit (shared).
2. Localized text. Done when: English/French/Arabic/Hebrew plus Latin digits/emoji keep glyphs, styles and line breaks after reopen; actual preview and export text goldens agree within the documented tolerance; missing fonts warn truthfully; originals and other variants unchanged.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding). Fonts/demo text licences recorded. UI task: follow with a UIREVIEW.
