## STATE (updated 2026-11-10 by Claude)
Last commit: bd4419b4 ARCH-B0b: loadSettings importable under unit runner (Claude)
Done: checkpoints 1, 2, build; full test 1 failure (stray untracked renderer/src/thumbRefreshBus.ts, manager delete)
Next action: follow-up 3511zz1b triages the qa:ui pr failures (pre-existing, not from this task)
Failing: qa:ui pr FAIL 125 (renderer baselines/axe .library-switcher); architectureScaffolding allowlist test (stray file)
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: ARCH-B0b-settings-loader-test
Release: 1.6.11
Lane: A
Size: small
Depends: ARCH-B0-framework-safety-prereqs
Owns: test/settingsShapes.test.ts, test/fixtures/settings-shapes/, src/main/limits.ts, src/main/images.ts (and any further main/ file on the settings import chain), only to replace TS parameter properties with explicit fields
Must-not-touch: behaviour, settings format

# Goal
B0 leftover. Make `loadSettings` importable under the unit-test runner (strip-only TS: no parameter properties) by replacing `constructor(private x)` with explicit fields in the files on the `src/main/settings.ts` import chain (found so far: limits.ts, images.ts). Then add an end-to-end test copying each `settings-1.6.x.json` fixture into a temp userData (`MM_STUB_USERDATA`) and asserting `loadSettings()` keeps the saved values. Then run `npm run qa:ui` pr matrix (0 diffs) per the long-run rule.

# Checkpoints
1. Chain made importable: `node --import ./test/ts-hooks.mjs --test test/settingsShapes.test.ts` loads `src/main/settings`. Done when typecheck + the test file pass.
2. End-to-end assertions per fixture. Done when 1.6.6 (group checkbox -> groupBy month, crf-only -> quality level, boolean indexing off), 1.6.7 and 1.6.8 (smart indexing, folders, unknown fields kept) pass.
3. Full `npm test`, build, `qa:ui` pr 0 diffs.

# Manager decisions
- Parameter-property rewrites are behaviour-neutral and allowed outside the original B0 Owns.
