# UIREVIEW-UX-branded-splash-screen

Agent: claude
Reviewer: independent (did not build the splash). Read: splash-animation-preview.html, splash-built.html (grep of brand tokens, bands, mask, wordmark), splash-1s.png, splash-4s.png (both viewed), builder report.
Result: done
Verdict: **PASS**

## Brand rules check
- A1 Sharp Peaks M + stacked MONTAGE / MIRAGE wordmark present; MIRAGE and the M use the fixed brand gradient #FF4F9A -> #9B7BFF -> #FF4F9A (same stops in preview and built HTML); nothing accent-tinted.
- No plain-text brand and no old play-button icon.

## Difference table
| element | board (preview) | app (1s / 4s shots) | difference | severity |
|---|---|---|---|---|
| Background | violet radial glow to near-black | same | none | - |
| Wordmark | MONTAGE white, MIRAGE gradient, 7px tracking, rises at 900 ms | 4s: matches; 1s: not yet visible (before 900 ms rise) | none (timing as designed) | - |
| Sharp Peaks M | draw-on stroke, gradient sweep | 1s: M drawn, no bar yet; 4s: full M | none | - |
| Progress bar | 300px masked track, 72px pink->violet segment below M | 4s: segment visible under M | none | - |
| Reflection | 6 bands, scale 1.1, opacity .50 -> .10 | 4s: 6 striped bands, fading | none | - |
| Water lightening | soft lighter band below logo | faint in 4s shot, hard to see | very subtle in static frame | low (matches CSS) |
| Status line | "Loading audio engine… · 1.6.9 · Development build" | "Starting… · 1.6.8 · Development build" | wording by design (video-only projects must not imply the audio engine); version value is caller-supplied | low, accepted |
| Window size | 640x400 mock frame | hold shot 440x270; live window still 420x240 | MISSING-with-reason: wire follow-up 3491ca | not a visual fail |
| Version from app.getVersion(), reducedMotion, phase strings, 150 ms close fade | in preview/spec | opts ready, not wired | MISSING-with-reason: wire follow-up 3491ca | not a visual fail |

## Notes
- Real start timing in the builder report: splash visible 507-536 ms, above the 300 ms wish; not a visual difference, left for the wire task.
- No high or medium differences in the splash HTML, so no fix task and no second review queued (review-loop cap respected).
- Manager writes SIGNOFF.
