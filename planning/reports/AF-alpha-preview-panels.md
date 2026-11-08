Task: AF-alpha-preview-panels · Result: done (copy of planning/REPORT.md)

Changes:
- src/shared/panelProxy.ts (new): panel clips of kind `gif` (GIF / animated WebP) get the VP9-alpha stand-in, new request kind `alphaMotion`, key `alphaMotion|path`.
- src/shared/types.ts, src/main/index.ts: `alphaMotion` accepted in ProxyRequest, proxyKey and the IPC whitelist.
- src/main/proxies.ts: `alphaMotion` always makes a .webm through the alpha branch (the old `alpha` kind treated .webp as a still by extension).
- src/renderer/src/preview/engine.ts, src/renderer/src/store/monitors.ts: panel requests, lookups, ask, look-ahead, next-video and monitors use the panel key.
- test/panelProxy.test.ts (new).

Commits: b274fe8 Fix: transparent animated GIF/WebP in panels shows the background in Preview

Checks: typecheck clean; full npm test 1526 tests, 1525 pass, 0 fail, 1 skipped; build ok.

Deviations: no MediaItem.alpha flag or scan-time detection; all GIF/WebP panel clips use the alpha proxy (visually identical for opaque ones, same rule as export, no project format change). Opaque GIF/WebP proxies are now webm instead of H.264.

In-app checks: f6c-wx.mjs 43/43 pass. Animated alpha WebP diff 24.7/56.3 -> 1.4/1.5; animated transparent GIF ~81 -> 1.4. Shots: planning/app/shots/h1-f6c-*-preview.png / -export.png (not viewed by eye).
