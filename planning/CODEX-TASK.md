## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) MIX-v3-sections-eq-gate
Done: cp1 sections collapse (per profile, compact default collapsed), cp2 mini EQ + BYP (one undo), cp3 GATE row + band markers (real readings only), cp4 commands held + gate tests, cp5 report (harness paused)
Next action: none — UIREVIEW 2160a02a (queue-hold) reviews it
Failing: none (rtEngine timing failed once under parallel build load; passed alone)
Files in progress (uncommitted): none of this task's

# Task

Status: done
Model: opus
Agents: claude-opus
Id: MIX-v3-sections-eq-gate
Release: mixer-v3
Lane: A
Size: medium
Depends: MIX-v3-names-fader-trim
Owns: src/renderer/src/components/music/Mixer.tsx, src/renderer/src/components/music/Strip.tsx, src/renderer/src/components/music/ (mixer/strip UI only), src/shared/commands.ts (new mixer commands only), planning/app/checks/ (new mixer-v3 checks only), planning/app/shots/ (new shots only), planning/reports/MIX-v3-sections-eq-gate.md, docs/help/ (mixer pages only when named), test/ (mixer-related only)
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); project format migrations beyond additive mixer UI state; native/ unless a later manager-approved Owned path

# Goal
Mixer V3 Phase 1 slice â€” Top-30 items **2, 3, 28**: Section expand/collapse remembered; mini EQ + BYP; gate meter + EQ band markers.
Boards: MixerV3.png, MixerV3-inspector.png, MixerV3-compact.png.
Design refs: planning/designs/concept/MixerV3-NOTES.md, planning/reports/DESIGN-mixer-v3-2-workspaces.md.
Unfinished Phase-1/Phase-2 controls must not be clickable (honest UI: hide or disabled with truthful tooltip). Never fake audio behaviour.

## Checkpoints
1. Strip sections expand/collapse; state remembered per profile/project layout. Compact beginner default collapsed per MixerV3-compact. Done when: harness compact + Mixing shots.
2. Mini EQ curve + BYP on strip match board; edits undoable. Done when: shot + test.
3. Gate meter + EQ band markers visible when relevant. Done when: inspector/Mixing shot vs board; no fake dynamics.
4. Shared components/tokens only; register commands; Ctrl K. Before final commit: typecheck + relevant tests + UI gate tests from AGENT-PROMPT (qaUi/shortcut/automation/uiSecurity).
5. Report planning/reports/MIX-v3-sections-eq-gate.md with fidelity table vs boards; git add -f shots.

## Platform fit
- Reuses: shared mixer strip primitives, design-system tokens, command registry, existing musicCommand undo
- Registers: new commands in src/shared/commands.ts (ids only; no note/body text in descriptors); Ctrl K + menus
- Specialised: Music Mix console chrome only (layout/workspaces); audio engine behaviour unchanged unless Owns names shared types
- Tests: typecheck + targeted mixer/unit tests; harness shots vs MixerV3*.png; AGENT-PROMPT UI gate tests before final commit if UI
- New shared pattern?: no
- Workflow: Music Mix view â€” creator mixes with V3.2 console chrome
- Priority tier: Primary console chrome / Secondary inspector / Advanced customize / Rare help
- Map: update ui inventory if new commands/panels
- Deviations from the board: Flexible tier only; record in DESIGN-DECISIONS.md

# Manager decisions
- Owner approved Mixer V3.2 boards 2026-11-22 ("mockups look good"). Phase 1 only; controller/OSC out.
- Cue/talkback: surface existing; OWNER-PRESENT for real HW.
- After this task: UIREVIEW 2160a02a-UIREVIEW-MIX-v3-sections-eq-gate (queued in hold). Review-loop cap applies.

# Done when
All checkpoints green; Status done; UIREVIEW can run.

## Clip content must stay visible (owner 2026-11-23 02:52: "I like how on the video editor you can see what is in clips and on music you can see the track waveform"):
- video clips keep their filmstrip thumbnails;
- audio clips keep their waveforms (readable at every track height, scaled with zoom);
- MIDI clips keep their note previews;
- drum clips keep their step/hit previews.
A mockup that draws clips as plain colour bars is a simplification and does not change this. Never remove or hide thumbnails/waveforms. New colours and badges sit ON TOP of the content, and track colour only tints the clip header/edge.
