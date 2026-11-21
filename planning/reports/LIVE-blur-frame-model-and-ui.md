# LIVE-blur-frame-model-and-ui report

Agent: Claude
Result: partial (cp2 and cp3 done; cp1 model pack split to 1200c)

## What / why
The pure adapters were already tested; this step connects them to the shared Live path and the Inspector, dark behind `liveStudio`.

- `src/shared/live/effects.ts` (new): `LiveEffectsHost` keeps one `LiveBackgroundRunner` + `LiveFramingRunner` per source, synced from the saved scene set; `apply()` runs background first, then the framing window. Segmenter/tracker are injected (null today). `notices()` exposes the "effect turned itself off" messages. `setSourceBackground` / `setSourceFraming` are clamped, immutable edits that the Inspector wraps with the existing `pushLiveUndo`.
- `src/shared/live/scene.ts`: `LiveSource.background` / `.framing` (optional), cleaned in `cleanLiveSources`.
- `src/shared/live/compositor.ts`: `ComposeLiveOpts.effects`; called after the filter stack, before the blit, so preview and program share one path.
- `LiveWorkspace.tsx`: "Background and framing" Inspector section for camera sources (shared Checkbox/SegmentedControl/Slider/ErrorNotice only; explicit enable, mode, quality, strength, feather; zoom, smoothness, speed; notices shown). Preview passes the host to `composeLiveProgram`.
- Help page `docs/help/live/README.md` updated to say controls exist but no model is installed yet. MAP and offline help regenerated.

## Codex decision (cp1 not done, nothing faked)
No model is added. The only pinned candidate in the research is YuNet (MIT, face detection) and it has no resolved 40-hex commit for the manifest URL rules; no real-time segmentation model is pinned (BiRefNet is 444 MB safetensors, not CPU real-time). I cannot verify a hash or commit offline, and the manifest convention is that an unverified entry is refused, so I did not invent one. Until a pack exists, enabling an effect shows "no local model is installed" and the picture is unchanged (tested). Protected media: masks live only in runner memory, never on disk.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/live-blur-effects.test.ts`: 5 tests, pass 5, fail 0 (includes preview vs program parity within LIVE_FILTER_TOLERANCE, off-by-default, no-model notices, disable clears).
- Earlier run with live-blur + live-framing: 25 tests, 25 pass after the tolerance fix.
- `npm run typecheck`: clean.
- `npm test`: tests 6712, pass 6701, fail 0, skipped 11.
- `npm run build`: built (renderer + main + preload).
- `npm run lint:boundaries`: WARN only, ratchet ok. `npm run docs:map`, `help:offline:gen` run.

## Not done
- cp1 model pack (tracker + segmenter, DEPENDENCIES.md entry, mask-quality threshold test): follow-up `planning/queue/1200c-LIVE-blur-frame-model-pack.md`.
- Harness screenshots in all themes: not taken (controls cannot do anything visible without a model; deferred to 1200c cp3 where the effect can actually be shown).
- Registry commands for the controls (Ctrl K): not added; list in 1200c cp3 with the shots.
