# CODEX-REPORT: DAW-D17d (Agent: Claude)

Result: done. Full report: planning/reports/DAW-D17d.md

Journey: Music Studio > Mix as audio file, stems and single mix in WAV/AIFF/FLAC/MP3 work in the real app (harness `daw-d17d-stems.mjs` passAll true, 12/12).

- cp1 native null test: `stems null test: max |sum(stems) - mix| = 1 LSB (24-bit)`; solo keeps aux/group buses audible, `stemSection` unchanged.
- cp2 protected stems: only `.mmenc` (+ `.part` while writing), MMENC2, no RIFF, decrypts to the plain stem with the domain key only.
- cp3 harness + 4 shots (mirage/light x 1366x768/1440x900) + help image in docs/help/music/export-wav.md.
- Fixed: MP3 entry of the Format select never showed (`mp3_24` vs `mp324`); audioEncode cancel test raced a fire-and-forget rm.
- Tests: typecheck clean; audioEncode+audioStems+audioRender 19/19; native stems 2/2; npm test 3073 tests, 3072 pass, 0 fail, 1 skipped; build OK.
- Follow-up candidate: FLAC header has no duration (`Duration: N/A`).
