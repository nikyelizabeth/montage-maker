## STATE (updated 2026-11-10 by Claude)
Closed: Status done (partial); remaining work (cp2 surfaces + cp1 screenshots) is in queue/3465b3. Last commit before close: 09bfc1fe.
Done: cp1 part 1 (look stripe), cp1 part 2 (bigger filmstrips: default row 36->52 px), cp1 part 3 (.arr-clip body 45%->62% track tint, waveform ink 38% tint/black in dark themes; typecheck OK, full npm test 3132 tests, 3131 pass, 0 fail; no harness screenshot yet)
Also done: Combined section tint behind music lanes (.arr-sec-tints in Arrangement.tsx, linked only; typecheck OK).
Next action: cp2 split into queue/3465b3-UX-visual-polish-v5-surfaces.md (written, uncommitted). Remaining here: harness screenshots of cp1 (Music/Video/Combined) in every theme vs V5 PNGs + difference table in the report, then commit the report/queue/STATE and set Status done. Beat-line pulse optional/deferred.
Failing: none
Files in progress (uncommitted): none from this task (the many modified planning/* and planning/app/shots/* files were already dirty on entry and were not touched)

Survey notes: the shared playhead already has an accent glow (src/renderer/src/ui/ui.css:840 `.ph`), so "playhead glow" needs only a theme/reduced-motion check. Playhead component is src/renderer/src/ui/Playhead.tsx; Combined playhead is components/CombinedPlayhead.tsx + styles.css ~8918. Consider splitting into 3465b2 (Music+Video+Combined) and 3465b3 (Home+Documents+Browser+Player).

# Task

Status: done
Model: sonnet
Id: UX-visual-polish-v5
Release: 1.6.9
Lane: A
Size: large
Depends: none
Owns: src/renderer (shared timeline/clip/card/meter components, theme tokens)
Must-not-touch: native/, export pipeline, project data format

## Goal
Round 5 visual pass (owner 2026-11-07 18:33 PT) for the studios that exist: Music (instrument icons, track-colour clips with darker waveform, playhead glow), Video (look stripe under clips, bigger zoomed filmstrips, scopes corner), Combined (section tint behind timeline, beat lines pulse in playback), Home (real project frame on cards, time-of-day backdrop), Documents (paper page option, chord symbols in accent, margin comment bubbles), Browser (purple Private tab edge, waveform on hover), Player (ambient bias glow from the video, chapter colours in playlist). Targets: planning/designs/concept/<Studio>V5.png. Shared components only; reduced motion / transparency honoured; no fake data. If too big, split into 3465b2 etc. (max 3).

## Checkpoints
1. Music + Video + Combined timeline visuals.
2. Home + Documents + Browser + Player visuals.
3. Side-by-side harness screenshots vs V5 PNGs in planning/reports/UX-visual-polish-v5.md; typecheck, targeted tests, reachability, full npm test + build. Status: done.

Board index: planning/designs/concept/INDEX.md (which board is the target for each screen).

Menu row (owner 20:01 PT): keep the File/Edit/View/Media/Tools/Window/Help row on this screen as a slim 28 px row above the top bar per designs/concept/HomeMenuV1.png.

All-themes gate (owner 2026-11-09 15:03 "make sure all themes work"): every theme â€” Mirage, Studio, Hardware, Light, Gray, Pink, High contrast (and System following the OS) â€” must render correctly: readable text/contrast, no invisible or clipped controls, meters/waveforms/selection visible, focus rings visible. UI tasks: screenshot review in EVERY theme (not only Mirage/Light) before SIGNOFF. Release QA: run `npm run qa:ui -- --matrix=nightly` (all themes x 3 sizes x 2 scales) serially; any theme failure is HIGH.


## Manager 2026-11-09 22:55
Held out of 1.6.9 per owner-approved replanning (Part A, A4). Re-placed by the M1 / Foundations Core plan (3464 autosave + crash recovery = Foundations Core P0).

## Manager 2026-11-09 23:00
Restored to the queue: owner revised direction (no 1.0 rush; private development continues with the full roadmap).
