# UX-combined-fixture

Agent: Claude
Result: done

## What
The seeded Combined fixture already existed: `npm run fixture:demo -- --kind combined` writes "Demo Combined" with 8 generated video clips (gradient pictures + sine audio, so real thumbnails), a title and 3 captions (real TextScripts), voiceover / music bed / effects audio, a song with Kick / Snare / Bass / Guitar / Vox stems, a drum bus, a MIDI pad track, take lanes and markers Intro / Verse 1 / Chorus / Verse 2 / Outro. No source change was needed.
Added the harness `planning/app/checks/ux-combined-fidelity-shot.mjs`: generates the fixture in %TEMP%, opens it in Combined Studio (Advanced, 1440x900), checks the content and shoots.

## Evidence
- Harness: `PASS fixture content` (videoClips 8, tracks Drum Bus/Kick/Snare/Bass/Guitar/Vox/Prophet, 5 markers, texts Title/Captions), `PASS combined layout`, `PASS shot`.
- Shot: planning/reports/fidelity/combined-fixture-app.png; side-by-side (app left, board right): planning/reports/fidelity/combined.png.
- `npm run typecheck`: clean. `npm test`: tests 2865, pass 2864, fail 0. `npm run build`: ok.

## Not done / notes
- Layout regions still FAIL against the board (music lanes squashed under the video timeline, two overviews, library shows only video clips); other Combined tasks own those. The fixture's song markers are not yet drawn as a section ruler in the Combined view.
- FIDELITY-GATE.md: fixture line ticked; region lines unchanged.
