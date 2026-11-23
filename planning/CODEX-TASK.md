## STATE (updated 2026-11-22 by claude)
Last commit: see git log (FIX-ui-owner-pass-studios)
Done: gutters, Documents tools group, Quick single step + value/unit rows
Next action: take harness shots (Mirage+Light, 1366/2560/5120), reproduce items 4-5 (stale banner, 1-item preview), move Documents status to a toast.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Id: FIX-ui-owner-pass-studios
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude
Size: medium
Overlap-ok: yes
Depends: FIX-mixer-layout-owner-pass
Owns: Documents workspace renderer files (document editor layout only); Video Quick mode wizard layout files; app shell page padding/layout CSS; Music Video / Video studio timeline banner + preview background handling; harness checks + shots under planning/app/shots/owner-pass-*
Must-not-touch: native/; docs/automation/exposed-commands.json; mixer files (other task); stable data; project format

## Why (owner screenshots 2026-11-22 22:08 at 2560x1387, in planning/reports/owner-shots-20261122/*.png â€” Read them first)
Preserve the approved mockups' design intent (planning/designs/concept/*); usability placement fixes allowed and documented in planning/design/DESIGN-DECISIONS.md.

## Fix
1. Missing left padding: page content starts at x=0 in Documents ("Documents" title and doc list cut at the left edge, "Created text document." status cut) and in Video Quick mode ("1 Â· Add media", "â† Back" at the edge). Give every studio page the shell's standard gutter at all widths incl. 2560 and 5120.
2. Documents editor (documents-editor.png): for a plain text document every tool row is always visible under the text area (Outline, Lyric cues, Insert timecode, Jump at caret, WPM, Backlinks/Tasks/Versions, Save version, Insert task, Chord track, Section/Chord, Sync to arrangement) â€” cluttered and toggles look like disabled orange-outline buttons. Group these into a compact toolbar / collapsible side panel (Outline, Backlinks, Tasks, Versions, Lyrics & chords) shown only when relevant to the doc type, and make toggle buttons look like toggles (pressed state), consistent with the app's buttons. The status line "Created text document." belongs in the status bar/toast, not floating under the page.
3. Video Quick mode (video-quick.png): step 1 is active but the step 2 "Layout and timing" panel is shown at the same time on the right; show only the current step (or make the right column clearly a "next step preview"). Duration inputs stretch full width with the unit ("sec", "min") on the next line â€” put value + unit on one row with sensible widths. Huge empty area in step 1 at 2560 wide: let the media grid use the space.
4. Persistent "âš  Library or settings changed Â· Rebuild..." banner on the timeline in Video and Music Video with nothing changed by the user after load: verify it only appears when a rebuild is really needed, and clears after rebuild/undo.
5. Preview in Video/Music Video shows the single GIF as a white-banded half and a black half (grid collage with 1 item): check the canvas background/letterbox colour follows the project background setting and that a 1-item grid uses a sensible layout instead of a half-empty frame (or explains why).
Shots Mirage + Light at 2560x1440 and 1366x768 (and 5120x1440 for padding). Shared ui components only; run test/ui/qaUi.test.ts and the relevant tests; typecheck; full npm test once at the end. On-screen checks in the background or on desktop 2-4 only.
Then queue one re-review for lane B: planning/queue-b/1600t9d-UIREVIEW-ui-owner-pass-studios.md (Status ready, Depends FIX-ui-owner-pass-studios, Model opus) â€” overrides Must-not-touch for that one file.
