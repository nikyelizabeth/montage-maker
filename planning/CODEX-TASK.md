# Task

Status: done
Id: LP-graphics
Release: 1.8.6
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: LP-contract
Owns: src/shared/live/ graphics templates (new pure); src/main/ live graphics apply hooks if needed; src/renderer/src/components/live/ graphics panel only; test/live-graphics*.test.ts; docs/MAP.md if regenerated; planning/reports/LP-graphics.md
Must-not-touch: captions/switch/soundboard/guests/replay UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; OBS/libobs
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-graphics*.test.ts; fixtures: lower-third/timer/ticker templates, brand-kit reuse, undo, protected refuse
Patent: none

# Goal
Ship **live graphics panel** (LV-9): lower thirds, names, scoreboards, timers, ticker, optional â€œnow playingâ€ from Music Studio when musicStudio on; templates from effects library + brand kit; operator panel. Fold P-graphics. Reuse TextSpec â€” never a second text engine.

# Acceptance
- Templates previewable/undoable; protected brand assets stay sealed.
- Behind `liveStudio`; no GPL fonts without DEPENDENCIES; nothing in exposed-commands.json.

# Done when
Targeted tests + typecheck green.

# Checkpoints
1. Audit LP-contract + TextSpec/brand kit. Done when patch plan written.
2. Implement panel + templates. Done when fixtures pass.
3. Typecheck + tests; commit.

# Manager rules (1.8.6 Live Studio pro)
- Additive only; no purchases; PREP version next after 1.8.5 (ask manager if unclear).

# Manager decisions
- Fold draft P-graphics; colour-parity stays deferred.
