## STATE (updated 2026-11-10 by claude-opus)
Last commit: 457b545f (this task's commit follows: harness shots + report)
Done: 1, 2, 3
Next action: none; review 3462ic11b queued
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see `git log --grep FIX-UIREVIEW-music-video-device-disconnect-notice`
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-music-video-device-disconnect-notice
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-FIX-music-video-device-disconnect-notice
Owns: the Music Video (combined) studio component(s) in src/renderer/src (find with Grep for the combined studio root), src/shared/music/engineStatus.ts (read/reuse only unless a small shared helper is needed), test/ (one small test), docs/help (the Music Video audio/device help section), planning/reports, planning/app/checks/combined-e2e-journey.mjs
Must-not-touch: native/, src/main/audio* (device/engine logic), Scarlett drivers/firmware/settings, stable data, any qa:ui baseline not deliberately changed by this task, planning/reports/fidelity/SIGNOFF.md

# Goal
Close the medium differences from planning/reports/UIREVIEW-FIX-music-video-device-disconnect-notice.md (verdict FAIL, evidence gaps only). The Music Video studio's status strip notice ("âš  Audio: unavailable. <reason>", `.status-strip .strip-audio`) is accepted in Mirage, Light and HC. What is missing is proof for the other themes and for clearing after reconnect.

# Differences to close
1. (medium, row 6) No shots in Studio, Hardware, Gray and Pink. All-themes gate (owner 2026-11-09 15:03).
2. (medium, row 5) No after-replug screenshot showing the strip without the notice. Today only the harness JSON shows it (`afterState.status: null`).
3. (low, row 7, optional) The "Recovered unsaved changes" popover covers the project title in every unplug shot. Dismiss it in the harness before the shots if that is cheap and does not change steps 10/11.
4. (low, row 8, optional) Strip with a long reason at 1366x768 (ellipsis, one line). Only if cheap, for example a unit test or a CSS check. Do not inject fake device states into the real-device run.

# Checkpoints
1. Harness: in planning/app/checks/combined-e2e-journey.mjs step 10 (real-device mode), during the unplug, also shoot `combined-e2e-unplugged-{studio,hardware,gray,pink}.png` in the same way as the existing mirage/light/hc shots, then restore Mirage. After replug and `state: open`, shoot `combined-e2e-replugged-mirage.png`. Done when: the real-device run (`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/combined-e2e-journey.mjs --real-device=Focusrite`) passes all checks (63/63 or more) and the run without a device still passes 58/58.
2. Read every new image. For each theme, write in the report whether the notice is readable on the strip background (contrast by eye plus the `--warn` value of that skin). If one is not readable (most likely Pink), fix it with an existing token in styles.css for that skin only, re-shoot and Read again. Run the full `npm test` before the last commit if CSS changed (rule 2026-11-10 00:50). Done when: all 7 theme shots plus the replugged shot are Read and listed in a table in the report (theme | readable | notes).
3. Report planning/reports/FIX-UIREVIEW-music-video-device-disconnect-notice.md, STATE, log line, commit (`git add -f` for the new shots and the report). Done when: the commit exists and Status is done.

A new review `3462ic11b-UIREVIEW-FIX-UIREVIEW-music-video-device-disconnect-notice.md` (Opus, planning/templates/UIREVIEW-TEMPLATE.md) follows this task. The builder of this task queues it.

# Manager decisions (made by claude-opus in UIREVIEW-FIX-music-video-device-disconnect-notice)
- Placement in the shared status strip with `--warn` + âš  is accepted. Do not move it into a `.music-status` bar (that would shift the layout). The colour difference from the Music studio (`--muted` there) is a low item for a later consistency pass, not this task.
- The wording stays `statusLabel(fromDeviceState(...))`, unchanged.
- Shots of the real-device run are timing-contaminated unless taken in QUIET mode. These are UI evidence only, so do not report step 11 numbers from them.

# Commit rule
One commit per completed checkpoint group, subject `1.6.9 FIX-UIREVIEW-music-video-device-disconnect-notice: ... (<agent>)`, STATE updated before each commit.
