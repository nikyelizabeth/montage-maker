# MAINT-ffmpeg-9.0.2-verify
Agent: Claude
Result: partial

## Done (real output seen)
- `npm run ffmpeg:source`: first run FAILED (MSYS GNU tar read `C:\...` as host:path: "Cannot connect to C: resolve failed"). Fixed in scripts/ffmpeg/source-archive.mjs (use System32 bsdtar on Windows). Re-run OK: `montage-mirage-ffmpeg-9.0.2-corresponding-source.tar.gz`, sha256 5e776a48b31bce93757ba702fcb2875428bda501f13327060b08cd356dff2d06, 19 sources packed.
- `npm run ffmpeg:notices`: staged LICENSE-LGPL/GPL + NOTICE-FFmpeg into vendor/ffmpeg-public-safe.
- `npm run compliance:manifest`: PASS (private profile). Note it reads vendor/ffmpeg (196 encoders), i.e. the OLD binary, not artifacts/ffmpeg/bin.
- `npm run typecheck`: clean.
- Docs: DEPENDENCIES.md row, FFMPEG-COMPLIANCE.md pin line updated to 9.0.2. CODEC-LICENSING.md not edited (no version text found to change).

## Not done / failing
- `npm run ffmpeg:audit` FAIL: audits vendor/ffmpeg (old GPL binary, not the public-safe profile): disallowed encoders + --enable-gpl. Pre-existing, expected for a private GPL build.
- `npm run ffmpeg:release-gate` FAIL: checks dist/win-unpacked (stale packaged build, no public-safe profile; missing h264_mf/aac_mf). Needs `npm run build:ffmpeg -- --profile public-safe` owner run + repackage.
- `npm test`: ran once, exit code 1, but the tool truncated the output so I did not see the failure list or summary counts. Not claimed as pass. Earlier log notes ~10 failures outside this task.
- `npm run test:native`, `ffmpeg.exe -version` direct: not run (direct exe path denied in don't-ask mode).
- vendor/ffmpeg not updated to the 9.0.2 binary (copy refused for agents): owner/manager copy artifacts/ffmpeg/bin/* into vendor/ffmpeg if the app should use it.
- .asc signature: unverified (no offline key checked).

## Follow-up
Owner/manager: copy new binaries into vendor/ffmpeg, run public-safe build, re-run audit + release-gate, `npm test` with a visible summary, `npm run test:native`.
