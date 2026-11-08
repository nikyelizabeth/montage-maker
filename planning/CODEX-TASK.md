# Task

Status: done
Model: sonnet
Id: UX-combined-fixture-real
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: planning/app/checks/ux-combined-fidelity-shot.mjs + its fixture builder, the Combined comp-takes panel CSS/placement
Must-not-touch: project data format, native/, export

## Why
Manager review 02:17 PT of planning/reports/fidelity/combined-fixture-app.png: 3444e2 reused the Video demo ("no source change"): no song, no stems, no section markers, so the unified timeline can't be compared to Combined.png. Also an unstyled "Guitar takes Â· Take 1 ... Use / Clear comp" list with raw bullets renders across the screen under the timeline.

## Checkpoints
1. Fixture per 3444e2's spec: 6-8 video clips with generated thumbnails, a song audio file + 3-4 music tracks/stems (Vox, Drums, Bass), section markers Intro / Verse 1 / Chorus 1 / Verse 2 / Chorus 2 at bar positions, a title clip, captions if supported, tempo 96 BPM A minor. Build it with the existing project/fixture helpers (no format change).
2. The comp-takes list ("<track> takes / Take N / Use / Clear comp") must use the shared panel + Button styling and live inside the Music lower panel / inspector, never as raw page content under the timeline. Hide it in Combined unless a take lane is selected.
3. Re-shoot, recompose planning/reports/fidelity/combined.png, typecheck, full npm test, build, git add -f planning files.

## Target change (owner 2026-11-08 02:20 PT)
Combined is now built to planning/designs/concept/CombinedV5.png (not Combined v2). Same layout plus: studio picker, Share, bottom status line, timeline hint chips, suggested-cut popover (only where features exist). Compare against CombinedV5.png.
