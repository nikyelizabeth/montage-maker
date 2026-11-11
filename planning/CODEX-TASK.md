## STATE (updated 2026-11-11T00:00 by claude-opus)
Last commit: (this commit) FEATURE-timeline-interchange cp2 (cp1 = 9a682ef5)
Done: CP1 (model + writers), CP2 (`interchange:export` IPC, preload `exportTimeline`, command `file.exportTimeline` in File › Export, result via MidiFileDialog; fixtures: command map doc, shortcut snapshot, ui inventory)
Next action: CP3 — "Send to…" detection of installed editors (Resolve, Premiere, Media Encoder, HandBrake) + launch with the saved timeline.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FEATURE-timeline-interchange-otio-send-to
Release: 1.6.11
Lane: A
Size: large
Depends: 3514e matrix
Owns: src/main/interchange/ (new), export menu entries, tests, docs, planning/reports
Must-not-touch: project format (read-only mapping)

# Goal
Export the timeline (clips, cuts, timing, markers, audio levels where supported) for other editors: OpenTimelineIO (.otio) plus EDL and FCP XML (and AAF only if a maintained adapter is feasible on Windows). Media relinks in the receiving app. Document exactly what translates and what doesn't (effects/transitions). Add "Send to…" for detected installed apps (DaVinci Resolve, Premiere, HandBrake, Media Encoder) with a CineForm/image-sequence intermediate where useful. Verify round-trip by importing into whatever editor is installed on this PC (install nothing). Split into checkpoints.

Added 2026-11-09 14:42: evaluate Avid's AAF SDK (licence terms; Windows build) for AAF export that Pro Tools / Media Composer import, and the free Pro Tools Scripting SDK for a possible "Send to Pro Tools" (open session / import). Licence review before use; nothing shipped without it.

# Checkpoints (claude-opus, 2026-11-11)
- CP1 pure model + writers (src/main/interchange/{model,time,otio,edl,fcpxml,index}.ts); done when test/interchange.test.ts passes. DONE.
- CP2 IPC + save dialog + command/menu entry; done when typecheck + targeted tests pass and the command is in the registry.
- CP3 "Send to…" detection of installed editors (Resolve, Premiere, Media Encoder, HandBrake) + launch; done when a detection unit test passes.
- CP4 docs/help page with the translates/doesn't table, AAF + Pro Tools SDK evaluation, report, follow-up (round-trip import + harness shots).
