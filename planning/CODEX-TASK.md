## STATE (updated 2026-11-07 by claude)
Last commit: 86ef2910 1.6.8 UX: Home recents store studio kind + last-opened time (CP3 commit follows)
Done: CP1, CP2, CP3
Next action: none (task done; manager re-review of Home fidelity)
Failing: none (npm test 2842 pass / 0 fail / 2843; typecheck + build ok)
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-home-recent-meta-and-kind
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: recents store/entry (renderer + main recents list only), HubView recent card
Must-not-touch: project file format, native/, export

## Goal
Manager review 21:22 PT of planning/reports/fidelity/home.png + home-fidelity-continue.png: Home now matches HomeV2 except two things.
1. Under each recent card title the mockup shows "<Kind> Â· <time ago>" (e.g. "Music Â· 2 h ago", "Combined Â· Yesterday"). The app shows only the title.
2. Every card badge says "Video" because the recents entry has no kind. Store the workspace mode (music / combined / video) in the recents entry when a project is saved or opened (the app already knows the active mode); old entries without it fall back to "Video". No change to the project file format.

## Checkpoints
1. Recents entry gets an optional `kind` field written on save/open; unit test for old entries (no kind -> video).
2. Card meta line "<Kind> Â· <relative time>" (Inter 400 11 px, #7E8494) using the existing last-opened timestamp; badge colour per kind (Music pink, Combined purple, Video blue).
3. Fixture: give the demo recents mixed kinds (Music, Combined, Video) so the shot shows all three; re-shoot, recompose planning/reports/fidelity/home.png, update checklist; typecheck, npm test, build.
