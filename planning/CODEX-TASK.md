## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) FIX-MIX-v3-sections-eq-gate-review
Done: 1, 2, 3, 4, 5
Next action: none; re-review queue-hold/2160a02b runs next.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Kind: fix
Model: opus
Agents: claude-opus
Id: FIX-MIX-v3-sections-eq-gate-review
Release: mixer-v3
Lane: A
Size: small
Depends: UIREVIEW-MIX-v3-sections-eq-gate
Owns: src/renderer/src/components/music/stripSections.tsx, src/renderer/src/components/music/Mixer.tsx (MasterStrip only), src/renderer/src/components/music/stripExtraMetersView.tsx, test/mixerV3Sections.test.tsx, planning/reports/FIX-MIX-v3-sections-eq-gate-review.md, planning/queue-hold/2160a02b-UIREVIEW-MIX-v3-sections-eq-gate-fix.md
Must-not-touch: native/, src/shared/commands.ts, baselines, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/mixerV3Sections.test.tsx test/mixerStripSections.test.ts; AGENT-PROMPT rule 8 UI gate set

# Goal
Fix the findings of `planning/reports/UIREVIEW-MIX-v3-sections-eq-gate.md` (boards MixerV3.png, MixerV3-compact.png).

## Checkpoints
1. **M1 (medium) Master BYP does nothing.** `MasterStrip` (Mixer.tsx ~853) renders `StripEqSection` without `onWhy`. In `stripSections.tsx` the handler `if (cmd) onWhy?.(musicCommand(cmd))` therefore never runs `musicCommand`, because the optional call skips its argument. Fix: always run `musicCommand(cmd)`, then pass the result to `onWhy` if present (`const why = musicCommand(cmd); onWhy?.(why)`), and give MasterStrip the strip's why/notice handler if it has one.
   Done when: a DOM test clicks `[data-testid="mixer-master"] [data-testid="mixer-eq-byp"]` on a master with an EQ insert, and the master EQ insert becomes `bypass: true` in one undo step. A second click turns it back on.
2. **L4 (low) Master GATE tooltip.** `MasterExtraMeters` always reports `has: false`, so the title says "No gate insert on this strip" even when the master has a gate. Make the master GATE title say the master has no live gate reading yet (keep "â€”", invent nothing).
   Done when: a test asserts that the master GATE title does not claim "No gate insert" when the master has a gate insert.
3. Run typecheck, the Tests line, and the AGENT-PROMPT rule 8 gate set. Quote the counts. While planning/NO-APP-HARNESS exists, write "harness paused" instead of shots.
4. Write the re-review `planning/queue-hold/2160a02b-UIREVIEW-MIX-v3-sections-eq-gate-fix.md` (Status: queued, Kind: uireview, Model: opus, Agents: claude-opus, Lane: A, Size: small, Depends: FIX-MIX-v3-sections-eq-gate-review, Owns: its own report). It re-checks M1 and L4 only, and it is the last round (review-loop cap: one UIREVIEW, one FIX, one re-review).
5. Report `planning/reports/FIX-MIX-v3-sections-eq-gate-review.md`. Commit with `git add -f` for the planning files.

## Manager decisions (already made by the reviewer)
- L1 (standard default keeps inserts + sends open), L2 (Master follows the console-wide state), L3 (count chip) and L5 (dot ellipses on narrow strips) stay as they are. They are recorded or low, and are checked in pixels when the harness returns.
- No behaviour change for track strips: their BYP already works and is tested.

## Clip content must stay visible (owner 2026-11-23)
Not affected (mixer only). Never remove thumbnails, waveforms or note/step previews.
