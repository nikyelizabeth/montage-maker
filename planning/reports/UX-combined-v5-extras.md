# UX-combined-v5-extras
Agent: Claude
Result: done

## What
- Studio bar (Header.tsx): in Combined the studio switch is the "● Combined studio ▾" menu (the shared studio Menu used on Home/Video/Music), and a pink primary "Export video" button sits at the right of the page tabs.
- Share: no sharing feature exists in the app, so no button. MISSING, no task yet.
- Status line: Saved · autosave on, CPU, Disk and the Ctrl K / ? hints already exist in the shared StatusStrip. Coverage %, suggested cuts, "audio and video in sync" and BPM/key have no backing values in App state: MISSING (no task yet), not shown.
- Timeline chips: markers and named sections (Intro, Verse 1, Chorus...) already draw on the ruler. Section "look" chip: sections carry no look, MISSING (no task yet). "drop:" marker chips: markers exist but have no kind field, so none added. "reuse chorus shot": no clip-reuse feature, MISSING (no task yet).
- "Preview suggested cut" popover: no suggested cuts exist, MISSING (no task yet).

## Checks
- npm run typecheck: ok
- npm test: pass 2867, fail 0
- npm run build: ok
- Harness: ux-combined-fidelity-shot.mjs, all PASS. Shot planning/reports/fidelity/combined-fixture-app.png, side-by-side planning/reports/fidelity/combined.png (app left, CombinedV5 right).

## Not done
- Share, coverage/suggested cuts/sync/BPM status values, section look chip, marker kind chips, clip reuse chip, suggested-cut popover: all depend on features that do not exist yet.
