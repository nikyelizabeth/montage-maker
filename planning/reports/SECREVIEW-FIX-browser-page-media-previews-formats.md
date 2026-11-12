# SECREVIEW-FIX-browser-page-media-previews-formats

Agent: claude (reviewer; builder was cursor)
Result: done
Verdict: **PASS** (no high/medium findings; 4 low/info recommendations)

Scope read: `src/main/pageThumb.ts`, `src/main/pageThumbDecode.ts`, `src/shared/pageMedia.ts` (detectImageFormat / classifyThumbBytes / imageHeaderSize / caps), `src/main/browser.ts` 965-1042 (`withThumb`, `fillThumbs`, `scanMedia`), `src/main/ipcGuard.ts` `createAppWindow`/`newWindow`, `src/shared/chrome.ts` (no webPreferences override). Static review only; no commands run, no product code changed. Evidence report and screenshot were not re-read.

## Checkpoints
1. **No main-process decode of untrusted bytes: PASS.** `remoteThumb` fetches, size-caps (20 MB, content-length + streamed total, abort), signature-classifies with plain byte reads, then passes bytes only to `decode` (`sandboxedDecode`). The only `nativeImage.createFromBuffer` (pageThumb.ts:64) takes `decoded.png`, which is the PNG the sandbox's `capturePage` produced and main re-encoded via `toPNG()`. `createFromBitmap`/`toJPEG` act on that trusted raster. `classifyThumbBytes`/`imageHeaderSize` only parse headers with bounds checks. The test-injection seam (`decode` param) defaults to the sandbox.
2. **Decoder window: PASS.** `sandbox:true`, `contextIsolation:true`, `nodeIntegration:false`, `webSecurity:true`, `javascript:false`, `plugins:false`, `webgl:false`, `devTools:false`, in-memory partition `mm-page-thumb-decode` (no `persist:`, so nothing on disk). `createAppWindow` adds no preload (newWindow only merges frame chrome options), denies `window.open`, blocks off-app `will-navigate`/`will-redirect`, and destroys on `render-process-gone`/`unresponsive`. Permission request/check handlers deny all. `webRequest.onBeforeRequest` cancels http/https/ws/wss/file. Only a data: URL is loaded (the bytes are base64 in a `data:` img inside a `data:` page; `escAttr` plus base64 alphabet means no attribute injection). 3 s `THUMB_DECODE_MS` timer, then `finally` destroys the window; 20 MB byte cap; 6 s fetch abort. Nothing is written to disk.
3. **SVG script / type trust: PASS.** SVG is loaded via `<img>` (Chromium never runs script or loads external resources in image-mode SVG) AND `javascript:false` AND network is cancelled: three independent layers. Format comes from `detectImageFormat` signatures only; response Content-Type and URL extension are never consulted (`imageMime(format)` builds the data MIME from the detected format).

## Findings
| # | Severity | Issue | Evidence | Recommendation |
|---|---|---|---|---|
| 1 | Low | AVIF and SVG have no pre-decode dimension cap (`imageHeaderSize` returns null for them), so a small crafted file could request a huge raster; bounded only by the 3 s timeout, one throwaway sandboxed renderer, and `THUMB_PARALLEL=3`. Contained, not a main-process risk. | pageMedia.ts:357-409; pageThumbDecode.ts:135 | Optional: parse AVIF `ispe` box; accepted as-is. |
| 2 | Low | `webRequest` deny-list covers http/https/ws/wss/file only; ftp/other schemes are not cancelled. In practice unreachable (JS off, `<img>` SVG cannot fetch, will-navigate guard). | pageThumbDecode.ts:130 | Optional defence in depth: cancel everything not `data:` (use `urls:['*://*/*']` or an allow check). |
| 3 | Low (functional) | Bytes are inlined twice into a `data:text/html` URL (base64 then percent-encoding); Chromium caps navigation URLs (~2 MB), so larger images likely fall to `why:'failed'` rather than a thumbnail. Fail-closed, not a security issue. | pageThumbDecode.ts:82-88 (the dead "sanity guard" `if` at 84-86 does nothing) | Remove the no-op guard; if big images matter, size-gate or use a `blob`/custom protocol later. |
| 4 | Info | `capturePage` is polled from 60-80 ms after `did-finish-load`; an early blank/white capture is reported as `blank` rather than retried. Fail-safe. | pageThumbDecode.ts:49-62; pageThumb.ts:68 | None needed. |

`withThumb` / `fillThumbs` (browser.ts): thumbs are small JPEG data URLs held in main memory only; stale checks (page change, lock, destroyed view) are applied before and after the fetch; the fetch uses the tab's own session (private tab uses the private session), and non-http(s) URLs are refused up front (pageThumb.ts:30). No findings.

No high/medium findings, so no fix task was queued.

## Follow-ups
None required. Findings 1-3 may be bundled into any future touch of `pageThumbDecode.ts`.
