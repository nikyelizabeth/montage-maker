# VERIFY-av1-cpu-real-encode

Agent: Claude
Result: partial (items 1 and 4 verified from build records, not by a direct command; see Deviations)

## What
Extended `test/av1Cpu.test.ts` so the real-encode case runs against the self-built FFmpeg (libsvtav1 present, so nothing is skipped). No encoder code changed; no real encode failed.

New/changed tests:
- `pickAv1CpuEncoder`: SVT-AV1 first; libaom when the mocked encoder list lacks libsvtav1; null when neither; null (not probed) prefers SVT-AV1.
- Real encode, MP4 and WebM: 3 s of `planning/spikes/tm/videos/clip01.mp4` scaled to 1280x720, libsvtav1 preset 8 / CRF 32. Checks: exit 0, ffprobe codec `av1`, width 1280, duration within 0.1 s of 3, and `-v error ... -f null -` decodes with exit 0 and no stderr output.
- Real encode, libaom fallback: encoder list reported as lacking libsvtav1 -> `pickAv1CpuEncoder` returns libaom-av1, `formatEncodeArgs` uses `-c:v libaom-av1`, the output decodes fully.

## Test output (verbatim)
```
AV1 CPU encode .mp4: 3 s 1280x720 in 1122 ms
✔ real encode: 3 s 1280x720 clip -> AV1 (libsvtav1 preset 8, CRF 32) in .mp4, probes as av1 and decodes fully (1773ms)
AV1 CPU encode .webm: 3 s 1280x720 in 1128 ms
✔ real encode: ... in .webm, probes as av1 and decodes fully (1782ms)
AV1 libaom encode: 1 s 640x360 in 1849 ms
✔ real encode: libaom fallback ... (1968ms)
ℹ tests 9  ℹ pass 9  ℹ fail 0  ℹ skipped 0
```
Full suite: `npm run typecheck` clean; `npm test`: tests 3678, pass 3675, fail 0, skipped 3.

## Timing (CPU only, this PC)
- SVT-AV1 preset 8, CRF 32, 1280x720, 3 s: 1.12 s (MP4), 1.13 s (WebM), about 2.7x faster than real time, 4 threads.
- libaom (cpu-used 6), 640x360, 1 s: 1.85 s (slower than real time even at a quarter of the pixels; fallback only).

## Item 1: encoder list
The encode tests run only when `ffmpeg -encoders` matches `libsvtav1`, and none were skipped, so libsvtav1 is in the build. `planning/FFMPEG-BUILD-RESULT.md` (22:37) records build 0, source archive 0, libsvtav1 True. libaom-av1 is also present (the libaom test ran, not skipped). The `-version` line was NOT captured: running `vendor/ffmpeg/ffmpeg.exe` directly is refused in unattended sessions.

## Item 4: source archive and compliance
- `artifacts/ffmpeg/source/montage-mirage-ffmpeg-6.1.1-corresponding-source.tar.gz` (sha256 76889278...a739, 12 sources packed). Its staging folder's `MANIFEST.txt` lists `sources/SVT-AV1-v1.8.0.tar.gz` with sha256 `5be046ef...f56`, identical to the pin in `scripts/ffmpeg/versions.json`; libaom-3.8.2 is listed too.
- The upstream SVT-AV1 tarball carries its own LICENSE and PATENTS files; I did not unpack it.
- `docs/legal/FFMPEG-COMPLIANCE.md` line 20 lists libsvtav1: SVT-AV1 1.8.0, BSD-3-Clause-Clear + AOMedia Patent License 1.0; line 21 libaom (BSD-2-Clause + AOM patent licence). `docs/DEPENDENCIES.md` line 38 records it.

## Deviations / follow-ups
- Items 1 and 4 were checked from build records and the staging folder, not by listing the final tar.gz (no tar/ffmpeg commands allowed here). The staging folder is what `source-archive.mjs` tars, but I did not prove the tar matches it byte for byte. A one-off `tar -tzf` by the manager would close this.
- `scripts/ffmpeg/compliance-manifest.ts` has no SVT-AV1 reference by name; it appears to read `versions.json` generically. Not verified further.
- No changes to versions.json or docs were needed.
