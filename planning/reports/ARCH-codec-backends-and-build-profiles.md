# ARCH-codec-backends-and-build-profiles — report

Agent: claude-opus
Result: partial (core done; packaging-per-profile, wiring and CI manifest moved to 3495u2b; pre-existing golden failure to 3495u2a)
Journey status: no creator journey changed (private profile behaviour and export defaults are identical; no UI change).

## What and why
Owner 2026-11-09 13:50: a UI switch does not change what is distributed. So codec choice is now split into a build-time distribution profile (which encoders are inside the shipped binary) and a runtime backend registry (format → implementation).

Touched modules: src/shared/codecBackends.ts (new), src/shared/exportFormats.ts, src/main/encoderArgs.ts, scripts/ffmpeg/{profiles.json,profiles.mjs,audit.mjs,build.mjs,msys2-build.sh}, scripts/dist.mjs (public-safe gate only), package.json (`ffmpeg:audit`), docs/legal/DISTRIBUTION-PROFILES.md (new), docs/CODEC-LICENSING.md, docs/MAP.md.

- **Registry** `src/shared/codecBackends.ts`: 45 backends (H.264, HEVC, AV1, VP9/VP8, Edit master, DNxHR, FFV1, stills, AAC, Opus, MP3, Vorbis, FLAC, ALAC, PCM, raw/null/subtitle utilities). Each: encoder, codec, layer (core/os/hardware/licensed/external), delivery (bundled/os-provided/driver-provided/user-installed), OSes, requirement, licence class, patent status (engineering only), implemented/planned, allowed per profile per OS, rank. macOS VideoToolbox/AudioToolbox and Linux VAAPI/NVENC registered (planned where not wired). Pure, no Electron/Node imports.
- **Resolver** `resolveBackend(codec, {profile, os, present, kind})`: chosen encoder kind first, then CPU; only allowed + implemented + present; plain reason when missing. `formatBackends(f, ctx)` in exportFormats. Projects/presets keep storing only the format id.
- **Workflow categories** (labels only): `workflowCategory()` → Delivery export / Edit master / Lossless master.
- **Build profiles**: `npm run build:ffmpeg -- --profile public-safe` drops `--enable-gpl/libx264/libx265/libmp3lame`, adds `--disable-encoders` + one `--enable-encoder=` per allowed encoder, builds into artifacts/ffmpeg/public-safe/bin, audits, stages vendor/ffmpeg-public-safe. Default private flags are byte-identical to versions.json (test).
- **Packaging audit**: `npm run ffmpeg:audit -- --profile public-safe <bins…> [--optional <path>]`; dist.mjs runs it over vendor/ffmpeg + node_modules/ffmpeg-static when `MM_BUILD_PROFILE=public-safe`.
- **AV1 CPU order** in encoderArgs now comes from the registry (`av1CpuOrder()`; same SVT-AV1 → libaom order).
- **Internal intermediates** inventoried in `INTERNAL_ENCODER_USES` with public routes; a test fails when code uses an encoder the registry does not know (it caught `alac` in split.ts).

## Decisions (Codex decision = safest in-scope option)
- Reused existing `private`/`public-safe` (MM_BUILD_PROFILE, hevcEncode flag) as the task's internal/public profiles instead of new names.
- Public-safe allow-list starts as royalty-free + owner-approved only; MP3 off (no decisions on presumed patent expiry); mjpeg/gif/mpeg4/alac off (pending review); Windows GPU H.264 off; Linux GPU H.264 on (owner 16:21).
- Pass-through utilities (rawvideo, wrapped_avframe, vnull, anull, ass) are allowed in public-safe: `--disable-encoders` would otherwise break `-f null` analysis and raw frame pipes.
- Runtime offering not changed by the profile: a public binary lacks the encoders, so existing per-format test encodes hide them (no change for private builds).
- dist.mjs only gains a gate for public-safe; private/dev/stable packaging untouched.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/codecBackends.test.ts`: tests 16, pass 16, fail 0 (incl. real vendor/ffmpeg: private passes, public-safe fails with libx264/libx265).
- With test/exportCodecs.hevcEncode.test.ts + test/av1Cpu.test.ts: tests 26, pass 25, skipped 1 (real libsvtav1 encode: this FFmpeg build has no libsvtav1 — 3495ua).
- `npm run typecheck`: clean. `npm run lint:boundaries`: codecBackends.ts not in any cycle after moving BuildProfileId into it. `npm run docs:map`: regenerated.
- `npm run ffmpeg:audit -- --profile public-safe --os win vendor/ffmpeg --optional node_modules/ffmpeg-static`: exit 1 — vendor 199 encoders, 185 disallowed + `--enable-gpl, --enable-libx264, --enable-libx265`; ffmpeg-static 214 encoders, 200 disallowed + same flags (as intended: no public-safe package from today's binaries).
- Full suite: `ℹ tests 3473 / pass 3470 / fail 1 / skipped 2`. The one failure is pre-existing and not from this task:
  `✖ encoder arguments for SDR are unchanged` (test/encoderGolden.test.ts) — golden expects `av1_nvenc` for qsv/amf refs, code gives `libsvtav1` since b1b07edb (deliberate, asserted by av1Cpu.test.ts). While I queued 3495u2a for it, lane B's FIX-encoder-golden-after-av1-cpu landed (30e63ab9); re-run on merged develop: encoderGolden + codecBackends + av1Cpu tests 22, pass 21, fail 0, skipped 1. 3495u2a set to cancelled.
- `npm run build`: ok.
- No in-app check: no UI or runtime behaviour change in the private profile.

## Commits
- 3cb72829 cp1 registry + profiles + audit
- (this commit) docs/legal/DISTRIBUTION-PROFILES.md, CODEC-LICENSING link, doc-coverage test, report, follow-ups

## Not done / follow-ups
- Manager: delete planning/queue/3495u2a-FIX-encoder-golden-av1.md (superseded by lane B 30e63ab9; Status set to cancelled).
- planning/queue/3495u2b-ARCH-codec-backends-packaging-and-wiring.md (opus, large): ship vendor/ffmpeg-public-safe per profile + bake profile into the app, runtime encoder probe, FFV1 public intermediates, export harness per backend, CI compliance manifest.
- macOS/Linux: selection logic covered with fake probes only; real-device checks pending (no hardware).
- No public-safe binary has been built yet (needs MSYS2 + sources, see 3495ua).

## Deviations
- Export UI category labels exist as data (`WORKFLOW_CATEGORY_LABELS`) but are not shown in the dialog yet (UI work belongs with the Normal/Advanced export build 3511c).
