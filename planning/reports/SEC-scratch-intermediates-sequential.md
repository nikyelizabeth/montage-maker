# SEC-scratch-intermediates-sequential

Agent: Claude
Result: partial (cp1 done: inventory table; cp2-cp3 in queue/3706f, no code changed)

## cp1: every `privateJobDir` intermediate (read from source, no code changed)

Callers of `privateJobDir()`: `jobs.ts:1592` (export, `runRender`), `estimate.ts:549` (sample renders), `extract.ts:1182` (download whose final file goes to a protected folder). All three give the same restricted plain folder `staging/jobs/job-<id>`; render/sample jobs feed it through `renderDirs()` (`privateRender.ts`) as `cache` and `work`.

| # | Intermediate | Where made | Container / codec | Reader | Verdict for sealed scratch |
|---|---|---|---|---|---|
| 1 | Clip and transition segments, background pieces, joined backgrounds, lane files, concat chunks | `render.ts:332,355,1618,2065,2141`, `concatCopy` 506-521 | `segmentExt()`: `.mp4` (x264, private build) or `.mov` (FFV1, public-safe); 1/90000 track timescale | Next FFmpeg stages via concat demuxer lists (`-f concat -safe 0`), overlay/composite filters, `-ss` seeks; also looked up by file name in `dirs.cache` (`readdir`, `existsSync`) | **Not yet.** Needs a measured answer first: does fragmented MOV/MP4 (`frag_keyframe+empty_moov`) keep the 1/90000 timescale and frame-exact concat/overlay? (`segmentContainer.test.ts` says MKV does not: duplicated frames.) Concat lists with `mmenc:` URLs also need `-protocol_whitelist` and a registry lease per file. Design + parity test required. |
| 2 | Scene composites | `render.ts:666` `compositeExt`, 2478 | `.mov` (prores/jpeg2000), `.mkv` (vp9), else `.mp4`; timescale 90000 except mkv | scene join `concatCopy(files, joined)` (2559) and final mux (2278, 2635) | Same as 1 (mkv case already sequential-safe). |
| 3 | Per-track audio | `render.ts:547` `track_i.wav` | PCM WAV | `concat` + `-af` mix (565) | Fits NUT/MKV (PCM). Candidate for cp2 once reader side exists. Preview/export parity: WAV to NUT keeps samples exactly. |
| 4 | JPEG 2000 master intermediate | `render.ts:1718` `j2k-intermediate.mov`; `jpeg2000Export.ts` | FFV1 in `.mov`, classic (seeks back) | `jpeg2000Export` (one FFmpeg read, plus LUT files in `j2k-lut`) | Single reader, FFV1 fits NUT/MKV: best first candidate. SECURITY.md already says "A JPEG 2000 master is not sealed yet". |
| 5 | Panel streams, text images, sound pieces | `render.ts` work dir (`dirs.work()` 1611, 1895, 2109) | PNG / raw / WAV, per-stage | The stage that made them | Per-item check needed during cp2; not listed individually in the source without a full read of the 2,800-line file. |
| 6 | Animated WebP conversion | `animatedWebp.ts:55-87`, `webpConvertArgs` (`encoderArgs.ts:137`) | `.mov` PNG/RGBA (alpha or public-safe) or `.mp4` x264 `+faststart` | every FFmpeg/ffprobe read of the `.webp` (`localFile`/`localArgs`) | Read is random access and repeated (probe + decode), PNG-in-MOV needs a duration: same defect as alpha preview WebM (measured in the previous task). Likely a documented exception. |
| 7 | Extraction/download staging | `extract.ts:1182` | the final downloaded file (`<n>.part`) | moved/sealed into the protected folder afterwards | Not an intermediate: it is the final plain file before it is sealed. Download writer, out of scope here. |
| 8 | Sample renders (estimate) | `estimate.ts:549` | same as 1-5 through `sampleBatch` | same as 1-5 | Follows 1-5. |

Plain intermediates stay on `privateJobDir` today; none of them uses scratch (grep: `openScratch`, `scratchPath`, `scratchWriter` have no caller in `src` except `scratch.ts`).

## Why cp2/cp3 are not done here
- Scratch has no production caller yet, so cp2 needs a reader side first: segment/composite files are consumed by concat lists, overlay filters and name-based cache lookups spread over `render.ts` (2,800+ lines). Moving even one needs a registry lease per file, a `mmenc:` input rewrite, a changed container whose frame timing is proven equal, and a marker-scan test. That is a design step (senior-engineer review, per CLAUDE.md for new protected-media/staging architecture), not a safe edit at the end of a session.
- Unmeasured: whether fragmented MOV/MP4 keeps frame-exact timing. Guessing would risk preview/export parity.
- No claim made that anything is sealed; SECURITY.md is unchanged and still correct.

## Tests
None run (no code or tests changed).

## Follow-up
`planning/queue/3706f-SEC-scratch-intermediates-sequential-design.md`.

## Update 2026-11-20 (Agent: Claude)
Result: done. Stale re-promotion closed. cp2 was delivered by 3706f, 3706g, 3706h, 3706hb and sealed-segments cp3/cp3b (in-app 9/9). cp3: animated WebP conversion is a documented exception in docs/SECURITY.md; remaining `privateJobDir` callers (estimate.ts, extract.ts, jobs.ts) are those exceptions. No code changed, no tests run.

## Codex decision
Safest option: write the inventory and a measured-first plan rather than move segment containers unmeasured; keep plaintext restricted folder as documented.
