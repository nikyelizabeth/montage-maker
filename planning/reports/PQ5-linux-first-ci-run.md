# PQ5-linux-first-ci-run
Agent: Claude
Result: partial

## Done (commit e5790cb5)
- 3a: `scripts/ci/check-packaged-service.mjs` now requires `ffmpeg/ffmpeg` and `ffmpeg/ffprobe` on linux, executable, and `-version` must contain `montage-mirage` (injectable `versionOf`). `package.json` build.linux.extraResources ships `vendor/ffmpeg-linux` -> `ffmpeg`. Tests (stub resources): missing ffmpeg fails, distro ffmpeg fails, unrunnable fails, self-build passes.
- 3b: `release-platforms.yml` is dispatch-only (the `release: published` trigger is removed), targets `nikyelizabeth/montage-maker-releases` explicitly via `RELEASE_REPO`, uploads with `--repo "$RELEASE_REPO"`, never creates/edits/publishes a release. Test asserts all of that.
- Tests: `node --import ./test/ts-hooks.mjs --test test/linuxPackaging.test.ts` 7 pass / 0 fail; `npm run typecheck` ok. Full npm test/build not run (task not finished).

## Not done
- cp1, 2, 4, 5: need a Linux/WSL environment. `wsl` was refused in this unattended session, so nothing was built or run on Linux.
- cp3: waiting on GitHub Actions enablement (owner decision), not failed.
- New gap found: there is no Linux FFmpeg build script (`scripts/ffmpeg/build.mjs` is MSYS2/Windows). The workflow now fails loudly if `vendor/ffmpeg-linux/{ffmpeg,ffprobe}` are absent. Follow-up needed: Linux self-build + corresponding-source archive.

## Owner credential items
- Secret `RELEASES_REPO_TOKEN` (fine-grained, contents:write on the releases repo only) must be added by the owner; not created or stored by me.

## Follow-ups
Remainder written to `planning/queue/3553b-PQ5-linux-ffmpeg-build-and-first-run.md` (Linux ffmpeg self-build script + test, then Linux/WSL checkpoints). Task closed as partial (cp3a, cp3b done).
