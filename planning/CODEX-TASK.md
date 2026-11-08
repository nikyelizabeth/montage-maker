## STATE (updated 2026-11-08 by claude)
Last commit: see git log (UX-video-preview-size)
Done: CP1 CP2 CP3 CP4
Next action: none, task done; manager sign-off in FIDELITY-GATE pending
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-video-preview-size
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: AdvancedView.tsx layout, preview toolbar layout, mixer drawer CSS, keyframe lane default
Must-not-touch: timeline data model, native/, export, project format

## Why
Manager review 00:50 PT of planning/reports/fidelity/video-advanced.png: timeline height, one-row toolbar and filmstrip row now match VideoEditor.png. Last gaps are proportions. Finish all in this session; no follow-up file.

## Checkpoints
1. Preview: at 1440x900 with the drawer open the preview frame must be about 46% of window width x 30% height ("Fit" ~30-35%, today 7%). Do it by: moving "T+ / + Add panel / Draw panel" into a small floating toolbar over the preview's top-left (or into the preview header row next to Split/Blade), putting transport + counter + Half/Proxy/zoom in ONE row under the preview, and removing the "Media / Music / Final video" footer labels (move to tooltip / More).
2. Mixer drawer compact like the board: card height ~56 px (name + dB + M/S on one line, fader + meter on the second), drawer total <= 92 px incl. its bar.
3. Keyframe lane ("Keyframes Â· clip") collapsed by default to a 16 px header; it expands when the clip has keyframes or the user opens it (remember choice).
4. Shot + recompose video-advanced.png, gate checklist, typecheck, full npm test, build; git add -f planning files.
