# Task (PROPOSED by claude-opus in RESEARCH-codec-sources-noprop-dll-headroom / 3514ec2 CP4; manager places it)

Status: proposed
Model: opus
Agents: claude-opus
Id: FIX-sdr-colour-matrix-rgb-sources
Release: (manager decides; 1.6.11 or later)
Lane: A
Size: medium
Depends: none
Owns: src/main/proxies.ts, src/main/encoderArgs.ts, src/main/overlays.ts (final format step only), the export graph tail that emits `format=yuv420p` for SDR (find with Grep), test/ for the new tests
Must-not-touch: HDR paths (src/main/hdr.ts tagging stays as is), export codec/quality defaults, the FFmpeg build, the alpha VP9 proxy (it is already correct, see Evidence)

# Evidence (measured 2026-11-11, `npm run codec:interop -- --alpha-matrix`, planning/reports/codec-interop-alpha-matrix.md)
First frame, 64x36 area average, mean abs RGB diff vs the RGB truth (floor of the method ~0.5):
- App alpha proxy (VP9 yuva420p, untagged) drawn over a background in Chromium: **0.99** — correct. swscale converts RGB→YUV with BT.601 and Chromium draws untagged VP9-alpha with BT.601, so they cancel. Tagging this proxy BT.709 does **not** help (2.11).
- SDR export of an RGB/RGBA composite (overlay `format=rgb`, then `format=yuv420p`, libx264, **untagged**) shown in Chromium: **7.56 (max 21)**. Chromium draws untagged H.264 as BT.709, but swscale wrote BT.601. Preview vs export of the same frame differs by **8.09 (max 21)**, same with a second background (8.08, max 22).
- Same export converted with `out_color_matrix=bt709` and tagged bt709: **0.51 (max 4)**.
- App opaque x264 proxy of an RGB source (PNG/RGB video): **8.36 (max 40)** in Chromium — the editor preview of RGB sources is shifted too.
- Not measured: YUV camera sources (BT.709-tagged) through the export graph; other players (VLC/Windows Media Player/browsers) on untagged exports.

# Goal
SDR outputs and SDR x264 proxies that pass through RGB use the BT.709 matrix and carry BT.709 tags, so preview, export and
other players agree. HDR stays as today.

# Checkpoints
1. Pure helper `sdrTags()` (`-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv`) and the matching
   `scale=out_color_matrix=bt709:out_range=tv` before the final `format=yuv420p` in SDR export graphs and in the opaque
   proxy branch of proxies.ts make(). Done when: unit tests show the args for SDR, and HDR args unchanged.
2. Regression check: `npm run codec:interop -- --alpha-matrix` gives export-in-Chromium vs truth < 2 and opaque proxy vs
   truth < 2; add a YUV BT.709-tagged camera-like source row and show it stays < 2. Done when: table in
   docs/benchmarks/codec-alternatives-1.6.10.md §8b updated.
3. Preview/export parity tests (existing ones) pass; full npm test + build. Existing proxies are not regenerated
   automatically (cache key bump only if the manager decides; record the decision).

# Manager decisions (made by claude-opus)
- The alpha VP9 proxy stays untagged BT.601: it already matches (measured).
- This is a correctness fix of colour tags, not an export-default change (codec, quality, size unchanged).
