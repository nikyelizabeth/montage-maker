## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) report + follow-ups; cp4a = b0d15197b, cp3 = d36f7e817, cp2 = f30abd6ef, cp1 = ab283f311
Done: deps met; cp1 (fitToLength.ts, 10 tests); cp2 (fitToLengthApply.ts fitPlanCommand/fitInputForRange, 3 tests); cp3 (montage MusicClip.crossfadeShape 'equalPower', Fade.curve 'qsin' in fadeGain + audioEvents, fadeFilter moved to shared/montage/audio.ts with :curve=qsin, fitMontagePieces; test/fitToLengthMontage.test.ts 4/4 incl. real vendor FFmpeg afade parity < 1e-4)
cp4a (shared fitToLengthRequest.ts validate/plan; MusicAnalyser.fit (detect if needed, decode for bar levels, nothing stored/written); IPC library:musicFit + preload musicFit + renderer store fitMusic; test/fitToLengthRequest.test.ts 3/3)
Lawyer packet entry appended; report planning/reports/R14-music-remix-to-length.md; follow-ups queued: planning/queue/0200a6b-R14-fit-to-length-ui.md (cp4b UI + cp5 help) and planning/queue/0200a6b1-UIREVIEW-R14-fit-to-length-ui.md
Next action: none in this task (Result: partial, remainder in 0200a6b)
Failing: none
Files in progress (uncommitted): none

## Checkpoints (set by claude-opus 2026-11-18; the task text had none)
1. Pure planner `fitToLength` (phrase-locked rules of PATENT-CHECKLIST E), `planClips`, `nudgeSeam`, reference `renderFit`. Done when test/fitToLength.test.ts passes: exact length, same-chord + level rule, pins, intro/outro kept, beat continuity, no seam clicks (with hard-cut control), loops, endings, nudge, render = clips × engine fade curve.
2. Music Studio timeline apply: plan -> clips (equalPower fades) replacing one clip in ONE undo step. Done when a model test shows the clips, one undo restores the original, and the graph/offline render of the clips equals `renderFit`.
3. Quick montage "fit music to video": plan -> montage music pieces with an equal-power crossfade shape, preview + export parity. Done when audioEvents/export filter tests show the curve and lengths.
4. Job + UI: analysis-backed plan in the music worker (never RT), dialog "Fit to length" with 3-4 variations, preview, pin regions, nudge, apply (one undo); Ctrl K command. Done when component test + harness check pass in all themes.
5. Help page + offline help + lawyer packet entry; report; UIREVIEW queue file.

# Task
Status: done
Output: ab283f311, f30abd6ef, d36f7e817, b0d15197b (+ report commit)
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


## Runner automatic check FAILED (2026-11-18T00:17:42)
After commit(s) dbff8ca..2590c7a: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-001720.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner automatic check FAILED (2026-11-18T00:19:24)
After commit(s) 2590c7a..c1293a1: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-001840.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner automatic check FAILED (2026-11-18T00:20:31)
After commit(s) c1293a1..0440561: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-002022.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner automatic check FAILED (2026-11-18T00:21:11)
After commit(s) 0440561..0b77f95: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-002106.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner automatic check FAILED (2026-11-18T00:22:01)
After commit(s) 0b77f95..000c731: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-002155.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner 2026-11-18T00:22:34: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

