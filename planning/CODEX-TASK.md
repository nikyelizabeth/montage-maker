## STATE (updated 2026-11-08T23:30Z by claude-opus)
Last commit: 9f24e9e0 chore(main): keep painting when the session is locked (test runs only) (review commit follows; sha in CODEX-LOG)
Done: 1, 2, 3 (verdict FAIL: 3 high, 6 medium; fix task 3451yg1a + re-review 3451yg1b queued)
Next action: none in this task; 3451yg1a fix, then 3451yg1b review
Failing: none (review only, no commands beyond git)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-music-docked-mixer-and-meter-strip
Release: 1.6.9
Lane: A
Size: small
Depends: UX-music-docked-mixer-and-meter-strip
Owns: planning/reports/UIREVIEW-UX-music-docked-mixer-and-meter-strip.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music Arrange view (docked mixer) and Mix view, meter strip under the transport.
Targets: planning/designs/concept/MainV3.png (Arrange, docked mixer, meter strip) and MixerV2.png (Mix view).
Evidence: planning/reports/fidelity/music-arrange.png, music-mix.png and the shots listed in planning/reports/UX-music-docked-mixer-and-meter-strip.md. If a needed shot is missing, take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (mirage/light/hc; 1440x900 and 1366x768).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls on the same screen; look-alike buttons with different behaviour; control in the wrong priority tier (primary action buried, rare action prominent); unclear labels/icons/tooltips; actions not in the command registry or missing shortcut/menu/Ctrl K access; next step not obvious; clutter vs wasted space; small-window (1366x768) usability; keyboard/focus. Builder deviations from the board are OK only if Flexible-tier and recorded with a reason; a deviation touching the Protected tier is high severity. High/medium usability findings go in the fix task like visual ones.
## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images; do not rely on the builder's report). Also check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row File Edit View Media AI Tools Window Help; "Music Video" naming; AI button + estimate chip; honest UI: no control that does nothing; tokens/typography).
2. Write planning/reports/UIREVIEW-UX-music-docked-mixer-and-meter-strip.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling; low = pixel-level). List MISSING items with their stated reason separately (they are not failures if the builder's reason is a real missing backing feature).
3. If any high or medium difference: write ONE fix task `planning/queue/3451yg1a-FIX-UX-music-docked-mixer-and-meter-strip-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task, Depends: UIREVIEW-UX-music-docked-mixer-and-meter-strip) listing every difference with the board region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `3451yg1b-UIREVIEW-...` must follow it (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager notes (18:52, from planning/reports/fidelity/music-arrange.png vs board)
- Improved: docked strips now coloured cards (top bar, knob colour, inserts) â€” closer to the board.
- Check (likely medium/high): the plain unstyled sentence "Saved insert effects are not supported by this version's playback and mix exportâ€¦" spans the whole width between the transport and the Tracks header. It must use the shared notice/banner component (icon, tone, dismiss, same tokens as other notices) or move into the mixer/insert area where it applies â€” never raw text in the layout.
- Check: the right-most strip is cut mid-strip at the dock edge ("I", "SE" truncated). Prefer whole strips + scroll, or narrow strips that fit; never a sliced strip.
- Check: the output meter in the bar shows an empty segmented strip with "-âˆž dB" overlapping the left edge; compare with the board's colourful meter strip under the transport.
