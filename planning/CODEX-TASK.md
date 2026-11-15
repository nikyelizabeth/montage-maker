## STATE (updated 2026-11-14 by Claude, 3rd session)
Last commit: see git log (versions.json pin bump for ffmpeg 9.0.2, libvpx 1.17.0, svt-av1 4.3.0, zimg 3.0.6)
Done: checkpoint 1 (pins + sha256 verified; ffmpeg:audit parses). Report: planning/reports/MAINT-ffmpeg-9.0.2-rebuild.md
Next action: copy artifacts/ffmpeg/src/{libvpx-1.17.0,SVT-AV1-4.3.0,zimg-release-3.0.6}.tar.gz to v1.17.0.tar.gz, v4.3.0.tar.gz, release-3.0.6.tar.gz (cp refused for agents), then checkpoint 2 (check pins incl. nv-codec-headers vs 9.0.2 configure) and `npm run build:ffmpeg` via planning/hw.ps1.
Failing: cp refused by Bash policy; `npm run ffmpeg:audit` fails on existing GPL vendor binary (pre-existing, unrelated)
Files in progress (uncommitted): none

# Task

Status: ready
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Agents: claude
Id: MAINT-ffmpeg-9.0.2-rebuild
Release: next
Lane: A
Size: large
Depends: none
Owns: scripts/ffmpeg/versions.json, scripts/ffmpeg/*, docs/legal/FFMPEG-COMPLIANCE.md, docs/CODEC-LICENSING.md, docs/DEPENDENCIES.md, package.json, package-lock.json
Must-not-touch: stable 1.2.0 paths, release scripts (release-auto.ps1), export defaults, vendor/ffmpeg of any installed build

## Goal
Move the self-built GPL FFmpeg from 6.1.1 to 9.0.2 (3 majors) in a controlled way. The earlier task MAINT-ffmpeg-9.0.2 could not do this: its Owns line excluded scripts/ffmpeg and a rebuild was not attempted (see planning/reports/MAINT-ffmpeg-9.0.2.md).

## Manager decisions (made by the previous agent)
- Do NOT change export defaults, codec profiles or the public-safe (LGPL) profile; version bump only.
- Treat as a build change, not a licensing change; no owner approval needed unless the licence of any linked library changes (then log "needs owner").
- Rebuild runs in the MSYS2 pipeline via the hardware lock (planning/hw.ps1), under QUIET only if the build measures timing.
- Consider 7.1.x as an intermediate step if 9.0.2 breaks the pinned libs (SVT-AV1 1.8.0, libvpx 1.14.1, zimg, nv-codec-headers 12.1.14.0 may need matching bumps: nv-codec-headers must match the FFmpeg version's minimum).

## Checkpoints
1. Download ffmpeg-9.0.2.tar.xz from the official ffmpeg.org URL, verify the sha256 against the published .sha256 / signature, write tag, url and sha256 into scripts/ffmpeg/versions.json. Done when: versions.json parses (`npm run ffmpeg:audit` runs without a pin error).
2. Check every pinned library and configure flag against the 9.0.2 configure (removed/renamed options, deprecated APIs). Done when: a written list of required pin bumps is in the report.
3. Rebuild with `npm run build:ffmpeg` (into a temp vendor dir, not the installed one). Done when: `ffmpeg -version` contains `montage-mirage` and 9.0.2, and `npm run ffmpeg:audit` passes.
4. Regenerate the corresponding-source archive (`npm run ffmpeg:source`) and `npm run compliance:manifest`; update docs/legal/FFMPEG-COMPLIANCE.md, docs/CODEC-LICENSING.md, docs/DEPENDENCIES.md. Done when: archive + .sha256 exist and docs name 9.0.2.
5. Run the export/probe/preview tests against the new binary (full npm test, typecheck, build, audit:release). Done when: all green with real output quoted; export defaults unchanged.
6. Commit with `[major]` NOT set (maintenance). Update STATE and HANDOFF.

Record any licence change in docs/DEPENDENCIES.md. On failure revert versions.json and report the step that broke.




## Manager 2026-11-14 17:06
Sources are now in artifacts/ffmpeg/src (see artifacts/ffmpeg/src/DOWNLOADED-2026-11-14.txt for sha256 + URLs): ffmpeg-9.0.2.tar.xz (+.asc), libvpx-1.17.0.tar.gz, SVT-AV1-4.3.0.tar.gz, zimg-release-3.0.6.tar.gz. This one task covers all four bumps (the separate MAINT-libvpx/svt-av1/zimg/ffmpeg-9.0.2 tasks are superseded). Pin the sha256 values in scripts/ffmpeg/versions.json. Keep the public-safe (LGPL, no GPL/nonfree) profile and its fail-closed gate; GPL build stays private/dev only; corresponding-source tarballs updated. Verify the FFmpeg .asc signature if the release key is available offline, else record "unverified" in the report. Full npm test + build:native + test:native; do not publish anything.

## Manager 2026-11-14 18:31
This task bumps versions only; mmenc: sequential write support is the next task (3706c). Rebuild path: npm run build:ffmpeg (scripts/ffmpeg/build.mjs). If a full build cannot fit an agent session, say so in the report with the exact command + expected duration (do not loop).
