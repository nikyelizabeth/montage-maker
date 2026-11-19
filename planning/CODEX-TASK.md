## STATE (updated 2026-11-18 by claude)
Last commit: (this commit) FIX-ffmpeg-graph-file-option
Done: cp1, cp2
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Agents: claude
Id: FIX-ffmpeg-graph-file-option
Release: 1.6.16
Lane: A
Size: small
Depends: none
Owns: src/main/ffmpeg.ts (long-graph fallback only), src/main/sealedOutput.ts (long-graph fallback only), src/main/scratch.ts (long-graph fallback only), test/ffmpegGraphFile.test.ts, planning/reports/FIX-ffmpeg-graph-file-option.md
Must-not-touch: stable checkout/data; encryption/key handling semantics; any other ffmpeg argument; runner/release scripts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ffmpegGraphFile.test.ts (+ the existing sealed-output / scratch tests); full npm test before the commit
Placed-from: R14-modulation-video-b (claude-opus), found while testing the picture-modulation export

# Goal
The bundled FFmpeg (vendor/ffmpeg, self-built) refuses `-filter_complex_script` ("Unrecognized option 'filter_complex_script'. Error splitting the argument list: Option not found"; seen 2026-11-18 in test/modulationVideoParity.test.ts). FFmpeg 7+ reads a graph from a file with `-/filter_complex <file>`. Every export whose filter graph is longer than the Windows command-line budget (MAX_COMMAND 24 000 chars) therefore fails today:
- src/main/ffmpeg.ts:61 (runFfmpeg long-graph fallback)
- src/main/sealedOutput.ts:114 (sealed output)
- src/main/scratch.ts:270 (sealed scratch run)
Long graphs are reached by many overlays/texts, long keyframe expressions, and music-driven picture modulation with fast LFOs over a long song.

## Checkpoints
1. Replace `'-filter_complex_script', file` with `'-/filter_complex', file` at the three sites (same file, same content, same cleanup; nothing else changes). Done when a new test/ffmpegGraphFile.test.ts runs the real vendor FFmpeg through runFfmpeg with a > 24 000-character graph (e.g. a `null` chain padded with a long `eq` expression on a lavfi color source, `-frames:v 2 -f null -`) and it exits 0.
2. Sealed paths: the existing sealed-output and scratch tests still pass (they keep protected media off disk; only the option name changed). Done when those test files PASS and full npm test is green.

## Manager decisions (made by claude-opus in R14-modulation-video-b)
- Option name only; no other FFmpeg argument or protected-media behaviour changes.
- Sonnet (touches files on the protected-media path), per CURRENT-RULES model choice.
