## STATE (updated 2026-11-23 by claude-opus)
Last commit: see git log (FIX-MIX-v3-meters-loudness-review)
Done: 1, 2, 3 (harness paused), 4, 5 (re-review already queued by manager: queue/2160a09b-UIREVIEW-MIX-v3-meters-loudness-b.md)
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Kind: fix
Model: opus
Agents: claude-opus
Id: FIX-MIX-v3-meters-loudness-review
Release: mixer-v3
Lane: A
Size: small
Depends: UIREVIEW-MIX-v3-meters-loudness
Owns: src/renderer/src/components/music/Mixer.tsx, src/renderer/src/components/music/mixerViews.tsx, src/renderer/src/components/music/mixer.css, test/mixerV3MetersLoudness.test.tsx, docs/help/music/mixer-views.md, planning/reports/FIX-MIX-v3-meters-loudness-review.md, planning/queue-hold/2160a09b-UIREVIEW-MIX-v3-meters-loudness-fix.md
Must-not-touch: native/, src/main/, engine/protocol, styles.css outside the mixer rules, baselines, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the differences from planning/reports/UIREVIEW-MIX-v3-meters-loudness.md (boards MixerV3.png, MixerV3-mastering.png).

## Checkpoints
1. **(medium) The Pk / RMS row never clips.** `.mx-pkrms` (mixer.css:114) is `nowrap; overflow: hidden` with no ellipsis. Mix-page strips shrink to min-width 84 px at 1366x768, and narrow strips are 60 px wide, so "RMS -18.2" is cut off. The row is hidden only on `.docked`, although the parent report says "hidden on docked/narrow".
   Done when: `.mixer.narrow .mx-pkrms` is hidden (or shown in a form that fits). On strips under about 104 px the row fits without clipping (for example two lines, Pk over RMS, or a value-only form with the labels in the title). The master strip (92 px) fits too. Add a small test asserting the narrow-hidden or compact rule if cheap.
2. **(low, optional) One Measure on screen.** The Mastering console shows Measure twice (LUFS card + Loudness history card). Keep one visible: drop Measure from `LoudnessHistoryCard` (Clear history stays), or hide the other one while the Mastering console is shown. The command stays `music.masteringScopes`.
   Done when: in the mastering console only one Measure button renders (test via data-testid count).
3. Re-shoot and compare: if the harness is paused (planning/NO-APP-HARNESS), write "harness paused" and judge from code and tests. Otherwise shoot Mix at 1366x768 (wide and narrow) plus Mastering, in Mirage and Light, and compare with the boards.
4. Update the help page if the visible row changed. Run typecheck, test/mixerV3MetersLoudness.test.tsx, and the AGENT-PROMPT UI gate set. Run the full npm test before the commit (CSS change rule).
5. Write the follow-up review planning/queue-hold/2160a09b-UIREVIEW-MIX-v3-meters-loudness-fix.md (copy the structure of UIREVIEW-MIX-v3-meters-loudness, Depends: FIX-MIX-v3-meters-loudness-review). This is the last round of the cap: further differences go to visual polish in queue-hold.

## Manager decisions (from the review)
- Master "RMS â€”" is accepted (the engine has no master RMS; never invent one).
- The stacked Mastering layout (instead of 3 columns) is accepted (Flexible tier).
- Reference comparison and the mon-bar/VCA loudness readouts are out of scope (other tasks).
- The Pk value shown next to the label is accepted.

Commit subject ends with (Claude). Never remove or hide clip thumbnails/waveforms (not touched here).
