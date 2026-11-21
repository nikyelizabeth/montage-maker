## STATE (updated 2026-11-21T23:00:00Z by claude)
Last commit: 375b5557d UIREVIEW-LIVE-templates: FAIL 1 medium (help paragraph); reserve FIX Ids (cursor)
Done: UIREVIEW-LIVE-templates (FAIL: 0 high, 1 medium — always-visible templates help paragraph; FIX Ids 1200b23a/1200b23b reserved for manager)
Next action: stop — task complete; manager places FIX if desired
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: UIREVIEW-LIVE-templates
Release: 1.7.0
Lane: A
Model: opus
Size: medium
Overlap-ok: yes
Depends: LIVE-templates
Owns: planning/reports/UIREVIEW-LIVE-templates.md; follow-up FIX task file only if high/medium findings (manager places)
Must-not-touch: product code unless filing a FIX task; stable checkout/data; runner/release scripts; queues (except naming FIX Id in report)
Tests: none (read-only review); Read board/app PNGs per UIREVIEW-TEMPLATE
Patent: none
Common: planning/templates/UIREVIEW-TEMPLATE.md

# Goal
Independent UI review of Live scene-template picker/apply/edit flows against brand kit intent and ux-guidelines: five templates discoverable, apply is undoable, missing-asset states honest, themes readable.

# Acceptance
- Difference table + verdict PASS only with 0 critical/high; medium â†’ one FIX + re-review Ids.
- Reviewer Reads real harness shots from LIVE-templates.
- Confirm apply never looks destructive without undo; no third-party brand names.

# Manager decisions (2026-11-21 20:05 UTC)
- Agents must NEVER create planning/OWNER-PRESENT or planning/QUIET. Real-device steps only if planning/OWNER-PRESENT already exists and is dated today; otherwise null-device path only and report real-device evidence as not done.
- Never change hardware/driver settings, gain, INST, Focusrite Control. Test windows on desktops 2/3/4; never close the owner's apps.
- No network sending, no RTMP/RTMPS, no OBS/libobs, no kernel driver, no AWS/hosting, no purchases, no GPL/AGPL (LGPL only dynamically linked). Browser sources load only URLs the user explicitly adds (no default remote URLs). Local AI models: no download or network call without explicit user opt-in.
- Capture/Live: explicit user start, always-visible indicator + one-click Stop; dark behind dev flag; nothing added to docs/automation/exposed-commands.json.
- No install/uninstall of any Montage Maker installer (installer HOLD).


## Runner automatic check FAILED (2026-11-21T14:31:12)
After commit(s) 041e367..0fd8598: typecheck exit 1, lint:boundaries exit 0. Log: planning/logs/autocheck-B-20261121-143111.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Moved from lane B (2026-11-21T14:31:18)
Reason: no lane B agent available until Sat 14:58. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

