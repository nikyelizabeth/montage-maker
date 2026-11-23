## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-mixer-remove-group-return)
Done: strip-menu Delete, confirm with routing counts, shared RemoveTrackDialog, tests, help line
Next action: take Mirage + Light 1366x768 harness shots of the strip menu (follow-up 3600a-FIX-mixer-remove-shots)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-mixer-remove-group-return
Release: 1.8.4b
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Owns: src/renderer/src/components/music/Mixer.tsx (strip header/context menu only); src/renderer/src/store/musicRemoveTrack.ts; src/renderer/src/store/musicTrackCommands.ts; src/shared/music/model.ts (removeTrack op routing cleanup only); related tests + one harness check/shots
Must-not-touch: native/; audio engine RT code; docs/automation/exposed-commands.json; lane B help files except the one Mixer help line; stable data

## Why (owner report 2026-11-22 21:45)
"Return and group in mixer don't have a way to remove them." Add group track / Add return track exist (music.addGroupTrack / music.addReturnTrack), and music.removeTrack can remove a track only if it is the selected track or the single picked strip; group (bus) and return (aux) strips have no visible Delete, so in practice they cannot be removed.

## Fix
1. Give every group and return strip a visible way to remove it: a Delete item in the strip's header/"..." menu and right-click menu ("Delete group track..." / "Delete return track..."), and make Ctrl K "Delete track" / the Edit menu work when that strip is selected or picked.
2. Routing safety: removing a group reroutes every track whose output was that group back to the master (or the group's own output); removing a return deletes all sends that target it. Show a confirm that names how many tracks/sends are affected; one Undo restores the track, its routing and sends exactly.
3. No audio glitch: the removal goes through the normal command/op path (no RT-thread allocation changes).
4. Tests: remove group with routed tracks (rerouted, undo restores), remove return with sends (sends gone, undo restores), remove from strip menu and from Ctrl K with picked strip. Harness shot of the strip menu (Mirage + Light) at 1366x768. Help: one line in the mixer help page.
Shared ui components only; before finishing run test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation.test.ts and the music mixer/routing tests; typecheck; full npm test once at the end. On-screen checks in the background or on desktop 2-4 only.
