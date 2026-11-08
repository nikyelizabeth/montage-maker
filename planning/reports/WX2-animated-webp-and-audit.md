Task: WX2-animated-webp-and-audit · Result: done (one open pre-existing issue, below)

Full report: see planning/REPORT.md at the time of this task (commit ad15c7d "Media: animated WebP plays; image format audit").

Summary:
- Animated WebP is probed as a GIF-like item and converted once to a cached video (H.264 crf 14 MP4 when opaque, lossless PNG-in-MOV RGBA when transparent) through the central `protectedPaths.localFile`/`localArgs` hook, so every FFmpeg/ffprobe read (proxies, frame strips, render, background pieces, Split/Trim) plays it. Protected items: temp copy beside the decrypted file, removed on release. GIF `-ignore_loop` is rewritten to `-stream_loop -1`.
- TIFF goes through sharp; .jxl/.ico/.svg/.psd/RAW are named as unsupported in the import notice (not made importable).
- Checks: typecheck clean; test/animatedWebp.test.ts 6/6; full npm test twice 1359 tests, 1358 pass, 0 fail, 1 skipped; build OK.
- In-app (planning/app/checks/wx2-run.mjs, CPU x264 and auto): lossy 1.6, lossless 1.4, animated 1.7/0.3 mean diff Preview vs export: pass. Transparent still in a panel: FAIL (31), pre-existing, identical for PNG: Preview shows transparency, export is opaque.
- Open: saved image-kind animated WebP stay stills until re-add; whole animation decoded in memory (refused above ~1.2 GB); protected-conversion path has no automated test.
