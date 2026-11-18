## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) UIREVIEW-R14-beats-overlay-import: report FAIL + fix task
Done: cp1, cp2, cp3
Next action: none (task done; fix task 0200a1b1a queued)
Failing: none (harness 12/12)
Files in progress (uncommitted): none of mine (pre-existing dirty planning shots/queue paths left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R14-beats-overlay-import
Release: 1.6.16
Lane: A
Size: small
Depends: R14-beats-overlay-import
Owns: planning/reports/UIREVIEW-R14-beats-overlay-import.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music Studio > piano roll More > Sampler > Sample library > picked sample > "Detect tempo" panel with the new beat / bar / onset strip (src/renderer/src/components/music/BeatOverlay.tsx).
There is no mockup board for this panel: review against docs/spec/ux-guidelines.md, the shared component library and the philosophy addendum.
Evidence: planning/app/shots/music-beat-overlay-mirage.png, planning/reports/R14-beats-overlay-import.md. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-music-analysis-panel.mjs` (MM_CHECK_THEME=light, hc, gray, studio, hardware, pink as needed; all-themes gate applies). The strip's lower edge is cut by the popover in the Mirage shot: scroll the popover so the whole strip is visible in the shots.

UX check: duplicate controls; look-alike buttons; priority tier (Primary/Secondary/Advanced: beat editing is Advanced); unclear labels (Snap, Beats per bar, Set bar start here); registry access (library.beatsUndo in Ctrl K); next step obvious; clutter in a narrow popover; keyboard (Delete / Enter on a focused beat) and focus ring visibility on the 7 px beat buttons; every theme and 100/125/150/200% scale; line visibility of onsets vs beats vs bar starts.
## Checkpoints
1. Read the shots yourself (Read the images).
2. Write planning/reports/UIREVIEW-R14-beats-overlay-import.md: verdict PASS or FAIL, table element | expected | app | difference | severity, plus the usability table.
3. If any high or medium difference: write ONE fix task `planning/queue/0200a1b1a-FIX-R14-beats-overlay-import-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/BeatOverlay.tsx, src/renderer/src/styles.css (beat-* rules only), test/, Depends: UIREVIEW-R14-beats-overlay-import) with done-when (re-shoot, Read, compare), and note that a new review follows. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- The panel is not on the Music Video timeline; reviewing only the Sample library placement.
- Only Mirage was shot by the builder; the reviewer shoots the other themes.
