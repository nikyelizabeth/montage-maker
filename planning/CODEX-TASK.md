## STATE (updated 2026-11-15 by claude-opus)
Last commit: (this commit) UIREVIEW R12b combined: 4 verdicts FAIL (medium), fix task 3713a2 queued
Done: cp1 follower check + shots (1366/1440 passAll), cp2 help shot + offline help, multiband/snapshots/refmatch shots read, report planning/reports/UIREVIEW-R12b-combined-1.md, fix queue/3713a2, polish queue-hold/3713a2p
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-15 combined review)
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-combined-modulation-multiband-snapshots-refmatch
Release: 1.6.12
Lane: A
Size: medium
Owns: planning/app/checks/uireview-mixer-modulation*.mjs, planning/app/shots/*modulation*, docs/help/music/modulation.md, docs/help/music/images/modulation*, src/shared/offlineHelpPages.generated.ts, src/renderer/**/music/**/modulat*, planning/reports/UIREVIEW-R12b-EP2-modulation-follower-engine.md,planning/app/checks/*multiband*.mjs, planning/app/shots/*multiband*, docs/help/music/strip-multiband.md, docs/help/music/images/strip-multiband*, src/shared/offlineHelpPages.generated.ts, src/renderer/**/music/**/multiband*, planning/reports/UIREVIEW-R12b-multiband.md,planning/app/checks/*snapshots*.mjs, planning/app/shots/*snapshots*, docs/help/music/mixer-snapshots.md, docs/help/music/images/mixer-snapshots*, src/shared/offlineHelpPages.generated.ts, src/renderer/**/music/**/snapshot*, planning/reports/UIREVIEW-R12b-snapshots.md,planning/app/checks/reference-match.mjs, planning/app/shots/reference-match*, docs/help/music/reference-match.md, docs/help/music/images/reference-match*, src/shared/offlineHelpPages.generated.ts, src/renderer/**/music/**/reference*, planning/reports/UIREVIEW-R12b-reference-match.md

## Goal
One combined UI review round (owner 2026-11-15: batch reviews) replacing four separate reviews. Review each feature exactly as its original review file says (copied below), one section per feature in ONE report planning/reports/UIREVIEW-R12b-combined-1.md, with one verdict per feature. Write ONE combined fix task for all blocking/major findings (queue/3713a2-FIX-R12b-combined-review.md, Status: ready); minor polish goes to queue-hold. No re-review round unless a fix touches a high/critical finding.


---
## Original: 3712dbb1-UIREVIEW-R12b-EP2-modulation-follower-engine.md
### Goal
Independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the Audio follower card added to the
Modulation dialog by R12b-EP2-modulation-follower-engine (commit on develop, see its report): Type "Audio follower",
"Listens to" source picker, Attack / Release sliders, Modulate picker limited to track Volume / Pan, plain-language notices
(later / same / removed / folder source, effect or master target).

## Checkpoints
1. Extend the existing modulation harness check (planning/app/checks/uireview-mixer-modulation.mjs or mixer-modulation.mjs)
   to add an Audio follower (Kick -> Pad volume) and shoot the card at 1366x768 and 1440x900 in all 7 themes. Done when the
   check passes and the shots are read (difference table in the report: element | expectation | app | fixed / reason).
2. Help: add one real harness shot of the follower card to docs/help/music/modulation.md (`npm run help:shot`), regenerate
   offline help. Done when the image is in the page and offlineHelp tests pass.
3. Verdict + at most ONE fix task (review-loop cap) for high/medium differences.

## Manager decisions (carried over)
- Updated by R12b-EP2-follower-effect-targets (claude-opus): the follower's Modulate picker now offers track volume / pan,
  built-in effect dry/wet and ranged parameters, master volume and master effects (shared `followerCanTarget`); plugin
  parameters, switch / choice settings and master pan are not offered. Review the longer picker (an effect on Pad and the
  master in the fixture) as part of checkpoint 1.
- Follower targets (original): track volume / pan only (engine); other targets show a plain notice.
- Source must come earlier in the mix (same rule as sidechain keys).


---
## Original: 3712e1-UIREVIEW-R12b-multiband.md
### Goal
Independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the Multiband compressor editor added by
R12b-multiband (see planning/reports/R12b-multiband.md): band drawing above the knobs (log 20 Hz..20 kHz, crossover lines,
per-band gain line, ratio / "off" labels, look-ahead note) with the shared GR meter; Bands 3/4/5 segmented; only the
crossovers and band controls in use shown; generic knob grid for 20 (3 bands) to 32 (5 bands) controls.
No board exists for this editor: review against docs/spec/ux-guidelines.md and the other built-in effect editors.

## Checkpoints
1. Run planning/app/checks/strip-multiband.mjs at 1366x768 and 1440x900 (shots in all 7 themes + 5-band shot + GR shot),
   Read the shots. Done when the difference table (element | expectation | app | fixed / reason) is in the report.
2. Usability: with 5 bands the editor shows 32 knobs in one grid - judge whether per-band grouping (e.g. a band selector
   or one row per band) is needed; keyboard Tab order and focus ring on the Bands segment. Done when the verdict names it.
3. Verdict + at most ONE fix task (review-loop cap) for high/medium differences.

## Manager decisions (carried over from R12b-multiband, claude-opus)
- Minimum-phase Linkwitz-Riley crossovers only; linear phase not built (needs long FIR latency + per-insert buffers);
  listed under Limits in the help page.
- One GR meter (most reduction of any band); per-band meters would need a Meter/protocol change - not in scope.
- Bands and Look-ahead are choices (not automatable): band count restarts state, look-ahead changes the PDC latency.


---
## Original: 3712f1-UIREVIEW-R12b-snapshots.md
### Goal
Independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the mixer Snapshots menu added by R12b-snapshots
(see planning/reports/R12b-snapshots.md): Mix A/B, selected-strip A/B, Name + Save mix + Save as template, saved-mix rows
(Recall, Compare, Update, Rename, Remove) with the Compare table, Templates list (Apply, Remove, "protected" tag).
No board exists for this menu: review against docs/spec/ux-guidelines.md and the other mixer menus (view options, VCA menu).

## Checkpoints
1. Run planning/app/checks/mixer-snapshots.mjs at 1366x768 and 1440x900 (7 theme shots each), Read the shots. Done when the
   difference table (element | expectation | app | fixed / reason) is in the report.
2. Usability: the "Snapshots" summary looks like plain text next to "..." (no button chrome) - judge discoverability; the
   per-strip A/B row (only with exactly one strip selected) - judge whether it also needs a place on the strip; keyboard Tab
   order and focus rings inside the panel; panel height with many snapshots (scrolls at 70vh). Done when the verdict names each.
3. Verdict + at most ONE fix task (review-loop cap) for high/medium differences.

## Manager decisions (carried over from R12b-snapshots, claude-opus)
- Hosted plugin slots are not part of a snapshot (strip presets cover plugin state); listed under Limits in the help page.
- Templates match strips by name; protected templates are stored sealed only and applied only to protected projects.
- Recall/A-B/Apply are one batch of ordinary mixer commands; locked strips are skipped and reported, never forced.


---
## Original: 3713a1-UIREVIEW-R12b-reference-match.md
### Goal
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
