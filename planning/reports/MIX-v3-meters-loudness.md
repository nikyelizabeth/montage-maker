# MIX-v3-meters-loudness — report

Agent: claude-opus
Result: done
Journey status: Music mix journey unchanged and still passing (meters/loudness are display only; no project, undo or sound change).

## What / why
Mixer V3.2 Phase 1, Top-30 items 13 (Peak/RMS/clip + hold) and 14 (master LUFS/TP + loudness history). Boards: MixerV3.png, MixerV3-mastering.png.

Already on develop before this task (kept unchanged): strip peak L/R bars with shared peak hold, RMS bar, clip latch (click resets clip, count, max, hold), spoken peak/max readouts; master peak meter with hold; LUFS card beside Master (M/S/I/LRA/TP vs target, Measure).

Added:
1. **Pk / RMS row** under each wide strip's meters (`StripPkRms` in Mixer.tsx): Pk = post-fader peak hold, RMS = louder-channel RMS, from the same engine reports (`useStripLevel`). Master row (`MasterPkRms`): Pk = output peak hold, **RMS —** (engine reports no master RMS; never invented). Hidden on docked/narrow strips (CSS), aria-hidden (spoken readouts already exist).
2. **Loudness history** (`components/music/loudnessHistory.ts`, pure + small store): engine short-term LUFS, ≤1 point/s, last 120 points; analysis off / null short-term adds no point; a new measurement (integrated back to null) clears it. Memory only.
   - Compact sparkline in the LUFS card beside Master (`MixerLoudnessBlock`).
   - **Loudness history** card in the Mastering console panel (`LoudnessHistoryCard`, mixerConsole.tsx): sparkline + Integrated / Short / TP fields (TP red over the target ceiling), Measure (existing `music.masteringScopes`), Clear history.
3. Held command `music.loudnessHistoryClear` ("Clear loudness history", Tools, no shortcut, not exposed to automation), registered with the LUFS card (Ctrl K).
4. Help: docs/help/music/mixer-views.md (Loudness history; Pk and RMS sections; Mastering row); offline help regenerated; command map doc; ui inventory + shortcut snapshot fixtures; MAP regenerated.

Touched modules: ui (src/renderer/src/components/music: Mixer.tsx, mixerViews.tsx, mixerConsole.tsx, mixer.css, new loudnessHistory.ts), core (src/shared/commands.ts, generated offline help), tests, docs. No engine/native/protocol change.

## Commits
See git log: `MIX-v3-meters-loudness: ... (Claude)`.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/mixerV3MetersLoudness.test.tsx`: 4/4 pass (pushLoudness sampling/cap/reset, sparkPoints, store + card render with Integrated -14.6 / Short -13.9 / TP -1.2 and Clear, Pk/RMS text + held command).
- AGENT-PROMPT UI gate set + studioNav + mixerV3Workspaces + mixerV3Clipboard: 140 pass, 0 fail.
- Full suite (first run): 2 failures, fixed — `commands.test.ts` "the command map document lists every command id" (music.loudnessHistoryClear missing → added to docs/spec/2026-11-03-ui-command-map.md); `uxLabelsShortlabel.test.ts` "shortLabel only when it differs from label" (removed redundant shortLabel).
- Full suite rerun (`node --test --test-reporter=dot` with the npm test globs): exit 0, no failures.
- `npm run build`: ok.

## In-app checks
Harness paused (planning/NO-APP-HARNESS): no app screenshots. Judged from code, tests and boards.

## Fidelity vs boards
| Element | Board | App | Status |
| --- | --- | --- | --- |
| Strip peak L/R bars + hold tick | MixerV3.png | existing LevelMeter peak bars with hold | match (existing) |
| Strip RMS | "RMS -12.1" text | RMS bar (existing) + new "RMS -12.1" text | fixed |
| Strip Pk | "Pk" label at left | "Pk <hold>" text | fixed (board shows label only; app also shows value) |
| Clip LED | red top of meter | existing red clip bar above readouts, click resets | match (existing) |
| Master Pk/RMS | "Pk  RMS -8.1" | "Pk <hold>  RMS —" | MISSING value: engine reports no master RMS (never invented) |
| Master LUFS/TP | mon-bar + VCA row "Mix loudness -14.6 LUFS · TP -1.2" | LUFS card beside Master (M/S/I/LRA/TP) | existing; mon-bar/VCA-row duplicates out of scope (monitor-bar tasks) |
| Loudness history sparkline (master) | Master strip | compact line in LUFS card beside Master | fixed |
| Mastering: LOUDNESS HISTORY card | sparkline + Integrated -14.6 / Short -13.9 / TP -1.2 | same fields + Measure + Clear history | fixed |
| Mastering layout | 3 columns (Master chain / Loudness history / Reference comparison) in dock | stacked in the Mastering console panel | deviation (Flexible; DESIGN-DECISIONS) |
| Reference comparison (Ref A / Match LUFS / Width / Tone) | board | not built (existing Mix / Reference button only) | MISSING: Phase 2 / MIX-v3.1-master-loud, out of scope |

## Deviations / decisions
Recorded in planning/design/DESIGN-DECISIONS.md (2026-11-23 MIX-v3-meters-loudness).

## Follow-ups
- UIREVIEW 2160a09a-UIREVIEW-MIX-v3-meters-loudness (already in hold per Manager decisions).
- Harness shots (Mixing + Mastering, all themes) when the harness is un-paused.
- No new queue file written (scope done).
