## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) UIREVIEW-DAW-D16b-fix
Done: 1, 2, 3
Next action: none; fix task planning/queue/3452b1c-FIX-UX-DAW-D16b-review2.md runs next.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty planning/* files from other sessions left uncommitted)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-D16b-fix
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UX-DAW-D16b-review
Owns: planning/reports/UIREVIEW-DAW-D16b-fix.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this fix; review it strictly and independently. Screen: Music Studio piano roll â€º More, Freeze track / Bounce to audio / Mode list / real-time Recording status + Cancel, and the Ctrl K entries for them.
No mockup board exists for these controls: judge against planning/reports/UIREVIEW-DAW-D16b.md (the findings V1-V8, U1-U5 that FIX-UX-DAW-D16b-review claims fixed), docs/spec/ux-guidelines.md, the surrounding More section and the owner rules in planning/CURRENT-RULES.md (help text out of the way, one command = one registry implementation, priority tiers, tokens).
Evidence: planning/reports/FIX-UX-DAW-D16b-review.md and its shots (planning/app/shots/rt-bounce-*.png: idle + recording in mirage/light/hc at 1366x768, recording/done at 1280x800, recording at 125 %, Ctrl K cancel), docs/help/music/images/instrument-bounce-realtime.png. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/rt-bounce.mjs` (npm run build first).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons with different behaviour; wrong priority tier; unclear labels/tooltips; actions missing from the registry / Ctrl K; next step not obvious; clutter; 1366x768 usability; keyboard/focus (focus to Cancel on start, back to the starting button on end, Esc cancels).

## Checkpoints
1. Read EVERY listed app shot yourself and the help image; also read src/renderer/src/components/music/InstrumentFreeze.tsx (read only) for focus order and component use.
2. Write planning/reports/UIREVIEW-DAW-D16b-fix.md: verdict PASS or FAIL, a visual/consistency table (element | expected | app | difference | severity) and a usability table, one row per original finding (V1-V8, U1-U5) saying fixed / not fixed, plus anything new.
3. If any high or medium difference: write ONE fix task `planning/queue/3452b1c-FIX-UX-DAW-D16b-review2.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from FIX-UX-DAW-D16b-review, Depends: UIREVIEW-DAW-D16b-fix) listing every difference with the done-when (re-shoot + Read the images), and a line that a new review `3452b1d-UIREVIEW-...` must follow it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made)
- Offline stays the default; Real-time is forced (list disabled, short hint "Real-time required by <processor>") only for real-time-only or hardware inserts (DAW-D16b).
- Progress stays in Jobs; the pane shows status (with elapsed time) + Cancel only (DAW-D16b).
- Real-time mode stays visible, only compact/lower tier; never hidden or removed for looks.
- Builder (FIX-UX-DAW-D16b-review): command ids are `music.freezeTrack`, `music.bounceTrack`, `music.cancelBounce` (the registry requires two-part `area.verb` ids, so the task's `music.track.*` names could not be used); Cancel real-time bounce is always listed in Ctrl K but disabled unless a real-time bounce runs (the reachability test requires every command to be findable); Freeze/Bounce are disabled until an unfrozen instrument track is open in the piano roll.
- Builder: the stray temp path in the old shots was the app's own "Saved <path>" toast from the harness's Ctrl+S, drawn under the More popover and the mixer; the toast now has z-index 40 (above panels/popovers, below dialogs) and the harness dismisses it before every shot. Showing the user's own save path in that toast is product behaviour and was kept.
- Builder: the More popover's first row is clipped at the top of the lower panel at 1366x768 / 125 % when the harness scrolls the controls into view; this is pre-existing popover placement, not part of the bounce controls (judge whether it warrants its own task).
