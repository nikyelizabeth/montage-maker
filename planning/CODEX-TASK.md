## STATE (updated 2026-11-22 by claude-opus)
Last commit: bdce1c3ea docs: regenerate MAP after lane B changes (runner)
Done: cp1, cp2, cp3 (verdict FAIL, fix task 3713a1a queued)
Next action: none (task done)
Failing: planning/app/checks/reference-match.mjs 1366x768 + 1440x900: "panel inside the window width" (w 191, was 404) -> fixed by 3713a1a
Files in progress (uncommitted): none

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-reference-match
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-reference-match
Owns: planning/app/checks/reference-match.mjs, planning/app/shots/reference-match*, docs/help/music/reference-match.md, docs/help/music/images/reference-match*, src/shared/offlineHelpPages.generated.ts, src/renderer/**/music/**/reference*, planning/reports/UIREVIEW-R12b-reference-match.md
Must-not-touch: referenceMatch.ts measurement method (must stay equal to native MeterScopes.h); stable checkout/data; runner/release scripts
Patent: none known
Tests: npm run typecheck; test/referenceMatch.test.ts; planning/app/checks/reference-match.mjs (1366x768 + 1440x900)

# Goal
Independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the Reference match box added by R12b-reference-match
(see planning/reports/R12b-reference-match.md) in Mixer â€º Tools â€º Mastering: reference / mix lines, Choose referenceâ€¦, Capture mix
while playing / Stop capture, Mix from fileâ€¦, comparison table, Strength (Gentle/Normal/Full), move list with tick boxes and
detail text, Preview moves, Undo match. No board exists: review against docs/spec/ux-guidelines.md and the rest of the
Mastering panel.

## Checkpoints
1. Run planning/app/checks/reference-match.mjs at 1366x768 and 1440x900 (7 theme shots each), Read the shots. Done when the
   difference table (element | expectation | app | fixed / reason) is in the report.
2. Usability: comparison table alignment (row headings centred and bold in the shots - judge against other mixer tables); move
   detail text length inline vs behind a tooltip/"?" (help-text-out-of-the-way rule); capture flow discoverability (needs
   transport play); whether a Ctrl K command "Reference match" is wanted (needs src/shared/commands.ts + snapshot fixture).
   Done when the verdict names each.
3. Verdict + at most ONE fix task (review-loop cap) for high/medium differences.

## Manager decisions (carried over from R12b-reference-match, claude-opus)
- Profiles are session memory only (never project/disk/cache); only previewed moves become project edits (one batch "Reference match").
- Moves: 6-band parametric EQ "refmatch-eq" + Utility "refmatch-width" on Master, before a master limiter, re-used on re-apply;
  master volume never pushes the measured peak over -1 dBFS (rest = limiter advice); dynamics = advice only.
- Reference A/B playback stays dark (not part of this task).
- No new command id: the box is reached through the existing music.masteringPanel command.
