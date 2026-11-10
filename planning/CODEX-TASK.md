## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) UIREVIEW-QA-all-themes-sweep-now report
Done: 1, 2, 3 (FAIL: 1 medium, 6 low; fix task 3462h1a queued)
Next action: none — task done; runner promotes 3462h1a-FIX-UIREVIEW-QA-all-themes-sweep-now.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-QA-all-themes-sweep-now
Release: 1.6.9
Lane: A
Size: small
Depends: QA-all-themes-sweep-now
Owns: planning/reports/UIREVIEW-QA-all-themes-sweep-now.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this change; review it strictly and independently. Change: theme token values only (no layout) across every screen, in every theme (owner 2026-11-09 15:03 "make sure all themes work").
What changed (commits 7c9985a8, c7ec9646, 992f6eb5, 42135bcf; report planning/reports/QA-all-themes-sweep-now.md):
- muted text slightly lighter on Mirage/Studio/Gray, slightly darker on Light;
- Gray theme Purple/Blue/Pink accents lighter;
- music LCD counters + play key use brand ink tokens (darker on Light, lighter on Gray); Home clock uses accent-2;
- Home recent-project kind chips (Video darker blue on Light, Music Video violet ink);
- range sliders / radios / progress follow the accent (were Chromium blue);
- Command Search group headers use --muted instead of 60% opacity.
Evidence: test/ui/baselines/<surface>-<theme>-<size>@<scale>.png for themes mirage, studio, hardware, light, gray, pink, hc, hc-light (committed in 42135bcf) and the same names in planning/app/shots/qa-ui/. Brand/board targets: planning/designs/concept/HomeV2.png (Home), MainV3.png (music transport/LCD), and docs/spec/ux-guidelines.md.

## Checkpoints
1. Read, at 1366x768@100, Home, Music, Video, Command Search and Settings in EVERY theme (8 x 5 = 40 images; Read them yourself) plus the HomeV2 and MainV3 boards. Check: readable text, visible focus rings/selection/playhead/meters, disabled vs enabled distinguishable, nothing invisible or clipped, brand look (Protected tier: A1 mark + wordmark, brand gradient, Mirage pink identity) preserved on Mirage.
2. Write planning/reports/UIREVIEW-QA-all-themes-sweep-now.md: verdict PASS or FAIL, table: theme | screen | element | expected | app | severity (high = unreadable/invisible/brand broken; medium = noticeable; low = pixel-level).
3. If any high or medium: write ONE fix task `planning/queue/3462h1a-FIX-UIREVIEW-QA-all-themes-sweep-now.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns from the parent: src/renderer styles/tokens, src/shared/appearance.ts values, test/themeContrast.test.ts, test/ui/baselines rows touched; Depends: UIREVIEW-QA-all-themes-sweep-now) listing every difference and its done-when (re-shoot + Read both images), and that a new review `3462h1b-UIREVIEW-...` must follow it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).
