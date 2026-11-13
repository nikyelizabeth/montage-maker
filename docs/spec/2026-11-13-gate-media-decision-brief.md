# GATE-MEDIA decision brief: replacing working media paths

Status: EVIDENCE INCOMPLETE. Not an approval and not a recommendation to adopt. Needs owner.
Gate: G-MEDIA (ARCHITECTURE-PROGRAMME I03 "Media service production integration per capability"). G-DATA and G-MIGRATE are separate and not decided here.
Prepared by: Claude, 2026-11-13. Dependencies: E02 (libav decode/scrub/cache/copy measurements), T02 (cross-backend golden, copy/latency/leak and crash lab).

## 1. Result in one paragraph
The gate's two required inputs, E02 and T02, have not been run. ARCHITECTURE-PROGRAMME lists them as EXPERIMENT and APPROVED IMPLEMENTATION, but the only trace of E02 is the proposed task `planning/replan/proposed-tasks/1.6.13/06-R13f-arch-briefs/3773-ARCH-E02.md` (and its draft). I found no E02 or T02 commit, report or fixture hash in git history or `planning/reports`. Without them there is no measured benefit and no demonstrated limitation of the current path that would justify replacing it. Per the gate task, I report incomplete evidence and do not approve adoption. The existing media paths stay active.

## 2. Current baseline (what exists and works)
- Preview/scrub: app `<video>` playback over H.264 proxies; per-process FFmpeg fetches for frames (~45 ms per frame for the proxy in the measurement below).
- Export: FFmpeg filter graphs, GPL private build (public-safe profile pending task 3600os2).
- Protected media: never on disk unencrypted nor in the shared cache. The design for "no plaintext on disk" is in the commit `29beb24f` (loopback Range server measured at temp-copy speed; pipes fail on moov-at-end; lock must close readers; build tasks 3600s3a-i queued).

## 3. Related measured evidence that does exist (not E02/T02)
Source: `planning/reports/RESEARCH-mirage-media-cache-and-intermediate.md` and `docs/benchmarks/media-cache-intermediate.md` (i9-10900K, NOT a quiet run; command `npm run cache:bench -- --part <codecs|seek|panels|share>`, `npm run codec:interop -- --headroom ...`).
- In-process zstd frame cache prototype (MMFC): 1080p frame fetch 4 ms (yuv420p) / 18 ms (RGBA), bit-exact. Compared against per-process FFmpeg fetch, NOT against the app's `<video>` scrub, so it is not a measured win under the manager's rule (follow-up 3514kb).
- 16 `<video>` proxy panels or 16 realtime UT Video decoders beside an 8-track song: 0 overruns/late/missing/xruns. No audio headroom problem to solve.
- Export graph sharing (scale once, decode loop once): 3.3x and about 20x less CPU. This is a render-graph planner item, not a media service item.
- Side finding: `xstack` crashes on odd-sized 4:2:0 tiles at odd y offsets; app not exposed.
These results do not show a limitation that a libav service would fix. They are a different question (cache/format), so they cannot stand in for E02/T02.

## 4. Required brief sections and their status
| Required item | Status |
|---|---|
| Current baseline | Given above (section 2). |
| Demonstrated limitation of current path | None demonstrated. No in-app scrub/seek latency or memory failure is on record. |
| Measured benefit of replacement | Not available (E02 not run). |
| Reproducible commands / fixtures / hardware | Not available for the libav service. Only the cache benchmarks in section 3 have commands. |
| Correctness / performance / resource results | Not available (T02 not run: no cross-backend golden, copy/latency/leak, crash lab). |
| S1-S3 security and recovery evidence | Not available. Related design only: no-plaintext-on-disk (section 2). A service that decodes protected media must pass S1-S3 with encrypted restore (T01 lab) before any adoption. |
| Migration / rollback | Not designed for the media service. Nothing is converted today. Any slice would have to be additive and switchable with the existing path kept as fallback. |
| Remaining risks | New process and IPC surface for decoded frames; plaintext frames and temp copies for protected media; lock/close semantics for readers; GPL and licence implications of linking libav versus the current separate FFmpeg process; scrub regression against `<video>`; crash/recovery of a decode service during recording or export. |

## 5. Bounded recommended scope
Recommendation: do not approve G-MEDIA now. Run the missing evidence first, in this order, each bounded and on disposable media only:
1. E02: libav decode/scrub/cache/copy measurement against the current `<video>` and FFmpeg-process paths (task draft 3773-ARCH-E02). Record fixture hashes, hardware, driver, commands, and a QUIET run for any timing claim.
2. T02: cross-backend golden plus copy/latency/leak and crash lab (needs D05, F03).
3. T01 S1-S3 realistic fixtures and encrypted restore lab, so protected-media claims have evidence.
4. Then re-issue this brief with numbers. A candidate first adoption scope, only if E02 shows a measured scrub/seek win, is one read-only capability (frame fetch for scrub of unprotected proxies) behind a flag, with the current path as automatic fallback. Not proposed for protected media, export, recording or existing-project conversion.

## 6. What is not allowed until the owner records approval
No production writes, no default switch, no existing-project conversion, no fallback removal, no purchases, no release publication. A generic architecture approval or a flag does not substitute: an approval record must name the gate (G-MEDIA), scope, evidence and the owner's decision.

## 7. Needs owner
Needs owner: an explicit G-MEDIA decision after E02/T02 evidence exists. Until then I02-style dependants of I03 (media service production integration, 1.8.2 integration) must check for this recorded decision themselves and stay on the existing engine. Independent queued work continues.
