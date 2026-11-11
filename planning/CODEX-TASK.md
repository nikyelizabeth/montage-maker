## STATE (updated 2026-11-11T14:15Z by claude-opus)
Last commit: (cp1 commit) ARCH-render-graph-and-planner cp1
Done: cp1 prototype benchmark (graph-bench.test.mjs, 15 rows, all bit-exact) + planner prototype (planner.test.mjs 8/8)
Next action: cp2 write planning/design/RENDER-ARCHITECTURE.md + ADR-004-render-graph.md from the results; cp3 queue promoted build tasks + report
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: ARCH-render-graph-and-planner
Release: 1.6.11
Lane: A
Size: large
Depends: 3514d (backend registry), 3514k (cache benchmarks), 3514q (north-star + readiness report â€” design the render graph to serve live AND offline runtimes)
Owns: planning/design/RENDER-ARCHITECTURE.md (new), planning/adr/ADR-00x-render-graph.md (new), prototype code under planning/app/checks/render-proto/ (not shipped), queue task files for promoted pieces, planning/reports
Must-not-touch: shipped render pipeline (prototype only until promoted), project format

# Goal
Owner 2026-11-09 15:15 (ChatGPT's "the most powerful thing Mirage could own is a better media-rendering architecture"). Design + measured prototypes, then promote only what wins.
1. Codec-neutral render interface: the renderer produces finished frames + PCM with declared capabilities (pixel format, bit depth, alpha, HDR/colour, audio layout, VFR, GPU surface type, resolution); every encoder backend (3514d), frame-serving pipe, Spout output, hardware output consumes that one interface.
2. Render dependency graph + incremental rendering: nodes for decode, per-panel effects, composition, captions, audio mix; an edit invalidates only downstream nodes (audio change â‰  video re-render; one panel â‰  all panels; bitrate change reuses a cached lossless master).
3. Content-addressed frame/segment cache (key = source + time + decode/effect params + engine version), deterministic-effect rules, size limits, eviction, crash-safe.
4. One render, many deliverables: master + vertical + captioned + clean + several qualities sharing decode/effects work; measure saved time.
5. Render planner: before export, inspect project + hardware + disk + destination, pick strategy (copy/smart-render/cached master/full), show estimate AND a plain reason (extends existing ExportEstimate).
6. Local render service (versioned, loopback-only, authenticated, read-only): "frame N as RGBA16" / "next N audio samples" â€” basis for frame serving to user-installed encoders and future integrations; security review required.
7. Later research notes only: render across the user's own computers (render farm: media transfer security, fonts/plugins parity, determinism); content-aware compression (research level).
Prototype each of 2â€“5 on real 16â€“40-panel loop-heavy projects vs the current pipeline (time, memory, disk, bit-exact or SSIM output). Promotion rule: build tasks only for measured wins; ADR records the decision. No change to shipped output without tests proving identical results.
