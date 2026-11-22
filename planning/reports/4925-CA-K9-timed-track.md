# 4925-CA-K9-timed-track report
Agent: Claude
Result: partial

## Journey status
Captions J2: engine side done (transcript -> editable timed text through the op layer, SRT/VTT writers). No on-screen entry yet, so a creator cannot yet trigger it; journey stage not newly possible.

## Checkpoint 1 audit: transcript -> text mapping
- Transcript fields: `MediaAnalysis.transcript {lang, by, segments[{start,end,text}]}` (shared/mediaIndex.ts), filled by the indexer through the registered Transcriber (K9 runtime, non-protected only).
- Existing text model reused, nothing duplicated: `TextScript` with blocks `{text, at, duration}` (same shape `parseSrt` produces for imported subtitles), `SUBTITLE_STYLE`, `TEXT_PLACEMENTS[3]`, `scriptCues`, existing Preview/export text path (burn-in).
- Mapping: segment -> `splitSegment` (<=84 chars, word boundaries, time by length) -> `captionCues(offset)` (sorted, trimmed overlaps, drops <50 ms) -> SRT string -> `text.addCaptions` -> `parseSrt` -> blocks. SRT is the carrier because op params have no array-of-object type; `parseSrt` stays the single reader.
- Stale invalidation: new optional `TextScript.captions {asset, source, lang, by}` (old projects lack it, unchanged); `captionsStale()` compares to the current analysis `source`. Marks only; hand corrections never overwritten.

## Changes (commit: see git log subject "1.8.3 captions: 4925-CA-K9-timed-track cp1+cp2 engine (Claude)")
src/shared/montage/captions.ts (new), src/shared/montage/model.ts (`captions?`), src/shared/oplayer/defs.ts (`text.addCaptions`), test/captions.test.ts (new), docs/help/settings/captions.md, docs/MAP.md, offline help regenerated.

## Tests (verbatim)
- `npm run typecheck`: clean
- `node --import ./test/ts-hooks.mjs --test test/captions.test.ts test/oplayer.test.ts test/text.test.ts`: tests 26, pass 26, fail 0
- `... assistantGrammar assistantSuggest commands`: tests 48, pass 48, fail 0

## Update cp2b (UI entry, same task, Agent: Claude)
- Library selection menu "More ▾ > Add captions to the montage" (one video/sound) -> `window.api.text.captionsFromAsset` -> main `libraryTranscriptSrt` (protected items refused, fail closed) -> `text.addCaptions` via `applyProjectBatch` in `store/texts.ts addCaptionsFromAsset` (one undo).
- Text panel: "Export .srt…/.vtt…" on timed scripts (`exportSubtitles`, IPC `text:saveSubtitles`, save dialog).
- Full suite: one failure (raw controls allowlist, TextPanel 53 > 51); fixed by using the shared `Button`; `test/ui/qaUi.test.ts` 13/13 pass, typecheck clean, windows/captions tests pass. Help page captions.md updated, offline help regenerated.

## Not done
- Stale badge UI (renderer has no analysis source; needs a main-side flag)
- In-app harness check of the new menu item / export button (not run)
- Preview-vs-export pixel comparison, screenshots 4925-*.png (nothing visual yet; burn-in uses the unchanged text path)
- Full npm test and npm run build (reserved for the last commit)
- Language selection UI (lang is recorded; engine language choice is in K9 runtime settings)
- Timing tolerance / speed benchmark on real speech (hardware unverified)
- Protected-media captions remain deferred (fail-closed)

## Final validation (this session, Agent: Claude)
- `npm test`: tests 6978, pass 6966, fail 0, skipped 12
- `npm run build`: built OK (only the pre-existing INEFFECTIVE_DYNAMIC_IMPORT warning)
- Harness check, screenshots, frame diff, stale badge: NOT run (still in "Not done").

## Follow-up
Result stays partial. Remaining work is queued as planning/queue/4925b-CA-K9-timed-track-harness.md. Task set to done.
