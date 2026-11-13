# PQ5-macos-ffmpeg-and-first-ci-run
Agent: Claude
Result: partial

## Done (checkpoints 1, 2)
- `scripts/ffmpeg/profiles.mjs`: `configureFlagsFor(profile, 'mac')` drops Windows-only flags and NVIDIA flags (ffnvcodec/nvenc/nvdec/cuvid), adds `--enable-videotoolbox --enable-audiotoolbox` before `--extra-version=montage-mirage`. Win and linux output unchanged.
- `scripts/ffmpeg/mac-build.sh` (modelled on linux-build.sh; native per arch, output `vendor/ffmpeg-mac`, fails unless version string contains `montage-mirage`).
- `test/linuxPackaging.test.ts`: new mac flags test. `node --import ./test/ts-hooks.mjs --test test/linuxPackaging.test.ts`: 12 pass, 0 fail. `npm run typecheck`: clean.
- docs/CODEC-LICENSING.md lists the macOS build; docs/MACOS-BETA.md documents the build script and that the existing corresponding-source archive covers it (same pinned archives).

## Not done (needs a Mac / owner)
- Checkpoints 3-5: first `macos` CI run (needs owner: MAC_CI_ENABLED=true + macOS minutes), Keychain safeStorage check, CoreAudio build. Follow-up: planning/queue/3592c-PQ5-macos-first-ci-run.md.
- mac-build.sh has never been run on a Mac; only the flags are tested.

## Deviations / notes
- Full `npm test` not run (partial task, no final stage commit; only flag helper + docs changed).
- Git warns LF->CRLF for the new .sh; `.gitattributes` has no `*.sh eol=lf` rule (same as linux-build.sh). A CRLF checkout would break the script on macOS: suggest adding `*.sh text eol=lf` (outside this task's Owns).
