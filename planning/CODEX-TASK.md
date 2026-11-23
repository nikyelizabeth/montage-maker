## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) MIX-v3-suite-gaps
Done: 1 inventory, 2 harness paused (no shots), 3 shared components + held command + UI gate tests, 4 report
Next action: none — UIREVIEW 2160a15a; residual rows in queue-hold/2160a15b
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: MIX-v3-suite-gaps
Release: mixer-v3
Lane: A
Size: medium
Depends: MIX-v3-ref-sidechain
Owns: src/renderer/src/components/music/ (mixer gaps only — Suite items 61–70, 161–190, 351–380, 511–550, 741–780 incl. mastering 761–770), src/shared/commands.ts (mixer commands only), planning/app/checks/ (new mixer-v3 checks only), planning/app/shots/ (new shots only), planning/reports/MIX-v3-suite-gaps.md, docs/help/ (mixer pages only when named), test/ (mixer-related only)
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); forking a Suite mixer redesign; native/ unless Owns names it

# Goal
**Suite slice 14 (Mixer gaps) attached to Mixer V3 (2160)** — gaps only; no Suite mixer redesign.
Boards: MixerV3.png, MixerV3-light.png, MixerV3-compact.png (existing).
Cover SuiteUI-NOTES mixer residual items **61–70, 161–190, 351–380, 511–550, 741–780** (incl. mastering **761–770**) not already claimed by prior MIX-v3-* slices; report any already-covered item as Duplicate-of with evidence.
Unfinished Phase-1/Phase-2 controls must not be clickable. Never fake audio behaviour.

## Checkpoints
1. Inventory residual mixer Suite items vs existing MIX-v3-* reports; implement only true gaps. Done when: table in report (item | covered-by | action).
2. Harness Mirage + Light + HC at 1366 / 1920 (or 2560) for any new chrome. Done when: shots + fidelity notes.
3. Shared components/tokens; register commands; AGENT-PROMPT UI gate tests before final commit.
4. Report planning/reports/MIX-v3-suite-gaps.md; git add -f shots.

## Platform fit
- Reuses: Mixer V3 strip/console primitives, command registry
- Registers: mixer gap commands only
- Specialised: Music Mix console; no Suite redesign
- Tests: mixer unit + harness; UI gate tests
- New shared pattern?: no
- Workflow: finish residual Suite mixer gaps inside Mixer V3 Phase 1
- Priority tier: Primary console / Secondary inspector / Advanced mastering
- Map: ui inventory if new commands
- Deviations: Flexible only

# Manager decisions
- Owner approved SuiteUI 2026-11-23; Mixer gaps attach to 2160 — do not create Suite polish mixer slice.
- UIREVIEW 2160a15a-UIREVIEW-MIX-v3-suite-gaps queued. Cap applies.
- REVIEW-mixer-v3 Depends updated to include this slice + UIREVIEW.

# Done when
Checkpoints green; Status done.

## Clip content must stay visible (owner 2026-11-23 02:52: "I like how on the video editor you can see what is in clips and on music you can see the track waveform"):
- video clips keep their filmstrip thumbnails;
- audio clips keep their waveforms (readable at every track height, scaled with zoom);
- MIDI clips keep their note previews;
- drum clips keep their step/hit previews.
A mockup that draws clips as plain colour bars is a simplification and does not change this. Never remove or hide thumbnails/waveforms. New colours and badges sit ON TOP of the content, and track colour only tints the clip header/edge.
