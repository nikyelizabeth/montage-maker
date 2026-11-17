# R12b-cd-ddp-mastering — CD master: album sequencing, Red Book checks, BIN/CUE/PQ/MD5, verifier
Agent: claude-opus
Result: done (licence-free path; DDP 2.0 writer deferred — owner licence decision)

## What and why
The task asks for CD/DDP mastering export on the licence-free path only. The original proposal (replan/.../3615b) required a licence check of the DDP 2.0 specification first and, if writing DDP needs a licence or purchase, a DEFERRED-FEATURES row and WAV/BIN+CUE+PQ only. The DDP specification is distributed by its owner under a licence and it is not confirmed that a proprietary writer needs no licence/fee; agents do not decide licences (CURRENT-RULES 7.4), so I took the safe option: built everything licence-free and deferred only the DDP folder writer.

Touched modules: core (src/shared/music/cdMaster.ts, new, pure), services (src/main/ddpCdImage.ts, new, Node I/O only). No renderer, IPC, native, project-format or audio-engine change; no RT path.

- `src/shared/music/cdMaster.ts` — model `CdAlbum`/`CdTrack` (title, performer, songwriter, ISRC, UPC/EAN, gap, crossfade, hidden pregap audio); `layoutCdAlbum` in samples at 44.1 kHz with every INDEX on a 588-sample CD frame: track 1 pregap >= 2 s (raised for hidden audio), gaps (<= 10 s, INDEX 00), crossfades (<= 10 s, never three tracks at once, never longer than the incoming track, mark rounded to the frame before); `cdImageSegments` (silence / audio / crossfade segments covering the programme exactly); `mixCrossfade` (equal-gain linear, clamped); `checkRedBook` (1..99 tracks, >= 4 s, <= 79:57:74 error + > 74 min warning, ISRC form + duplicates, UPC/EAN check digit, CD-Text <= 80 chars + Latin-1 warning, 44.1/16/stereo sources); `cueSheet` (CATALOG, TITLE/PERFORMER/SONGWRITER, ISRC, INDEX 00/01; BINARY or WAVE), `pqSheet`, `parseCueSheet`, MSF helpers, `normalizeUpc`. Reuses `ISRC_PATTERN` from audioRender.
- `src/main/ddpCdImage.ts` — `readCdSourceWav`, `writeCdImage` (refuses on any error-level issue and writes nothing; streams the BIN in 64-frame chunks to `.part`, renames when complete; MD5 computed while writing; writes CUE, PQ sheet, md5sum list), `verifyCdImage` (BIN beside the CUE only — FILE names with a path are refused; whole sectors; marks ordered; tracks >= 4 s; MD5 list). Sources must already be 16-bit 44.1 kHz (render with TPDF dither via the existing Mix export); nothing is resampled or requantised here.

## Commits
- cp1 `1.6.12 mix: R12b-cd-ddp-mastering cp1: CD master model ...` (model, writer, verifier, tests, MAP, DEFERRED row)
- cp2 final commit: help page + COVERAGE + offline help + report/log/task done

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/ddpCdImage.test.ts`: tests 9, pass 9, fail 0 (frame math + UPC; layout gaps/crossfades/frame alignment + segment coverage; three-track/short-track crossfade bounds + hidden pregap; Red Book codes; CUE/PQ + CUE read-back; crossfade mix; real WAV fixtures -> BIN sample-exact at every mark, crossfade midpoint ~500 between -2000 and 3000, MD5 file = md5(BIN), verifier ok, one flipped byte -> "Album.bin does not match its checksum."; hidden pregap; refusals write nothing + verifier refuses `..\other.bin`).
- `npm run typecheck`: clean.
- Full `npm test` + `npm run build`: see "Final checks" below.

## Final checks
- Full `npm test` (once, before the last commit): `ℹ tests 5599 / ℹ pass 5591 / ℹ fail 0 / ℹ skipped 8`, exit code 0.
- `npm run build`: electron-vite build ok (main, preload, renderer built; only the existing INEFFECTIVE_DYNAMIC_IMPORT warnings).
- `npm run docs:map`: regenerated (2432 inventoried files). `npm run help:offline:gen`: 121 pages.

## UI self-review
No UI in this task (Owns has no renderer paths). The mastering dialog belongs to the queued R12b-burn-audio-cd task, which must run `checkRedBook` live, show issues inline, and call `writeCdImage`/`verifyCdImage` through a validated IPC handler (a new IPC surface: it must state units/ranges and apply the protected-project export rule used by Mix export — a protected project's CD master would be plaintext PCM, so the dialog must refuse or ask like other plaintext exports do).

## Help
docs/help/music/cd-master.md (banner: not in the menus yet; Red Book table; output files; limits: no DDP, no CD-Text binary, Windows only). COVERAGE row; offline help regenerated (121 pages). No screenshots: no UI exists yet (they come with the dialog task). Not linked from docs/help/README.md until a menu entry exists.

## Decisions
- DDP 2.0 writer deferred: planning/roadmap/DEFERRED-FEATURES.md row 2026-11-16 (owner/legal: confirm the specification's terms). The layout/segments are format-neutral so a DDP writer only adds the DDPID/DDPMS/PQDESCR files.
- BIN byte order little-endian with CUE `BINARY` (the common reading of BINARY for audio).
- Crossfade mark rounds to the frame BEFORE the requested start (fade up to 1/75 s longer) so the mark never lands after the incoming track's first sample.
- Sources outside 44.1/16/stereo are refused, not converted (conversion + dither stay in the existing render path).

## Notes
- planning/roadmap/DEFERRED-FEATURES.md carried an uncommitted edit of the DAW-D3 row from someone else in the working copy; it went into cp1 unchanged.
- No new automation command ids; no exposed-commands change.

## Follow-ups
- Already queued: planning/queue/3714c-R12b-burn-audio-cd.md (Depends on this task) — it owns the mastering dialog + IMAPI2 burn; the model/writer here is its input. No new task file written.
- Owner: DDP licence decision (DEFERRED row).
