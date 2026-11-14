# Task

Status: queued
Model: sonnet
Agents: claude
Id: POLISH-MX2i-monitor-leftovers
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-MX2i-monitoring-panel-review
Owns: src/renderer/src/components/music/MonitorPanel.tsx, src/renderer/src/styles.css (monitor rules only), docs/help/music/controllers.md, planning/app/checks/mx2i-monitor-panel.mjs, planning/reports/POLISH-MX2i-monitor-leftovers.md
Must-not-touch: src/main/, native/, src/shared/, any baseline

# Goal
Polish leftovers after the single FIX round of the MX2i Monitoring panel (review-loop cap: no new UIREVIEW). Held until the manager re-queues it.

## Checkpoints
1. controllers.md: replace "Tools: recorder, metronome, tuner" with "Tools: recorder, monitoring, metronome, tuner". Done when: Grep finds no old title in docs/help.
2. Evidence with real inputs: with recorder inputs present (stub device or attended run), shoot the send rows (Input N + Pre), the feedback alert and the latency readout; print the Pre tooltip from the DOM (title or data-tip). Done when: shots exist and the check prints the Pre tooltip.
3. Optional: Speakers switches in a 2-column grid so Speakers + the whole Cue box fit the 1366x768 dock. Done when: 1366x768 shot shows Limiter ceiling without scrolling, all 7 themes readable, full npm test green (CSS).

## Manager decisions
- Talkback collapsed by default, window blur releases momentary talkback (incl. Ctrl K momentary): keep.
- Tooltip wrappers must be real boxes (not display: contents) because the shared tooltip layer positions by the element rect.

Commit rule: one commit, subject ending "(Claude)"; report at planning/reports/POLISH-MX2i-monitor-leftovers.md (git add -f).
