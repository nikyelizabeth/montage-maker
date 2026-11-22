# MC-switch-harness
Agent: Claude
Result: done

## What
New in-app check `planning/app/checks/mc-switch-ui.mjs`. It builds a project in a temp folder (never the shared fixture), patches in one multicam group (angles Wide = clip01, Close = clip02 with offset 0.5) and a host clip with `multicamRef`, saves it and reopens it. No product code changed: the check found no defect.

## Run (verbatim, `planning/hw.ps1 check planning/app/checks/mc-switch-ui.mjs 1366x768`)
```
PASS patched group + host clip saved
PASS switch bar visible with one button per angle {"bar":true,"buttons":["Wide","Close"],"pressed":["true","false"],"name":"Show","audio":"Reference audio"}
PASS shot bar
PASS click angle 2: lane expanded and plays angle 2 (src h1m0 -> h1m0-cam2, in 0.5, audioFrom {"sourceId":"h1m0","in":0})
PASS Ctrl+Z restores the previous lane
PASS redo brings angle 2 back
PASS switch survived save + reopen (switches [{"id":"s1","at":0,"angleId":"a2"}], lane plays h1m0-cam2)
PASS audio mode toggle flips the label ("Reference audio" -> "Audio follows video")
PASS reference mode: picture on angle 2 keeps sound from the reference (audioFrom set); follow mode: none
PASS shots saved
mc-switch-ui ok
```
Shots: `planning/app/shots/mc-switch-bar-1366x768.png`, `mc-switch-angle2-1366x768.png`, `mc-switch-audio-1366x768.png`. I read the angle-2 shot: the bar sits above the timeline toolbar, "Close" pressed, "Reference audio" button on the right, clean at 1366x768.

## Not run
The unit tests listed in the task (`test/multicam-*.test.ts`, `multicamParity`) were not re-run: no source file changed this session; they passed in the earlier MC-switch-export commits. Typecheck not re-run for the same reason.

## Follow-ups / deviations
None. Group/host-clip creation UI stays with MC-sync.
