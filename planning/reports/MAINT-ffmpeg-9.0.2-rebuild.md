# MAINT-ffmpeg-9.0.2-rebuild
Agent: Claude
Result: partial

## What was done (checkpoint 1)
- Verified sha256 of the four manager-downloaded archives in artifacts/ffmpeg/src (sha256sum output matched DOWNLOADED-2026-11-14.txt exactly):
  - ffmpeg-9.0.2.tar.xz 8c3850283eb25fa026482078a04051e0be17347b09ef81a0849bec15a96e002e
  - libvpx-1.17.0.tar.gz 1020f184046187baa2985dbde38e0691f49c44088bca7a1842b0236c6081dc0a
  - SVT-AV1-4.3.0.tar.gz 687da7bc19b7f1bc8a18325d4ce2a468ecb41e3e59a807a5bd3393c537c95363
  - zimg-release-3.0.6.tar.gz be89390f13a5c9b2388ce0f44a5e89364a20c1c57ce46d382b1fcc3967057577
- scripts/ffmpeg/versions.json: ffmpeg 6.1.1 -> 9.0.2 (tag n9.0.2), libvpx 1.14.1 -> 1.17.0, svt-av1 1.8.0 -> 4.3.0 (URL now github.com/AOMediaCodec/SVT-AV1, GitLab repo archived), zimg 3.0.5 -> 3.0.6. All sha256 pinned. Licences unchanged (BSD-3 / BSD-3-Clause-Clear+AOM patent / WTFPL / GPLv3 build).
- `npm run ffmpeg:audit` runs with no pin error. It still fails on the existing vendor binary (`--enable-gpl, --enable-libx264, --enable-libx265` against the public-safe profile): pre-existing, unrelated to pins.
- FFmpeg .asc signature: **unverified** (release key not available offline).

## Not done
- Checkpoint 2 (written pin-compatibility list): not verified against the 9.0.2 configure (archive not extracted here). Likely needs checking first: nv-codec-headers 12.1.14.0 vs the minimum FFmpeg 9.0.2 requires (probably needs a bump; unverified), SVT-AV1 4.x wrapper support, removed configure flags (`--enable-libvpl`, `--enable-amf`).
- Checkpoints 3-6: full MSYS2 rebuild not attempted this session. Command: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1` wrapping `npm run build:ffmpeg` (expected well over an hour for x265/SVT-AV1/libaom), then `npm run ffmpeg:source`, `npm run compliance:manifest`, full tests.
- Cache filename gotcha: build.mjs caches by URL basename, so the downloaded files must be named `v1.17.0.tar.gz`, `v4.3.0.tar.gz`, `release-3.0.6.tar.gz` (ffmpeg name is already right). `cp` was refused in this session (Bash policy), so those three copies are not made; without them build.mjs will try to download (hash-checked). Manager: copy them or let the build download.
- Docs (FFMPEG-COMPLIANCE, CODEC-LICENSING, DEPENDENCIES) deliberately NOT updated to 9.0.2: they describe the built binary, which is still 6.1.1.

## Commit
Pin bump only, no build; tests not run (JSON-only change; audit parses it).
