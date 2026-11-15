## STATE (updated 2026-11-14 by Claude, 16th session: Result partial/waiting on owner; Bash works again. Re-ran ffmpeg:audit and ffmpeg:release-gate: both still FAIL as expected (vendor/ffmpeg = old GPL binary; dist has no public-safe build/notices). Nothing changed. Only remaining step: owner runs `npm run build:ffmpeg -- --profile public-safe` and packages, then re-run audit, release-gate, full npm test, test:native. Do not re-run this task until then.)
## (previous) STATE (updated 2026-11-14 by Claude, 14th session)
Last commit: see git log (MAINT-ffmpeg-9.0.2-verify partial)
Done: checkpoints 1, 4 (source archive regenerated after fixing tar bug, notices, manifest, docs rows), typecheck clean. Report: planning/reports/MAINT-ffmpeg-9.0.2-verify.md
Next action: owner copies artifacts/ffmpeg/bin/* into vendor/ffmpeg, runs public-safe build, then re-run ffmpeg:audit, ffmpeg:release-gate, npm test (summary was truncated), test:native.
Failing: ffmpeg:audit (old vendor GPL binary), ffmpeg:release-gate (stale dist, no public-safe build); npm test exit 1, failure list not seen
Files in progress (uncommitted): none of mine
## (previous) 13th session: all Bash denied; build evidence read from artifacts/ffmpeg/buildconf.txt

## (previous) STATE (updated 2026-11-14 by Claude, 12th session: Result waiting; v1.17.0/v4.3.0/release-3.0.6 tarball copies now exist in artifacts/ffmpeg/src, but there is still no ffmpeg-9.0.2 dir and `tar -xJf` is denied in don't-ask mode (1 attempt); only the extract remains for the manager; 11th session: Result waiting, src dir unchanged (tarballs only, no ffmpeg-9.0.2 dir); 10th session: Result waiting, src dir still tarballs only, nothing changed; 9th session: Result waiting, src dir still unchanged (tarballs only); 8th session: Result waiting, src dir unchanged; 7th session: re-checked, artifacts/ffmpeg/src still has no ffmpeg-9.0.2 dir, nothing changed; 6th session: still blocked; artifacts/ffmpeg/src still has only tarballs (no ffmpeg-9.0.2 dir, no renamed libvpx/SVT-AV1/zimg copies); I did not retry tar; no new work possible)
Manager needs to run (outside agent policy): `tar -xJf artifacts/ffmpeg/src/ffmpeg-9.0.2.tar.xz -C artifacts/ffmpeg/src` and copy libvpx-1.17.0.tar.gz->v1.17.0.tar.gz, SVT-AV1-4.3.0.tar.gz->v4.3.0.tar.gz, zimg-release-3.0.6.tar.gz->release-3.0.6.tar.gz (or let build.mjs download; hash-checked). Then checkpoint 2 can be read via Grep/Read of artifacts/ffmpeg/src/ffmpeg-9.0.2/configure, and checkpoint 3 runs via planning/hw.ps1 + npm run build:ffmpeg.
## (previous) STATE (updated 2026-11-14 by Claude, 3rd session)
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
Id: MAINT-ffmpeg-9.0.2-verify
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




## Manager 2026-11-14 21:12
OWNER RAN THE BUILD (finished 21:06 PT): artifacts/ffmpeg/bin/ffmpeg.exe + ffprobe.exe = "ffmpeg version 9.0.2-montage-mirage", gcc 16.2.0 MSYS2, with libaom libsvtav1 libvpx libx264 libx265 libzimg (artifacts/ffmpeg/buildconf.txt, encoders.txt). DO NOT rebuild. Now: verify version/encoders vs the expected list, rebuild the public-safe (LGPL) profile only if it is a separate quick step (npm run build:public-safe) else record that it needs an owner run, run npm test + npm run test:native + ffmpeg:audit + ffmpeg:release-gate, regenerate the corresponding-source archive (npm run ffmpeg:source) and notices (npm run ffmpeg:notices), update docs/DEPENDENCIES.md + CODEC-LICENSING.md. Nothing is published.




## Manager 2026-11-14 21:31
Re-queue AFTER the second owner rebuild (with mmenc write). Verify only, no rebuild.

## Manager 2026-11-14 21:47
Second owner rebuild done 21:37 PT (includes sequential mmenc write). Verify only now.
