## STATE (updated 2026-11-13 by claude-opus)
Last commit: (this commit) 1.6.11 FIX-MX2i monitoring panel review fixes
Done: 1, 2, 3, 4, 5, 6, 7, 8
Next action: none; leftovers held in planning/queue-hold/3586b4e1b-POLISH-MX2i-monitor-leftovers.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-MX2i-monitoring-panel-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-MX2i-monitoring-panel
Owns: src/renderer/src/components/music/MonitorPanel.tsx, src/renderer/src/store/musicMonitor.ts, src/renderer/src/styles.css (monitor rules only), docs/help/music/monitoring.md, planning/app/checks/mx2i-monitor-panel.mjs, src/renderer/src/components/music/Mixer.tsx (the Tools summary text line only), planning/reports/FIX-MX2i-monitoring-panel-review.md
Must-not-touch: src/main/, native/, src/shared/, any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the findings of planning/reports/UIREVIEW-MX2i-monitoring-panel.md (verdict FAIL: 5 medium, 5 low) in the Music Studio mixer Tools > Monitoring panel. This is the single fix round allowed by the review-loop cap: anything left after it goes to queue-hold as polish, not another fix task.

## Platform fit
Reuses: shared Switch/Slider/Select/SegmentedControl/Button/Checkbox, existing disclosure pattern (details/summary as used by mixer-tools) and tokens. Registers: nothing new (the 4 Ctrl K commands already exist). Specialised: none. New shared pattern: no.

## Checkpoints
1. Tools title (finding 1): Mixer.tsx:850 summary names everything inside, e.g. "Tools: recorder, monitoring, metronome, tuner" (keep it short; Controller mapping may stay unnamed). Done when: the shot shows the new title, and `npm run ui:inventory` + the studioNav/inventory tests still pass.
2. Silent cue (finding 2): when the selected cue has no output, show one short muted status line in the cue box ("Not sent anywhere: choose an output") and/or dim the rest of the cue controls. Done when: the check sets cue 2 (left at No output) and the shot shows the line.
3. No inputs (finding 3): when the recorder has 0 inputs, show one muted line where the send rows would be ("Add record inputs to send them to this cue"). Done when: it is visible in a shot of a fresh project.
4. Talk safety (finding 4): release a momentary talkback on button blur and on window `blur`/`visibilitychange` while it is on; disabled Talk gets title "Choose a talkback mic first". Done when: a small renderer-level check (or a unit test of a pure helper, if cheap) shows that blur releases, and the check prints talkbackOn false after a simulated keydown + blur with a mic selected (use the stub/no-service path if no device is present; report honestly if it cannot be exercised).
5. Tooltips (finding 5): short `title` on Mono check, Mute speakers, Mute on feedback, Latch, Alt/Main, Main trim, and a clearer Pre ("Send before the input's fader: the cue level does not follow the mix"); optional "?" button linking to help monitoring.md. No new paragraphs in the panel. Done when: the check reads the titles from the DOM and prints them.
6. Layout (findings 6-9): visible small box headings Speakers / Cue mix / Talkback in the same style as other mixer section labels; one label style inside the cue box; the Talkback box collapsible (closed by default) or otherwise make Speakers + Cue fit in the dock at 1366x768 without hiding any control. Done when: the 1366x768 shot shows the headings, and Talkback is reachable in one click.
7. Evidence (finding 10): extend planning/app/checks/mx2i-monitor-panel.mjs to shoot Talkback open, send rows (if inputs can be added in the fresh profile; else state why), the "No output" cue, all 7 themes at 1366x768, plus mirage at 1440x900 and 150%. Read the shots AND planning/designs/concept/MixerV2.png, and write the element | board | app | fixed/MISSING table in the report.
8. Update docs/help/music/monitoring.md for the changed labels/hints and refresh its screenshot (`npm run help:shot -- <shot> docs/help/music/images/monitoring-panel.png`).

Tests: `npm run typecheck`; the test files touching the changed code (monitor*, commands, studioNav, shortcut snapshot if the Tools label is in a fixture); CSS changed -> full `npm test` before the last commit (manager rule 2026-11-10 00:50); `npm run build` before the check.

## Manager decisions (from the review)
- Keep the panel in the Tools disclosure (no new navigation surface); only make it discoverable through the title.
- Hearing limiter on, mute on feedback on: keep these defaults.
- Owns includes the one Mixer.tsx summary line because finding 1 lives there (reviewer decision; safest minimal edit).
- No further UIREVIEW/fix round after this (review-loop cap); leftovers go to queue-hold as polish.

Commit rule: one commit per completed checkpoint group, subject ending "(Claude)"; report at planning/reports/FIX-MX2i-monitoring-panel-review.md (git add -f).
Output: see CODEX-LOG line for FIX-MX2i-monitoring-panel-review (single commit).
