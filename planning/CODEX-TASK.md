## STATE (updated 2026-11-18T00:00 by claude-opus)
Last commit: dbff8cae0 (before this task)
Done: dependency check only; no code changed.
Next action: WAITING. Depends not done: R14-beats (planning/queue-hold/4001h2-R14-beats-WAITING-NF6.md, never run) and R14-analysis (R14-analysis-NF6 partial; UI follow-up planning/queue/4001h1b-R14-analysis-NF6-ui.md still ready). Resume when both are done.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Agents: claude-opus
Id: R14-music-remix-to-length
Release: 1.6.16
Lane: A
Size: large
Depends: R14-beats; R14-analysis
Must-not-touch: native/third_party
Start-NOW: no

# Goal
Music remix to length (Adobe Remix style): shorten or extend a song to an exact target duration (e.g. the video length) by cutting/looping at musically sensible points (bars/sections from the beat + structure analysis), with crossfades on beats, keeping intro/outro, preview of several candidates, manual nudge of cut points, one undo. Works in Quick montage ("fit music to video") and in the timeline. Offline parity tests, listening-free checks (beat continuity, no clicks at seams), help page, UIREVIEW.

## Manager notes (2026-11-14, owner decision 21:11)
Build ONLY the form in planning/legal/PATENT-CHECKLIST.md section E for this feature. UI name must be the neutral name in that table. Write the DSP yourself from the cited published methods (no copied code, no GPL/AGPL libs; Signalsmith Stretch MIT for stretching; a permissive FFT is fine with licence check). Analysis runs offline in a job, never on the RT audio thread; results cached encrypted for protected profiles. When done, append the method, sources+dates and source files to planning/legal/LAWYER-PACKET-music-analysis.md. Full npm test (+ test:native if native) before each commit.
