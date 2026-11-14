## STATE (updated 2026-11-14 by claude-opus)
Last commit: (cp2 commit) UX-public-safe-gif-convert cp2 (cp1 = 5ba441707)
Done: cp1 (shared helpers + test/publicSafeGifConvert.test.ts); cp2 (ConvertOpPicker: GIF disabled "(not in this build)" + reason title, fallback notice; MediaToolsView GIF chip disabled via shared alsoMake reason; test/publicSafeGifConvertView.test.tsx)
Next action: cp3 help line in docs/help (Convert / Media tools page), public-safe harness screenshot, full npm test + build, report + log.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Overlap-ok: yes (manager 2026-11-14: only Convert/Media tools help pages; lane B is on docs/help/music)
Model: opus
Agents: claude-opus
Id: UX-public-safe-gif-convert
Release: 1.6.11
Lane: A
Size: small
Depends: LEGAL-public-safe-stills-without-mjpeg (done)
Owns: src/shared/extract.ts, src/shared/convert.ts, src/shared/mediaTools.ts, src/renderer/src/components/ConvertView.tsx, src/renderer/src/components/MediaToolsView.tsx, docs/help/, test/
Must-not-touch: scripts/ffmpeg/profiles.json allow-list (owner/legal decision), src/main/encoderArgs.ts GIF_NOT_IN_BUILD semantics, planning/release-auto.ps1, native/
Patent: none known

## Why
LEGAL-public-safe-stills-without-mjpeg (report planning/reports/LEGAL-public-safe-stills-without-mjpeg.md) refuses Convert â†’ animated GIF in public-safe builds at run time (`assertGifEncoder` in src/main/convert.ts; FFmpeg's `gif` encoder is not on the public-safe allow-list). The UI (Convert view, Media tools "to GIF", extract planner `target === 'gif'`) still offers GIF there, so a public-safe user picks it and gets an error only when the job runs.

## Manager decisions (already made)
- Hide-over-expose: in public-safe builds (`resolveBuildProfile()`), the GIF target is hidden or shown disabled with the reason `GIF_NOT_IN_BUILD` (same pattern as HEVC / Edit master hidden in public-safe). Private builds unchanged.
- Do not add `gif` to the allow-list. A sharp/libvips animated-GIF route is a separate idea (needs review of quality/size); not in this task.
- Saved Convert presets that name GIF fall back with a notice, never crash.

## Checkpoints
1. Shared: a pure `gifConvertAvailable(profile)` (or reuse of the existing per-format availability helper) used by extract.ts/convert.ts/mediaTools.ts planners. Done when a unit test shows private offers GIF and public-safe does not (or marks it unavailable with GIF_NOT_IN_BUILD).
2. UI: ConvertView/MediaToolsView hide or disable GIF in public-safe with the reason in a tooltip/InfoTip (shared components only). Done when a renderer test (MM_BUILD_PROFILE=public-safe) shows no enabled GIF choice, private unchanged.
3. Help page line + one harness screenshot (desktop mode, public-safe build via `npm run build:public-safe`); typecheck, relevant tests; full npm test + build before the last commit; report + log.

Commit rule: one commit per checkpoint, subject ends with `(Claude)`.
