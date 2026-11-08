# Task

Status: done
Model: sonnet
Id: UX-combined-v5-extras
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444e6-UX-combined-mixer-and-footer
Owns: Combined Studio bar, Combined timeline overlays, Combined status line + styles.css
Must-not-touch: native/, export pipeline, project data format

## Why
Owner 2026-11-08 02:20 PT: build Combined to CombinedV5.png instead of Combined v2. V5 = the v2 layout (done by 3444e2..e6) plus these extras. Finish all in this session; no follow-up file; read big files with Grep + offset/limit.

## Checkpoints
1. Studio bar: "â— Combined studio â–¾" studio/mode picker at the left (reuse the Home studio picker component), Share button (only if sharing exists, else MISSING + task id), pink "Export video".
2. Bottom status line as V5: "Saved Â· autosave on | Coverage NN% Â· N suggested cuts Â· audio and video in sync Â· BPM key | CPU Â· disk | Ctrl K commands Â· ? shortcuts" â€” only values the app really has.
3. Timeline hint chips (V5): section look chip on the sections ruler ("Chorus look: Coastline"), marker chips ("drop: ..."), "reuse chorus shot" â€” only for features that exist (markers, looks, clip reuse); others MISSING + task id.
4. "Preview suggested cut" popover (Preview / Accept (Tab)): only if suggested cuts exist; else MISSING with the task id that builds suggested cuts (look in planning/queue + roadmap; if none, write "no task yet").
5. Shot 1440x900 with the real fixture (3444e2b), recompose planning/reports/fidelity/combined.png (app left, CombinedV5.png right), gate, typecheck, full npm test, build, git add -f planning files.
