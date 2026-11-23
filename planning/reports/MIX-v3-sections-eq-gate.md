# MIX-v3-sections-eq-gate — report

Agent: claude-opus
Result: done
Journey status: Music Mix (creator mixes in the Mix page) — no regression; strip sections, mini EQ + BYP and GATE row added on the strip face. Harness paused (planning/NO-APP-HARNESS): no app screenshots; verified by unit + DOM tests, typecheck, full suite and build.

## What / why
Mixer V3 Phase 1 slice, Top-30 items 2, 3, 28 (boards MixerV3.png, MixerV3-inspector.png, MixerV3-compact.png).

1. **Section expand/collapse remembered** — Input / inserts, EQ and Sends each have a cap (shared `Button`, `aria-expanded`, ▸/▾). One state for the whole console (all strips + Master keep the same rows so faders line up), stored per profile in localStorage `mm.mixerStripSections` (same pattern as Mixer › Tools), never project data, never changes sound. Defaults: compact (narrow) = all closed (MixerV3-compact); standard = inserts + sends open, EQ closed. A closed cap shows a count of what it holds. A closed section paints nothing (NOTES perf rule).
2. **Mini EQ + BYP** — EQ cap row has BYP; open EQ shows the first EQ insert's curve (4-band EQ: engine shapes low shelf / 2 peaks / high shelf from Dsp.h; parametric: shared `peqResponseDb`). Clicking the curve opens that insert's editor (existing `openStripSlots`). BYP = one `setInserts` (one undo step), toggles every EQ insert of the strip; disabled with reason when no EQ or strip locked. Strip without EQ shows "No EQ".
3. **Gate meter + EQ band markers** — a coloured dot (track palette tokens) per active band on the mini curve (aria-label lists them). GATE row under GR reads the first gate insert's live per-insert gain reduction from engine meters (`useInsertGr`); "—" with no gate or no reading — nothing invented. Master GATE stays "—" (no master per-insert reading wired).
4. **Commands** (held from automation, no default keys, Ctrl K): `music.mixerExpandSections`, `music.mixerCollapseSections`, `music.mixerEqBypass` (selected strips, one undo step, locked skipped).
5. Docked mixer (MainV3) unchanged (its row-label column would misalign).

## Touched modules
- `src/renderer/src/components/music/`: new `stripSectionsModel.ts` (pure), new `stripSections.tsx` (store + caps + EQ section), `Mixer.tsx` (TrackStrip / MasterStrip wiring, command handlers), `mixerStripCommands.ts` (`eqBypassSelectedCommand`), `stripExtraMetersView.tsx` (GATE row), `mixer.css` (tokens only).
- `src/shared/commands.ts` (3 new ids), `src/shared/automation/commandMeta.ts` (held regex — required to keep the new ids out of automation; same edit pattern as MIX-v3-names-fader-trim; outside Owns, recorded as deviation).
- Tests: new `test/mixerStripSections.test.ts`, new `test/mixerV3Sections.test.tsx`; `test/studioNav.test.ts`, `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json` (regenerated) updated for the 3 ids.
- Docs: `docs/help/music/basics.md` (step 9 new), `docs/spec/2026-11-03-ui-command-map.md` (row), `docs/MAP.md` regenerated, `planning/design/DESIGN-DECISIONS.md` entry.

## Tests (real output)
- `npm run typecheck`: `tsc --noEmit` — no errors.
- `node --import ./test/ts-hooks.mjs --test test/mixerV3Sections.test.tsx test/mixerV3Strip.test.tsx test/mixerStripSections.test.ts`: tests 20, pass 20, fail 0.
- AGENT-PROMPT UI gate set + studioNav (`test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/studioNav.test.ts`): 126 pass, 0 fail (dot reporter). First run failed as expected on the allow-list and shortcut snapshot ("command id set changed" — the 3 new ids); fixed by holding them in commandMeta and adding them to the snapshot.
- `npm run ui:inventory`: commands 544, "inventory complete: no missing menu items or shortcuts".
- `npm run build`: ✓ built (main, preload, renderer).
- Full `npm test`: tests 7492, pass 7479, fail 1 — the one failure was `test/rtEngine.test.ts` "native real-time core: all headless tests pass" (multicore 64-track fixture timing, worst join up to 2379 us) while `npm run build` ran at the same time; native code is untouched by this task. Rerun alone: `node --import ./test/ts-hooks.mjs --test --test-timeout=300000 test/rtEngine.test.ts` → tests 1, pass 1, fail 0. Flaky-under-load candidate (load-contaminated run, not an engine result).

## Fidelity vs boards (judged from code + tests; harness paused)
| Element | Board | App | Status |
|---|---|---|---|
| INPUT / INSERTS cap ▸ | every strip, collapsed (compact + standard) | cap on every strip + Master; compact default collapsed; standard default open | fixed (compact); standard default open = Codex decision (do not hide working inserts from existing users) |
| EQ cap + BYP ▸ | every strip | cap + BYP on every strip + Master | fixed |
| SENDS cap ▸ | every strip | cap on every strip + Master | fixed |
| Mini EQ curve + coloured band dots | Master (expanded) | when EQ open: curve of first EQ insert + dot per active band; "No EQ" otherwise | fixed |
| Master sections open while strips closed (compact) | yes | one console-wide state | deviation (alignment), DESIGN-DECISIONS |
| GATE row under GR | every strip | every strip + Master; live per-insert reading or "—" | fixed (no fake values: board shows bars, app shows bars only with engine reading) |
| Two-line "INPUT / INSERTS" caption on 64 px strips | yes | label wraps (white-space normal) | fixed |
| Docked (MainV3) mixer | n/a | unchanged | n/a |
In-app screenshots: none (harness paused). UIREVIEW is queued in hold: 2160a02a-UIREVIEW-MIX-v3-sections-eq-gate.

## Deviations
- `src/shared/automation/commandMeta.ts` edited (outside Owns) to hold the new commands — needed for the "new commands stay held" rule; no exposure change.
- `planning/design/DESIGN-DECISIONS.md` committed whole: it also carried two uncommitted entries from other tasks (FIX-MX-effects-racks-review, UIREVIEW-NODE-comp-fix); a partial stage (`git apply --cached`) was refused in this session.
- Pre-existing dirty files (baselines, styles.css, nodeEdit.ts, many planning/reports) were not touched or committed.

## Follow-ups
- UIREVIEW 2160a02a (already in queue-hold) judges the strip face against the boards once allowed.
- Master GATE reading needs a master per-insert `gr` in the meters report (engine) — not in this slice.
