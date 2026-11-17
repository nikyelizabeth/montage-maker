# SEC-scratch-intermediates-sealed-segments-cp3b
Agent: cursor
Result: done

## What / why
Protected exports no longer leave plain segment, transition or lane files on disk (design NO-PLAINTEXT-ON-DISK 3.3).
- cp1: lanes of sealed segments are joined with the concat filter into sealed FFV1 (`sealedConcatFilter`); decoded frames equal the plain copy-join for 3 and 60 segments (laneSealedJoin 2/2).
- cp2: every clip segment and transition of a protected export is a per-run sealed scratch `s-*` file, joined into sealed lanes. Whole-run fallback to the cp1 behaviour (plain restricted segments + sealed copy-join lane) for lanes over 100 segments, non-mov/mp4 containers, piped stills (HEIC/EXIF) and masked transitions.
- cp3 decision: scene composites and background pieces stay plain restricted files and are listed as exceptions in docs/SECURITY.md. Composites are lossy final-format files joined by a stream-copy that cannot read `mmenc:` inputs, and a filter join would re-encode (not frame-equal). Background pieces are read by compose as a plain `-i`.

## Tests (real output)
- `npm run typecheck`: clean (Claude).
- Full `npm test`: tests 5758, pass 5748, fail 0, cancelled 0, skipped 10 (Claude).
- `npm run build`: ok (Claude).
- Earlier checkpoints: laneSealedJoin 2/2, laneSealed 5/5.
- In-app check (this session, cursor):
  ```
  PASS a protected folder exists
  PASS the protected clip was made
  PASS the protected folder lists the clip with a protected source
  PASS J2K export job accepted
  PASS J2K export finished
  PASS sealed scratch/staging files were written during the run {"sealedSeen":108,...}
  PASS the J2K intermediate was never a plain file ... []
  PASS no plain lane_* file (lanes are sealed) []
  PASS every other plain video file is a background piece/composite in the restricted job cache []
  plain files seen (cp3 scope): []
  9/9 passed
  ```
  Command: `$env:MM_TEST_WINDOW_MODE='desktop'; powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/sec-sealed-j2k-intermediate.mjs`
  Shot: `planning/app/shots/sec-sealed-j2k-intermediate.png`

## Follow-ups
- Optional later: seal bg pieces via a `scratchFfmpegTransform` input in composeArgs (SECURITY.md already lists them as a plain-file exception).

## Manager: delete
none
