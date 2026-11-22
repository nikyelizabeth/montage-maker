## STATE (updated 2026-11-21 by claude)
Last commit: (this commit) IMG-quick-edit: quick-edit stack, panel, help
Done: cp1 map, cp2 surface + stack + export, cp3 help/shots/tests/build
Next action: none for this task (follow-ups in planning/reports/IMG-quick-edit.md)
Failing: test/windows.test.ts "live:schedule-fire has no delivery entry" (Live lane, not touched here)
Files in progress (uncommitted): none after commit

# Task

Status: done
Id: IMG-quick-edit
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: IMG-core
Owns: quick-edit mode UI + ops (crop, adjust, filter, export) reusing existing colour/effects VOR; non-destructive edit stack stored additively; optional minimal before/after toggle if cheap; help; tests; harness shots
Must-not-touch: stable checkout/data; runner/release scripts; queues; second image pipeline; full layer/retouch engines; GPL/AGPL; Lensfun; network AI; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/image-quick-edit*.test.ts (create or map); preview/export parity where applicable; full npm test + build before final
Patent: none

# Goal
Ship ST-11 **quick-edit mode** (crop, adjust, filter, export) for users who do not need layers â€” wired through existing colour/effects operations, not a parallel filter stack.

# Acceptance
- Crop / adjust / filter / export available in quick-edit; edits non-destructive; originals untouched.
- Ops reuse VOR/colour/effects definitions; no duplicated filter implementations.
- Export path respects IMG-metadata-privacy when that lands (or leaves a clear hook + dark control until then).
- Help + shots (desktops 2/3/4); dark behind imageStudio when flag off.
- Nothing in exposed-commands.json.

# Done when
Targeted tests pass with quoted output; typecheck green; final full test/build; help/shots present.

# Checkpoints
1. Map VOR ops usable in still quick-edit; name Owns/tests. Done when ledger matches.
2. Implement quick-edit surface + non-destructive stack + export. Done when tests quote real output.
3. Help/shots + typecheck + targeted + final full test/build.

# Manager rules (1.7.2 Image Studio)
- Non-destructive edits; originals never modified; project/Library format changes additive only (optional fields + requires-features); no destructive migrations.
- Metadata privacy: stripping/redacting EXIF/GPS on export is opt-in-clear and tested; protected profiles never leak plaintext to disk.
- RAW/codec libraries: MIT/BSD/Apache only (LGPL only dynamically linked); no GPL/AGPL; no purchases; no Lensfun until the owner's LEGAL-lensfun decision (defer).
- No network calls; AI features only on user opt-in with local models (downloads only on opt-in).
- Large-image budget: memory/time budgets with tests; no UI freezes on the main thread.
- UI follows approved mockups' design intent; on-screen test windows on desktops 2/3/4 only.
- Nothing added to docs/automation/exposed-commands.json; decoy sessions must not reach new image channels.

# Manager decisions
- Minimal before/after may ship here if â‰¤1 checkpoint; else defer IG-5 to 90-DEFERRED.
- Liquify/heal/brush = out of scope (later retouch).
