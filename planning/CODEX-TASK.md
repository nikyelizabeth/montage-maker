## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (MX-1c cp1)
Done: cp1 (name/colour/icon on the strip; setTrack gained optional color/icon, they did NOT exist on the track before; F2 or double-click renames because Enter selects)
Done also: cp2 unit part (stripArm in shared/music/recording.ts, store/recStrips.ts, arm button + read-only input label per audio strip; arm is recording-session state, input N = N-th audio track, so it is not saved in the project; the input select is disabled with its reason because remapping is not supported). Harness arming with the real service is still to do in cp5.
Done also: cp3 typed exact value (parseDbInput/parsePanInput in shared/musicUi, ValueEntry in Mixer.tsx: click or Enter opens the box, Enter applies as one command, Escape/blur cancels, bad text flags aria-invalid; fader, pan and master); mixerIdentity 5/5, typecheck clean. Double-click/Ctrl-drag/wheel were already there from MX-1b.
Next action: cp4 narrow/wide + show/hide + folder collapse, then cp5 harness, help, full tests, report
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: MX-1c
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: medium
Depends: MX-1 (cp1 native per-track meters and cp2 strip meters are done, commits e385f1b and 92a01a5)
Owns: src/renderer/src/components/music/Mixer.tsx, src/renderer/src/components/music/Strip.tsx, src/renderer/src/store/ (mixer view state), src/shared/music/ (track fields only if a new saved field is needed, unknown fields preserved), src/shared/musicUi.ts, src/renderer/src/styles.css (mixer rules), test/, docs/help (mixer page), planning/app/checks/
Must-not-touch: native/third_party, native RT code (already done in cp1), docs/SECURITY.md

## Goal
Finish the MX-1 acceptance that MX-1 cp1-cp2 did not cover. Meters (peak, RMS, hold, clip latch with click reset, offline reference within 0.1 dB) are DONE; do not redo them.

Authoritative acceptance (copied): MX-1 Mixer strip basics: channel names, colours and icons synced with tracks and editable in the mixer; record-arm and input picker on each strip; double-click resets to default, Ctrl/Cmd-drag fine adjust, wheel nudge, type an exact value; narrow/wide mixer views, show/hide tracks, folder tracks. Acceptance: UI checks at 1280x800 and 4K; keyboard accessible.

## Manager decisions (already made)
- Track name/colour/icon already live on the track model (arrangement headers use them); the strip edits them through the existing `setTrack` music command, one undo step per edit. No new saved fields unless a field is truly missing; if one is, add it optional and preserve unknown fields.
- Record-arm and input picker reuse the existing RecordInputs / recording-session plumbing (src/main/audioRecording.ts via window.api); an unavailable input is shown disabled with the reason, never faked. Video-only never starts the audio service.
- Value entry (double-click reset, Ctrl/Cmd-drag fine, wheel nudge, typed exact dB) belongs to this task for faders and pan. MX-1b (3435e) builds taper, multi-strip and touch on top: do not duplicate its items.
- Narrow/wide, show/hide and folder collapse are view state (not project content); show/hide never mutes or removes a track and hidden tracks still play.

## Checkpoints
1. Editable name, colour and icon on the strip (double-click or Enter on the name, colour swatch menu, icon picker), synced with the arrangement header. Done when: a test applies each edit as one undoable setTrack and the arrangement header shows it; Undo restores it.
2. Record-arm and input picker per strip, reusing the recording plumbing. Done when: a test proves arm state round-trips through the track model and a disabled input shows its reason; harness arms a track with the real service.
3. Value entry: double-click resets (fader 0 dB, pan centre), Ctrl/Cmd-drag fine adjust, wheel nudge (Shift = coarse), typed exact value with Enter/Escape. Done when: unit tests for each mapping and a keyboard-only run through the strip; each gesture is one undo step.
4. Narrow and wide strip views, show/hide tracks, folder tracks collapse their children. Done when: tests for the view state; hidden tracks still render audio (offline parity) and reappear on show.
5. In-app checks at 1280x800 and 4K (MX_SIZE=3840x2160, MX_DPR=1 or 1.5 using planning/app/checks/mx1-cp2-strip-meters.mjs as the base), screenshots, keyboard run; help page for the mixer updated with real screenshots. Done when: screenshots saved, `npm run typecheck`, focused tests, full `npm test` and `npm run build` pass, report planning/reports/MX-1c.md, Status: done.

## Rules
Same as the parent MX-1 task (CURRENT-RULES). No inert controls: anything not working stays hidden or labelled. Commit each validated checkpoint on develop with '1.6.8 DAW: MX-1c ... (Claude)'.
