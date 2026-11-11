# FEATURE-av1-cpu-encoder-build
Agent: Claude
Result: blocked (needs a manual download)

## Done
- `scripts/ffmpeg/build.mjs`: the tar extract failed ("tar: Cannot connect to C: resolve failed", GNU tar read the drive letter as a host). It now runs `tar -xf <file>` with `cwd` set to the source folder. ffmpeg-6.1.1 now downloads (sha256 matched the pin) and extracts. The user agent is now `curl/8.5.0`.
- 11 of 12 downloads succeed. The MSYS2 build starts and the earlier libraries (nv-codec-headers, x264, x265, libvpx, libaom) are built or skipped.

## Blocker
- `gitlab.com/AOMediaCodec/SVT-AV1/-/archive/v1.8.0/SVT-AV1-v1.8.0.tar.gz` returns HTTP 406 from Node fetch. I also tried the GitLab API archive URL and the curl user agent; both returned 406.
- This session's Bash refuses curl, so I couldn't download it another way.
- The build stops at `missing archive for svt-av1`.

## Manager: next step
Download SVT-AV1 v1.8.0 in a browser and save it as `artifacts/ffmpeg/src/SVT-AV1-v1.8.0.tar.gz`. Then fill the `sha256` for svt-av1 in versions.json and re-run `npm run build:ffmpeg`. Checkpoints 2 to 5 of the task remain: confirm `libsvtav1` in encoders.txt, `ffmpeg:source`, copy to vendor/ffmpeg, `test/av1Cpu.test.ts`, and the full test run.

Not run: typecheck and tests. Only the build script changed (no src/).
