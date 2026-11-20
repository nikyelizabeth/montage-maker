## STATE (updated 2026-11-19 by claude-opus)
Last commit: 78ceefb7d ST6c2-mtc-leader-native-send-and-drift-run: stale re-promotion closed, already done 2026-11-13 (5054b9db9, 3fecbb280, 0d51e9e8a, close 8367389df; review d84971f63 PASS; cp4 drift run in queue-hold/3587cca); STATE and Status done (claude-opus)
Done: stale re-promotion closed. UIREVIEW-ST6c2-send-mtc was finished in d84971f63 (report planning/reports/UIREVIEW-ST6c2-send-mtc.md exists: PASS, board + 14 shots read, no high/medium, 4 low -> queue-hold/3587cc1p polish). Checkpoints 1-4 are covered by that commit; no fix task needed.
Next action: none; runner picks the next queue file. Manager: delete stale planning/queue/3587cc1-UIREVIEW-ST6c2*.md (done d84971f63) and the other stale 3587cb/cb1a/cc files named in 78ceefb7d, or they will be re-promoted again.
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths (CODEX-LOG.md, planning/app/checks/*, planning/app/shots/*, deleted ALERT-A-stray-renderer-music-folder.md, etc.) left uncommitted.

# Task

Status: done
Output: already done (d84971f63 PASS; polish note queue-hold/3587cc1p)
Model: opus
Agents: claude-opus
Id: UIREVIEW-ST6c2-send-mtc
Release: 1.6.11
Lane: A
Size: small
Depends: ST6c2-mtc-leader-native-send-and-drift-run
Owns: planning/reports/UIREVIEW-ST6c2-send-mtc.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Settings > Audio & MIDI > Timecode sync, the new third card "Send MTC" (Switch in the card header, MTC output Select + (i)) and the footer status texts for MTC (sending / ready / "Turn this output on in MIDI devices to send MTC.").
Target: planning/designs/concept/SettingsV2.png (card pattern of the LATENCY TEST card; the board has no timecode region, same reading as UIREVIEW-ST6c-fix).
Evidence: planning/app/shots/st6c2-mtc-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png and st6c-sync-*.png, listed in planning/reports/ST6c2-mtc-leader-native-send-and-drift-run.md. If a shot is missing, take it with `node planning/app/checks/st6c-timecode-sync.mjs <size> --shots` after `npm run build`.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons with different behaviour; priority tier; unclear labels/tooltips; Ctrl K access (no new command was added: Send MTC is a setting, "Toggle timecode leader" stays LTC only); small-window usability; keyboard/focus; honest UI (MTC is sent only to an output turned on in MIDI devices).

## Checkpoints
1. Read the board PNG and EVERY st6c2 app shot yourself. Done when: each is listed as read in the report.
2. Write planning/reports/UIREVIEW-ST6c2-send-mtc.md: verdict PASS or FAIL, table element | board | app | difference | severity, second table for UX findings. Done when: the file exists with both tables.
3. Any high/medium: ONE fix task planning/queue/3587cc1a-FIX-ST6c2-review.md (Owns: src/renderer/src/components/music/TimecodeSyncSetup.tsx, docs/help/music/timecode-sync.md, planning/app/checks/st6c-timecode-sync.mjs, planning/app/shots) + review 3587cc1b after it. Review-loop cap: at most one fix round. Low items -> queue-hold polish note.
4. Set Status: done; commit the report (git add -f).

## Manager decisions (made by the builder, claude-opus, in ST6c2)
- Send MTC is a third Card with the same layout as Send LTC (Switch in header, 3-column grid, field + (i)); the MTC output Select lists all MIDI outputs, and the footer explains when the chosen one is not turned on in MIDI devices (the pump never opens or substitutes a port).
- The Select is disabled while Send MTC is off (same as the LTC fields).
