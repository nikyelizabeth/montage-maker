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

## Not done
- Renderer entry (add captions from a transcribed item), SRT/VTT export button, stale badge UI
- Preview-vs-export pixel comparison, screenshots 4925-*.png (nothing visual yet; burn-in uses the unchanged text path)
- Full npm test and npm run build (reserved for the last commit)
- Language selection UI (lang is recorded; engine language choice is in K9 runtime settings)
- Timing tolerance / speed benchmark on real speech (hardware unverified)
- Protected-media captions remain deferred (fail-closed)

## Follow-up
Task stays `Status: ready`; remaining checkpoint 3 work is the Next action in STATE.
