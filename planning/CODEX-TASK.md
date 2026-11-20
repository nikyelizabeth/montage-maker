## STATE (updated 2026-11-19 by claude-opus)
Last commit: 3530a8abc UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui: stale re-promotion closed, already done (32ee25ef4; fix 432c32167; re-review 41ce6d84a PASS); STATE and Status done (claude-opus)
Done: stale re-promotion closed. UIREVIEW-ST6c-fix was finished in 41ce6d84a (report planning/reports/UIREVIEW-ST6c-fix.md: PASS, 0 high/0 medium/5 low; both previous medium rows resolved; Follow=Off empty cell accepted; low items + help step-4 "tick" -> "turn on" in planning/queue-hold/3587cb1c-POLISH-ST6c-timecode-sync.md, which exists). Checkpoints 1-5 are covered by that commit.
Next action: none; runner picks the next queue file. Manager: delete stale planning/queue/3587cb1b-UIREVIEW-ST6c-fix.md (done 41ce6d84a) and the other stale 3587cb/cb1a/cc/cc1 files listed in 3530a8abc, or they will be re-promoted again.
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths (CODEX-LOG.md, planning/app/checks/*, planning/app/shots/*, deleted ALERT-A-stray-renderer-music-folder.md, etc.) left uncommitted.

# Task

Status: done
Output: already done (41ce6d84a PASS; polish note queue-hold/3587cb1c)
Model: opus
Agents: claude-opus
Id: UIREVIEW-ST6c-fix
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-ST6c-review
Owns: planning/reports/UIREVIEW-ST6c-fix.md, planning/reports/fidelity (review images only), planning/queue-hold (one polish note file only)
Must-not-touch: src/, native/, test/, scripts/, docs/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Settings > Audio & MIDI > Timecode sync after the fix round FIX-ST6c-review.
Target: planning/designs/concept/SettingsV2.png (latency-test card pattern: bordered card, eyebrow title, action on the right).
Evidence (Read them yourself): planning/app/shots/st6c-sync-<theme>-1366x768.png and -1440x900.png (7 themes: mirage studio hardware light gray pink hc), st6c-sync-locked-mirage-1366x768.png, st6c-sync-follow-off-mirage-*.png, st6c-sync-follow-mtc-mirage-*.png, st6c-sync-focus-mirage-*.png, st6c-sync-focus-hc-*.png. Builder report: planning/reports/FIX-ST6c-review.md. Previous review: planning/reports/UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/st6c-timecode-sync.mjs [1440x900 --shots]` (after `npm run build`).

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): second table for duplicate controls, look-alike buttons, priority tier, unclear labels/icons/tooltips, Ctrl K access, next step obvious, clutter, 1366x768 usability, keyboard/focus, all themes readable, reader vs leader understandable.

## Checkpoints
1. Read SettingsV2.png and EVERY shot above yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row; help text behind (i); tokens/typography; all themes).
2. Write planning/reports/UIREVIEW-ST6c-fix.md: verdict PASS or FAIL, table element | board | app | difference | severity, MISSING items with reasons, the usability table. Confirm both previous medium rows (grouping; ragged grid / detached (i)) are resolved or not.
3. Review-loop cap (manager 2026-11-10 04:20): this is the ONE review after the ONE fix round. Do NOT queue another fix task. Any remaining differences go into ONE note file planning/queue-hold/3587cb1c-POLISH-ST6c-timecode-sync.md (visual polish v5), with the board region to match for each.
4. Items for the review to verify or carry into the polish note:
   - docs/help/music/timecode-sync.md step 4 says "tick **Send LTC (leader)**"; the control is now a switch in the "Send LTC" card header. The fix task could not edit help text (its Owns allowed help images only). Carry into the polish note as a one-word help fix ("turn on") unless it is already fixed.
   - The "Follow = Off" state keeps Frame rate + Start offset (they also drive the leader) and leaves one empty grid cell: judge whether that is acceptable.
5. Commit the report (git add -f), subject ends with your agent name. Set Status: done. The manager writes the SIGNOFF line.

## Manager decisions (from FIX-ST6c-review, builder)
- Send LTC uses the shared Switch (hidden label "Send LTC (leader)", same testId sync-leader-on) in the card header: it fits with no new control and matches the board's on/off switches. Allowed by the parent task's manager decision.
- Status is a shared Badge chip (dot via currentColor, tone: idle neutral, locking accent, locked ok, freewheel warn) followed by plain-text details; it lives in a footer row with Test loopback on the right.
- Follow grid: 3 equal columns + a 1.25fr last column so "Jump (music and video)" fits beside its (i) at 1366x768. Send LTC grid: 3 equal columns.
- "Clock-source selection" is renamed for display only in AudioDeviceSetup ("Audio clock source (word clock)"); src/shared/audioDevices.ts was Must-not-touch.
