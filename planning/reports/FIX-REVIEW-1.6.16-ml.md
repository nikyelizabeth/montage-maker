# FIX-REVIEW-1.6.16-ml — fixes for REVIEW-1.6.16 findings

Agent: claude-opus
Result: done

## Journey status
No journey stage regressed. Burn-in (review copies) is now aligned on range and equal-parts exports, so it can ship visible in 1.6.16 (H1 fixed; the hide-behind-a-flag fallback was not needed).

## What and why (by finding)
| Finding | Fix | Commit |
|---|---|---|
| H1 (high) burn-in shifted on ranged/part exports | The burn image sequence covers the full timeline and is shifted to the range start, so a range from frame f0 shows the label of frame f0. Equal-parts exports use the same path. Real-FFmpeg test exports a range with f0 > 0 and reads the first frame's label | 4df411ff7 |
| M1 Fit to length cost | ≤200 phrase boundaries, sorted 2-loop search, correction beats bounded by the audio length | ff456ec78 |
| M2 old analyses | Analyser version bumped; outdated entries are re-detected on demand and Analyse is enabled; corrections kept, nothing deleted | ff456ec78 |
| M3 tempo after beat edits | Halve/Double/Set tempo refused with a reason (tooltip) while beats are hand-edited | ff456ec78 |
| M4 preview order | Preview burn-in drawn after picture modulation (same as export) | e65db1f58 |
| M5 modulation keys | Capped at 2000 per property with an export notice (never silent) | e65db1f58 |
| M6 burn-in cost | One image per label change, frame cap and temp-disk check with a clear message | 4df411ff7 |
| M7 watermark image | Picked in the main-process dialog (pictures only, never protected), honours Position, shown in Preview; exportRequest drops non-image / protected / relative paths | 4df411ff7, e65db1f58, fce2e8650 |
| M8 preview reframe | Reframes only from the explicit preview aspect chip | e65db1f58 |
| L1–L5 exchange | Lock aborts a protected save and stops before the next entry; unlock message on lock mid-open; stem jobs memory-only (no output, no retry); realpath check on package reads; cancel flag-gated and sender-scoped | 7355c36fa |
| L6, L14 | Import memory-only marking only for its own job; bar start re-anchored | ff456ec78 |
| L7, L8 lyrics | Words kept on unchanged text, setWords refuses when nothing fits; split/set refuse to replace words without `replace` | 3c89050a4 |
| L9, L10 | XML control chars stripped in svgEscape; rational `-framerate` | 4df411ff7 |
| L11 | `requires` stamps for visual-modulation / crossfade-shape, in KNOWN_FEATURES | 3c89050a4 |
| L12, L13 Fit to length | No session autosave during a Fit preview; Fit Apply keeps unknown clip keys and `game` | 3c89050a4 |
| L15 | Onset display capped in the overlay | 3c89050a4 |
| L16 | Clear "too many beats" message before trim.cutToBeat | 3c89050a4 |
| Runner autocheck (lint:boundaries ratchet: ExportSetup window.api 3 -> 4) | Watermark picker moved to `store/exportRequest.ts` `pickWatermarkImage()`; ratchet back to ok | fce2e8650 |
| Help | review-copy-burn-in.md (watermark picker, range/parts, order, length limit), detect-tempo-key-chords.md (tempo off after beat edits, older analyses); offline help regenerated | fce2e8650 |

Touched modules: render burn-in plan (src/main/render.ts, src/shared/montage/burnIn.ts), ExportSetup burn-in section + store/exportRequest (one picker helper), preview engine (drawBurnIn order, reframe source), visual modulation, fit-to-length, music analysis/beat edits, exchange (main), lyrics/oplayer defs, migrate requires stamps, cut-to-beat run. No keyring/crypto change; project format only the L11 requires stamps.

## Checks (real output, this session)
- `npm run lint:boundaries`: `UI layers: 404 allowlisted-or-new hits in 84 file/rule entries; ratchet ok.` (was FAIL 3 -> 4)
- `npm run typecheck`: exit 0
- `npm test` (full): `tests 6142 · pass 6132 · fail 0 · cancelled 0 · skipped 10`
- `npm run build`: built (main, preload, renderer) without errors
- `npm run docs:map`: regenerated (2618 inventoried files); docs:map:check had reported stale before
- Per-checkpoint test files were run in the earlier sessions of this task (see commit subjects); the full suite above covers them all.

## In-app check
`planning/app/checks/fix1616-watermark-preview.mjs` via hw.ps1, 1366x768, Mirage:
```
PASS Choose… fills the watermark image (no typed path field); position top-left {"ok":true,"name":"wm-magenta.png","typed":false,"pos":"top-left"}
PASS shot Review copy section
PASS shot Preview
PASS Preview shows the watermark image in the top-left corner (magenta excess vs same column mid-height and other corners) {"rect":{"x":428.5,"y":271.0625,"w":494,"h":278},"px":{"from":"screenshot","tl":137,"ml":73,"bl":1,"br":1}}
ok
```
Shots: planning/app/shots/fix1616-wm-picker-mirage-1366x768.png, planning/app/shots/fix1616-wm-preview-mirage-1366x768.png (both Read: picker row "Image wm-magenta.png Choose… Clear", Position Top left; Preview shows the magenta square top-left).
Check notes: the monitor canvas is tainted by media frames, so the check reads the same spots from the screenshot; it opens Quick step 4 (Preview) because step 1 has no monitor; port moved to 9587 (9493 was held).

## Codex decisions
- H1: setpts-style shift of the full-timeline burn sequence (manager preference), not overlay-after-cut.
- M3: refuse with reason instead of silently dropping hand-edited beats (keep data over delete).
- Picker IPC moved into the export store, not a new service module (smallest change that satisfies the layer ratchet).

## Follow-ups
- UI review queued: planning/queue/0200z1m1-UIREVIEW-FIX-REVIEW-1.6.16-ml.md (watermark picker row, M3 tempo tooltip). One review round cap.

## Deviations
- Dirty files from other tasks/runner (planning shots, queue moves, Testing/, vendor/ffmpeg-public-safe/) were left untouched and not committed.
