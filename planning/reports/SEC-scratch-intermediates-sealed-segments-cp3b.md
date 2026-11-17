# SEC-scratch-intermediates-sealed-segments-cp3b
Agent: Claude
Result: partial

## What / why
Protected exports no longer leave plain segment, transition or lane files on disk (design NO-PLAINTEXT-ON-DISK 3.3).
- cp1: lanes of sealed segments are joined with the concat filter into sealed FFV1 (`sealedConcatFilter`); decoded frames equal the plain copy-join for 3 and 60 segments (laneSealedJoin 2/2).
- cp2: every clip segment and transition of a protected export is a per-run sealed scratch `s-*` file, joined into sealed lanes. Whole-run fallback to the cp1 behaviour (plain restricted segments + sealed copy-join lane) for lanes over 100 segments, non-mov/mp4 containers, piped stills (HEIC/EXIF) and masked transitions.
- cp3 decision: scene composites and background pieces stay plain restricted files and are listed as exceptions in docs/SECURITY.md. Composites are lossy final-format files joined by a stream-copy that cannot read `mmenc:` inputs, and a filter join would re-encode (not frame-equal). Background pieces are read by compose as a plain `-i`.

## Tests (real output)
- `npm run typecheck`: clean.
- Full `npm test`: tests 5758, pass 5748, fail 0, cancelled 0, skipped 10.
- `npm run build`: ok.
- Earlier checkpoints: laneSealedJoin 2/2, laneSealed 5/5.

## Not verified
- In-app check `planning/app/checks/sec-sealed-j2k-intermediate.mjs` (updated to assert no plain `lane_*` file and only job-cache plain files) was NOT run: `planning/hw.ps1 check` was denied in don't-ask mode. A real protected export with sealed segments has not been exercised end to end.

## Follow-ups
- Run `planning/hw.ps1 check planning/app/checks/sec-sealed-j2k-intermediate.mjs` once with permission, fix anything it shows.
- Optional later: seal bg pieces via a `scratchFfmpegTransform` input in composeArgs.

## Manager: delete
none
