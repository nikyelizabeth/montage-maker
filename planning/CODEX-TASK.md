## STATE (updated 2026-11-21 by claude-opus)
Last commit: (this commit) UIREVIEW-R12b-EP2-modulation-follower-engine verdict PASS
Done: cp1 (follower check re-run 10/10 at 1366x768 + 1440x900, 7 themes read), cp2 (help shot already in page, offlineHelp 3/3), cp3 (verdict PASS, no fix task)
Next action: none; task done
Failing: none
Files in progress (uncommitted): none (pre-existing dirty paths from other sessions left untouched)

# Task
Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-EP2-modulation-follower-engine
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-EP2-modulation-follower-engine
Owns: planning/app/checks/uireview-mixer-modulation*.mjs, planning/app/shots/*modulation*, docs/help/music/modulation.md, docs/help/music/images/modulation*, src/shared/offlineHelpPages.generated.ts, src/renderer/**/music/**/modulat*, planning/reports/UIREVIEW-R12b-EP2-modulation-follower-engine.md
Must-not-touch: native/**; src/shared/music/modulation.ts engine fold; stable checkout/data; runner/release scripts
Patent: none known
Tests: npm run typecheck; test/modulationFollowerDialog.test.tsx; harness check(s) named below

# Goal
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
