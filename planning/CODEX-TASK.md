## STATE (updated 2026-11-19 by claude-opus)
Last commit: 64b194bed UIREVIEW-DAW-E10-fix: stale re-promotion closed, already done 2026-11-12 (c17ecc4cd, FAIL last round; polish 35851c in queue-hold); STATE and Status done (claude-opus)
Done: stale re-promotion closed. UIREVIEW-MX2i-monitoring-panel was finished 2026-11-13 in 0d53648c5 (report planning/reports/UIREVIEW-MX2i-monitoring-panel.md: FAIL, 0 high/5 medium/5 low, all 7 themes readable; fix task 3586b4e1a). Fix round done in e8d47a22a (FIX-MX2i-monitoring-panel-review, all 10 findings fixed; leftovers in planning/queue-hold/3586b4e1b-POLISH-MX2i-monitor-leftovers.md, which exists). Checkpoints 1-3 below are covered by those commits.
Next action: none; runner picks the next queue file. Manager: delete planning/queue/3586b4e1a-FIX-MX2i-monitoring-panel-review.md (already done e8d47a22a; it will otherwise be re-promoted stale).
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths (CODEX-LOG.md, planning/app/checks/*, planning/app/shots/*, deleted ALERT-A-stray-renderer-music-folder.md, etc.) left uncommitted.

# Task

Status: done
Output: already done 2026-11-13 (0d53648c5; fix e8d47a22a)
Model: opus
Agents: claude-opus
Id: UIREVIEW-MX2i-monitoring-panel
Release: 1.6.11
Lane: A
Size: small
Depends: MX2i-monitoring-solo-feedback-ui
Owns: planning/reports/UIREVIEW-MX2i-monitoring-panel.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music Studio mixer dock, "Tools: recorder, metronome, tuner" disclosure, new **Monitoring** panel (Speakers box, Cue mix box, Talkback box).
Targets: no board shows monitoring. Closest: planning/designs/concept/MixerV2.png and MainV3.png (docked mixer). Judge consistency with them (tokens, type, control styles) and usability; builder's placement decision is in planning/design/DESIGN-DECISIONS.md (2026-11-13 entry).
Evidence: planning/app/shots/mx2i-monitor-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png and the report planning/reports/MX2i-monitoring-solo-feedback-ui.md. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mx2i-monitor-panel.mjs` (after `npm run build`) if needed; add 1440x900 or 150% if you need them.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons with different behaviour; priority tier (is monitoring discoverable enough inside Tools?); unclear labels/tooltips (Dim, Mono check, Pre, Hearing limiter, Latch); Ctrl K access (Speakers dim on/off, Mono check on/off, Mute speakers on/off, Talkback on/off); next step obvious (a cue with "No output" is silent; sends appear only once the recorder has inputs); clutter vs wasted space at 1366x768 (panel is ~784 px tall in a 389 px dock and scrolls); keyboard/focus (Talk holds on Space/Enter); every theme readable (all-themes gate 2026-11-09).

## Checkpoints
1. Read every app shot and MixerV2.png yourself. Check standing owner rules in planning/CURRENT-RULES.md (menu row, tokens/typography, honest UI: no control that does nothing, help text out of the way).
2. Write planning/reports/UIREVIEW-MX2i-monitoring-panel.md: verdict PASS or FAIL, a difference/usability table: element | reference | app | difference | severity.
3. If any high or medium finding: write ONE fix task `planning/queue/3586b4e1a-FIX-MX2i-monitoring-panel-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/MonitorPanel.tsx, src/renderer/src/store/musicMonitor.ts, src/renderer/src/styles.css (monitor rules only), docs/help/music/monitoring.md, planning/app/checks/mx2i-monitor-panel.mjs; Depends: UIREVIEW-MX2i-monitoring-panel) listing every finding with done-when (re-shoot + Read both images + compare). Review-loop cap (manager 2026-11-10): at most one fix round; further polish goes to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Closure note (claude-opus, 2026-11-19)
Stale re-promotion of an already finished task (same pattern as UIREVIEW-DAW-E10 88395ba4b, UIREVIEW-DAW-E10-fix 64b194bed). Report planning/reports/UIREVIEW-MX2i-monitoring-panel.md committed in 0d53648c5 (FAIL; fix 3586b4e1a done in e8d47a22a; leftovers in queue-hold/3586b4e1b). Not re-reviewed (review-loop cap: one review + one fix round already used). No code changed, no new queue file. Manager: delete planning/queue/3586b4e1a-FIX-MX2i-monitoring-panel-review.md (stale, already done). CODEX-LOG.md is dirty from before this session, so the log line is not committed here: `2026-11-19 | UIREVIEW-MX2i-monitoring-panel | Agent: claude-opus | (this commit) | done | stale re-promotion closed; already done 2026-11-13 (0d53648c5; fix e8d47a22a; leftovers queue-hold/3586b4e1b)`.
