# UX-public-safe-gif-convert

Agent: claude-opus
Result: done

## Journey status
Convert / Media tools journey in public-safe builds: a user can no longer pick GIF output and meet an error only when the job runs. GIF is listed disabled with the reason, and saved GIF settings fall back to WebM with a notice. Private builds unchanged. No journey stage regressed.

## What and why
`assertGifEncoder` (src/main/convert.ts) refuses GIF at run time in public-safe builds (no `gif` encoder on the public allow-list). The UI still offered GIF. Following the manager decision (hide-over-expose, same pattern as HEVC / Edit master), the GIF target is now unavailable in public-safe everywhere it is offered:

| Place | Public-safe behaviour | Private |
|---|---|---|
| Convert picker (ConvertView, also inside Media tools › Convert details) | "MP4/video → GIF (not in this build)", disabled, `title` = GIF_NOT_IN_BUILD | unchanged |
| Saved Convert settings / loaded preset / Media tools recipe naming GIF | switches to Video → WebM (VP9); Convert shows a status line with the reason | unchanged |
| Media tools "Also make" GIF chip | disabled (`settings: null`), title = reason; a saved recipe with GIF ticked gets the reason in the Also-make note instead of a job | unchanged |
| Extract & Convert format list (`formatsFor`) | no GIF choice; a remembered GIF falls back like any missing choice | unchanged |
| Extract job with target `gif` (`opFor`) | download kept as it is with the reason (keep data over fail) | unchanged |

Touched modules: src/shared/convert.ts (`GIF_NOT_IN_BUILD`, `gifConvertAvailable`, `convertOpUnavailable`, `convertSettingsForBuild`), src/shared/extract.ts (`opFor`, `formatsFor` take an optional profile), src/shared/mediaTools.ts (`alsoMakeInfo`, `alsoMakeCatalog`, `applyRecipeConvert` take an optional profile), src/renderer/src/components/ConvertView.tsx (new exported `ConvertOpPicker`). MediaToolsView.tsx needed no change (it already honours `settings: null` + `reason`). Not touched: profiles.json allow-list, encoderArgs GIF_NOT_IN_BUILD semantics, native/.

Codex decisions:
- The shared reason string duplicates main/encoderArgs `GIF_NOT_IN_BUILD` (renderer can't import main; encoderArgs is must-not-touch). A test pins that both are equal.
- Fallback op is WebM (VP9): it takes every video and libvpx-vp9 is on the public-safe allow-list on all OSes; MP4 (`videoToMp4`) rejects .mp4 sources.
- Disabled-with-reason rather than hidden in Convert, so the user learns why; Extract & Convert hides it (its list is per media kind and has no per-item reason slot).

## Commits
- 5ba441707 cp1 shared availability + unit test
- 553a4ba19 cp2 Convert picker + renderer test
- cp3 (this commit): help line + screenshot + harness check + report

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/publicSafeGifConvert.test.ts test/mediaTools.test.ts`: tests 19, pass 19, fail 0
- `node --import ./test/ts-hooks.mjs --test test/extract.test.ts test/browserDownloadPrefs.test.ts`: tests 17, pass 17, fail 0
- `node --import ./test/ts-hooks.mjs --test test/publicSafeGifConvertView.test.tsx`: tests 3, pass 3, fail 0
- `npm run typecheck`: clean (after cp1 and cp2)
- `npm run build:public-safe` then `npm run build` (private restored in out/): both built
- Full `npm test`: tests 4874, pass 4866, fail 1. Only failure: `test/timecodeSyncSettings.test.ts:117` "registration: MTC source enables the MIDI sync queue on the chosen input (one consumer)": `assert.ok(r.requests.some(m => m['type'] === 'midiSyncSet' && ...))` was falsy. Unrelated to this change (MIDI timecode sync). Re-run alone: tests 10, pass 10, fail 0, so it's timing-dependent under `--test-concurrency=8`. It should be added to docs/FLAKY.md by the next QA task. That file isn't in this task's Owns.

## In-app check
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-public-safe-gif-convert.mjs` on the public-safe build, 1440×900, desktop mode: 5/5 PASS
- GIF option `{"disabled":true,"text":"MP4/video → GIF (not in this build)","title":"GIF conversion isn't available in this build. Convert to MP4 or WebM instead."}`, 10 other ops enabled
- GIF Also-make chip `{"disabled":true,"title":"GIF conversion isn't available in this build. ..."}`
- Shot: planning/app/shots/ux-public-safe-gif-convert/convert-public-safe-gif-disabled.png → docs/help/video/images/media-tools-public-safe-gif.png

Self-review (small task, no UIREVIEW): the shot shows the GIF chip in the same disabled style as the existing Thumbnail chip; no new controls, no layout change. The native `<select>` popup can't be captured closed, so the disabled option is proven by the check's DOM output, not the image.

## Help
docs/help/video/media-tools.md: "GIF in builds without a GIF encoder" limit + screenshot + check name.

## Deviations / notes
- docs/MAP.md: `npm run docs:map:check` reports stale, but the regenerated diff only reflects other lanes' untracked files (native/, build-as/, foundations/, web/); it was already dirty on entry. Not committed by this task; `git restore` is refused in this session, so the regenerated file is left in the working tree. Runner regenerates MAP.
- Untracked `test/j2kProbe.scratch.test.ts` (not mine) is in the tree and picked up by `npm test`.
- Follow-ups: none required. A sharp/libvips animated-GIF route stays a separate idea (manager decision).
