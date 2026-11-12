# PQ5-linux-ffmpeg-build-and-first-run
Agent: Claude
Result: partial

## Done (cp1)
- `scripts/ffmpeg/profiles.mjs`: for `os === 'linux'` configure flags drop amf, libvpl, dxva2, d3d11va, schannel, mediafoundation and any mingw flag; `--extra-version=montage-mirage` kept; nvenc/ffnvcodec kept; Windows output unchanged. VAAPI not added (needs libva-dev; safest to leave out until built on Linux).
- `scripts/ffmpeg/linux-build.sh`: Linux counterpart of msys2-build.sh, same pinned sources from versions.json (archives in artifacts/ffmpeg/src), flags from `profiles.mjs flags <profile> linux`, output `vendor/ffmpeg-linux/{ffmpeg,ffprobe}`, fails if `-version` lacks montage-mirage. Written, NOT executed.
- `test/linuxPackaging.test.ts`: new test for the linux flags. Output: `node --import ./test/ts-hooks.mjs --test test/linuxPackaging.test.ts` -> tests 8, pass 8, fail 0. `npm run typecheck` ok.

## Not done (blocked on environment, not failed)
- `wsl --status` was refused by the unattended permission mode, so cp1 (ffmpeg -version on Linux), cp2-cp5 could not run. cp6 still waits for GitHub Actions enablement.
- Full `npm test` / `npm run build` not run (task not finished; due before the last commit of the task).
- The Linux script is untested: expect first-run fixes (e.g. libvpx/x264 flags, x265 multilib) when run on Linux.

## Follow-ups
Task stays `Status: ready`; next session with Linux/WSL access continues from STATE.
