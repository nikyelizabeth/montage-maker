## STATE (updated 2026-11-10 by claude-opus)
Last commit: 6b7004c5 1.6.9 FIX-UIREVIEW-music-video-device-disconnect-notice (this task's commit follows)
Done: 1, 2, 4 (verdict PASS, 0 high, 0 medium, 3 low; checkpoint 3 not needed)
Next action: none; manager writes SIGNOFF.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-UIREVIEW-music-video-device-disconnect-notice
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UIREVIEW-music-video-device-disconnect-notice
Owns: planning/reports/UIREVIEW-FIX-UIREVIEW-music-video-device-disconnect-notice.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, Scarlett drivers/firmware/settings

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review strictly and independently. Screen: Music Video studio, shared status strip notice "Audio: unavailable. <reason>" (`.status-strip .strip-audio`, data-testid=audio-status) while the audio device is disconnected, and the strip after replug.
Previous review: planning/reports/UIREVIEW-FIX-music-video-device-disconnect-notice.md (FAIL, evidence gaps). Fix report: planning/reports/FIX-UIREVIEW-music-video-device-disconnect-notice.md.
Evidence: planning/app/shots/combined-e2e-unplugged-{mirage,light,hc,studio,hardware,gray,pink}.png and combined-e2e-replugged-mirage.png. If a shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/combined-e2e-journey.mjs --real-device=Focusrite` (real device; UI evidence only, do not report step 11 timing from a non-QUIET run).

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): readable notice in every theme (all-themes gate, owner 2026-11-09 15:03), notice clears after replug, nothing covered/clipped, wording unchanged (`statusLabel(fromDeviceState(...))`).

## Checkpoints
1. Read EVERY shot listed above yourself (Read the images) and the previous review. Done when: each image is listed in the report.
2. Write planning/reports/UIREVIEW-FIX-UIREVIEW-music-video-device-disconnect-notice.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high/medium/low). Done when: the report exists with a verdict.
3. If any high or medium difference: write ONE fix task `planning/queue/3462ic11c-FIX-...md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent fix task, Depends: this Id) listing every difference with done-when (re-shoot + Read + compare), plus a new review `3462ic11d-UIREVIEW-...` after it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

# Manager decisions (made by claude-opus in FIX-UIREVIEW-music-video-device-disconnect-notice)
- Placement in the shared status strip with `--warn` + warning sign stays (not a `.music-status` bar). Colour difference vs the Music studio (`--muted`) is a low item for a later consistency pass.
- The "Recovered unsaved changes" bar is closed with "Keep changes" before the unplug shots (real-device mode only); it only hides the bar, the project is unchanged.
- Long-reason ellipsis at 1366x768 (old low row 8) is handled as described in the fix report; no fake device states are injected into the real-device run.
