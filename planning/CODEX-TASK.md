## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) MIX-v3-workspaces
Done: 1, 2, 3, 4, 5 (shots: harness paused)
Next action: none; UIREVIEW queue/2160a06a-UIREVIEW-MIX-v3-workspaces can run.
Failing: none
Files in progress (uncommitted): none of this task (entry dirt left unstaged, see report)

# Task

Status: done
Output: see planning/reports/MIX-v3-workspaces.md (commit subject "MIX-v3-workspaces: ...")
Model: opus
Agents: claude-opus
Id: MIX-v3-workspaces
Release: mixer-v3
Lane: A
Size: large
Depends: MIX-v3-snapshots
Owns: src/renderer/src/components/music/Mixer.tsx, src/renderer/src/components/music/Strip.tsx, src/renderer/src/components/music/ (mixer/strip UI only), src/shared/commands.ts (new mixer commands only), planning/app/checks/ (new mixer-v3 checks only), planning/app/shots/ (new shots only), planning/reports/MIX-v3-workspaces.md, docs/help/ (mixer pages only when named), test/ (mixer-related only)
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); project format migrations beyond additive mixer UI state; native/ unless a later manager-approved Owned path

# Goal
Mixer V3 Phase 1 slice â€” Top-30 items **9, 24, 25**: Console workspaces Mixing/Recording/Mastering/Live/Vocal (layout only).
Boards: MixerV3.png, MixerV3-recording.png, MixerV3-mastering.png, MixerV3-live.png, MixerV3-vocal.png.
Design refs: planning/designs/concept/MixerV3-NOTES.md, planning/reports/DESIGN-mixer-v3-2-workspaces.md.
Unfinished Phase-1/Phase-2 controls must not be clickable (honest UI: hide or disabled with truthful tooltip). Never fake audio behaviour.

## Checkpoints
1. CONSOLE switcher: Mixing Â· Recording Â· Mastering Â· Live Â· More (Vocalâ€¦). Layout-only â€” never changes audio settings. Done when: switching workspaces is one undo-friendly UI state; 5 board shots.
2. Live: large M/S/R, scenes, banks, mix-focus chrome per MixerV3-live (scenes storage additive if needed). Done when: Live shot.
3. Vocal: nav + chain-preset chrome per MixerV3-vocal. Done when: Vocal shot. Drum/Video consoles remain More labels only (not Phase 1 clickable destinations).
4. Shared components/tokens only; register commands; Ctrl K. Before final commit: typecheck + relevant tests + UI gate tests from AGENT-PROMPT (qaUi/shortcut/automation/uiSecurity).
5. Report planning/reports/MIX-v3-workspaces.md with fidelity table vs boards; git add -f shots.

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
- After this task: UIREVIEW 2160a06a-UIREVIEW-MIX-v3-workspaces (queued in hold). Review-loop cap applies.

# Done when
All checkpoints green; Status done; UIREVIEW can run.

## Clip content must stay visible (owner 2026-11-23 02:52: "I like how on the video editor you can see what is in clips and on music you can see the track waveform"):
- video clips keep their filmstrip thumbnails;
- audio clips keep their waveforms (readable at every track height, scaled with zoom);
- MIDI clips keep their note previews;
- drum clips keep their step/hit previews.
A mockup that draws clips as plain colour bars is a simplification and does not change this. Never remove or hide thumbnails/waveforms. New colours and badges sit ON TOP of the content, and track colour only tints the clip header/edge.
