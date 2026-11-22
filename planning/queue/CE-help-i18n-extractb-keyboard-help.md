# Task

Status: queued
Model: haiku
Agents: claude
Id: CE-help-i18n-extractb-keyboard-help
Release: 1.6.17
Lane: A
Size: small
Depends: CE-help-i18n-extract
Overlap-ok: no
Owns: src/shared/i18nCatalogue.ts, src/renderer/src/components/ShortcutsDialog.tsx (1.6.17 keyboard-editing lines only), test/i18nCe1617.test.ts
Must-not-touch: src logic and behaviour (text moves only), native/, docs/help except the strings the page quotes
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/i18n.test.ts test/i18nLocale.test.ts test/i18nCe1617.test.ts; full npm test before the last commit
Patent: none known

## Goal
Remainder of CE-help-i18n-extract. Its cp1-3 moved the source monitor, point-edit, trim and J/L labels. The keyboard help text for the 1.6.17 core-editing keys was not moved: it sits in `ShortcutsDialog.tsx` (around line 205, a paragraph inside the shortcuts dialog) and was left out of scope.

## Manager decisions
- Text only: English output must not change. Any string whose wording would change is left as is and listed under "Not done".
- Keys use the `ce.keyboard.<name>` form and are added in the same commit as the call sites.
- Pseudo-locale test as in test/i18nCe1617.test.ts: every new key starts with `[`, ends with `]`, and differs from English.

## Checkpoints
1. Inventory: list every hard-coded 1.6.17 keyboard-editing string in ShortcutsDialog.tsx with file:line. Done when the list is in the report.
2. Extract those strings into `ce.keyboard.*` keys and call `t()`. Done when `npm run typecheck` passes and test/i18nCe1617.test.ts checks the new keys (English equals the old text).
3. Pseudo-locale pass over the new keys. Done when the test output is quoted in the report.
4. Commit with the report at planning/reports/CE-help-i18n-extractb-keyboard-help.md, update STATE, one CODEX-LOG line.
