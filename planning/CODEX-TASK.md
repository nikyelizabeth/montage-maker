## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (TL-freeze-reverse: boomerang recipe)
Done: CP1 (audit + recipe: `boomerang` leg-seconds on Remap, evaluated in remapTime), CP2 code (speed.ts, model.ts, edit.ts boomerangRefusal/setClipBoomerang, clipEdits applyBoomerang, ClipInspector toggle + leg field, migrate requires 'speed'), unit tests
Next action: harness shots + preview/export compare + MAP regen in queue/4821b-TL-freeze-reverse-harness.md
Failing: none (typecheck clean; boomerang/speed/edit/speedRamp tests 28/28 pass)
Files in progress (uncommitted): none after commit

# Task

Status: done
Id: TL-freeze-reverse
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: TL-retime-render
Owns: src/shared/montage/edit.ts / speed.ts boomerang recipe; src/shared/oplayer/ clip.freeze / reverse / new boomerang op; ClipInspector one-click commands; derived-asset recipe if boomerang materializes frames; tests; harness shots tl-freeze-* / tl-boomerang-*
Must-not-touch: rewriting constant freeze/reverse that already pass K4 tests without cause; multicam; docs/automation/exposed-commands.json; stable data; runner; lane B help bodies (pointers ok)
Tests: npm run typecheck; test/edit.test.ts + speed tests; freeze/reverse/boomerang preview-export compare; harness via hw.ps1; full npm test + build before final if last A of stage
Patent: none

# Goal
Complete **ST-3**: one-click freeze/reverse polish (extend existing fields) + **boomerang** as durable derived recipe with seam timing and explicit audio policy. Originals retained; compare/revert/relink; long reverse memory budget (MAX_REVERSE_SOURCE) honored; save/reopen/undo.

# Acceptance
- Boomerang round-trips; protected encryption for any derived media.
- Existing freeze/reverse inspector paths still work; badges honest.
- Harness shots; no plaintext protected staging.

# Done when
Quoted tests + harness PASS; UIREVIEW can Read shots.

# Checkpoints
1. Audit K4 freeze/reverse + report gaps (boomerang missing). Done when recipe design written.
2. Implement boomerang + one-click polish. Done when tests/harness quoted green.
3. Commit; note help handoff to TL-help-tutorials.

# Manager rules (1.8.0 Advanced timeline part 1)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.0.

# Manager decisions
- Constant freeze/reverse already shipped â€” do not rebuild; add boomerang + polish only.
- Old 4821 â†’ this Id.
