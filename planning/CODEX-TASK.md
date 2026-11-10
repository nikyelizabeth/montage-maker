## STATE (updated 2026-11-10 by claude-opus)
Last commit: (this commit) UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now report
Done: 1, 2, 3, 4 (FAIL: 2 medium, 4 low; fix tasks 3462h1c tokens + 3462h1c1 layout queued)
Next action: none — task done; runner promotes 3462h1c.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UIREVIEW-QA-all-themes-sweep-now
Owns: planning/reports/UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this change; review it strictly and independently. Change: theme/token fix for the Video media-tile badges on the picture scrim (index number, length, "shared" chip, hover buttons; preview panel numbers) and the Light idle meter segments (FIX-UIREVIEW-QA-all-themes-sweep-now, report planning/reports/FIX-UIREVIEW-QA-all-themes-sweep-now.md).
Targets: planning/designs/concept/MainV3.png (Video/Music studio boards) and the all-themes rule (CURRENT-RULES, owner 2026-11-09 15:03: every theme readable).
Evidence: `test/ui/baselines/video-<theme>-1366x768@100.png` and `music-<theme>-1366x768@100.png` for mirage, studio, hardware, light, gray, pink, hc, hc-light, plus the before/after table in the builder's report. If a needed shot is missing, take it with `npm run qa:ui -- --matrix=nightly --only=1366x768@100` (do not pass --update-baselines; shots land in planning/app/shots/qa-ui/).

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): also judge in a second table: badge legibility over light and dark pictures, overlap of tile badges (the builder deferred the "shared" chip / length badge overlap as layout work, see the report's "Not done"), idle vs lit meter segments distinguishable, focus/keyboard unaffected.

## Checkpoints
1. Read EVERY board PNG named above and EVERY app shot yourself (8 video + 8 music shots). Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, "Music Video" naming, AI button + estimate chip, tokens/typography, all themes).
2. Write planning/reports/UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md: verdict PASS or FAIL, then a table: element | board/rule | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling; low = pixel-level). List deferred items with their stated reason separately.
   Done when: the report exists with both tables and a verdict.
3. If any high or medium difference: write ONE fix task `planning/queue/3462h1c-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from FIX-UIREVIEW-QA-all-themes-sweep-now, Depends: UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now) listing every difference, the done-when (re-shoot + Read both images + compare), and a line that a new review `3462h1d-UIREVIEW-...` must follow it. The tile badge overlap (bottom-right "shared"/P-chips over the length badge) is layout work: if you rate it medium or higher, give it its own fix task with a layout Owns line.
   Done when: fix file exists (or verdict PASS). Then set Status: done.
4. Commit the report (git add -f), subject ends with `(claude-opus)`.
Never change product code in this task.

## Manager decisions
- Badges on picture scrims use a fixed light ink (`--on-scrim`) in every theme on the shared design-system `--scrim` (ui/tokens.css); no per-theme ink.
- Light idle meter segments use `--meter-off: 0.5` (dark themes keep 0.22); threshold 1.5:1 against the transport surfaces (decorative idle state).
- Layout issues (tile badge overlap, Settings search placeholder clipping) are separate layout tasks, not token fixes.
