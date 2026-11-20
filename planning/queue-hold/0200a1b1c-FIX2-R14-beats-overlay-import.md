# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX2-R14-beats-overlay-import
Release: 1.6.16
Lane: A
Size: small
Depends: UIREVIEW-FIX-R14-beats-overlay-import
Owns: src/renderer/src/components/music/SamplerEditor.tsx, src/renderer/src/components/music/pianoRoll.css, src/renderer/src/styles.css (sampler-zones and beat-* rules only), planning/app/checks/claude-music-analysis-panel.mjs, test/musicAnalysisPanel.test.tsx, docs/help/music/detect-tempo-key-chords.md, docs/help/music/images/detect-tempo-key-chords-beats.png, planning/reports/FIX2-R14-beats-overlay-import.md
Must-not-touch: native/, src/main/, src/shared/music/ (analysis + beat edit logic), usePopoverPlace.ts, any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Visual polish left after the second review of the Music Studio piano roll More > Sampler popover (planning/reports/UIREVIEW-FIX-R14-beats-overlay-import.md). Held by the review-loop cap (one UIREVIEW + one fix round per screen); the manager re-queues it with the next visual-polish batch.

## Platform fit
- Reuses: shared Button / Select / Field components, design tokens; no new controls.
- Registers: nothing new.
- Specialised: Sampler zones table layout inside the narrow More popover.
- Tests: musicAnalysisPanel.test.tsx + harness check (all 7 themes + 150 %).
- New shared pattern?: no.

## Checkpoints
1. MEDIUM — the Sampler zones table (`table.sampler-zones`, SamplerEditor.tsx:145, ~1180 px) no longer makes the More popover scroll sideways: the caption wraps, the zone row's fields (Low key / High key / Root key / Low velocity / ...) wrap or stack into the popover width, nothing is cut off ("Zones: each plays its sa…", "Low velocit…" are clipped today). Done when: harness reports popover body `scrollWidth <= clientWidth` and every zone field's rect is inside the body in Mirage at 100 % and 150 %; shots in all 7 themes read and listed.
2. LOW — selected beat vs bar start are told apart by more than hue: e.g. selected beat gets a filled 7 px top cap / tinted button background (token-based) in addition to the `--accent-2` line, so Mirage and Pink (where `--accent` and `--accent-2` are both pink-ish) are unambiguous; keyboard focus keeps its own outline. Done when: a harness shot with a selected beat next to a bar start in Mirage, Pink and HC is read and the difference is described in the report.
3. LOW — a small drag threshold (3 px) before a press on a beat counts as a move, so a mouse click with Snap Off never nudges the beat (today any 1 px jitter moves it and adds an undo step + "corrected"). Done when: unit test — pointerdown at x, pointermove at x+2, pointerup, click -> beats unchanged, beat selected; move at x+10 still moves.
4. Checks: typecheck, the test file, full npm test (CSS change), build; harness in all themes. Report + CODEX-LOG line; queue the UI review per CURRENT-RULES only if the manager lifts the review-loop cap.

## Manager decisions
- (reviewer) The beat strip itself passed the second review: mouse selection, stale selection, strip fully visible, zoom/min 10 px per beat, dotted onsets, labels all verified in code, tests and 8 shots.
- (reviewer) The More popover covering the top menu row while open is the popover placement's existing behaviour (fits the work area); not in scope here.
- (reviewer) BEATS_SHOWN = 400 (files over ~3.3 min at 120 bpm draw only the first 400 beats, with a "+N more beats not drawn" line) is pre-existing and out of scope; record it in the report's not-done list if still true.
