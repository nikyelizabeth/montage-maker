# Live graphics panel (LV-9) — written design

**Release:** 1.8.6  
**Companion report:** `planning/reports/LP-contract.md`  
**Downstream Id:** LP-graphics (`2250a12`)  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** draft `504016` P-graphics; queue-hold P-graphics-waiting

## Goal

Ship a **live graphics panel**: lower thirds, names, scoreboards, timers, ticker, optional “now playing” from Music Studio when `musicStudio` is on; templates from effects library + brand kit; operator panel. Reuse **TextSpec** — never a second text engine. Behind `liveStudio`.

## Already ships (reuse — do not rebuild)

| Piece | Paths / symbols |
|---|---|
| Live compositor / filters / templates | `src/shared/live/compositor.ts`, `filters.ts`, `templates.ts` (LV-6 scene cards ≠ graphics overlays) |
| TextSpec / brand kit / colour | Shared text + brand assets (protected stay sealed) |
| Music “now playing” (when flag on) | Music Studio transport / clip metadata only when `musicStudio`; video-only never starts audio for graphics alone |
| Commands / Inspector | Shared registries; undoable apply |

## Model

```
GraphicsTemplate { id, kind: lowerThird|name|score|timer|ticker|nowPlaying, slots, styleRef }
GraphicsLayer { templateId, values, visible }
applyGraphics(layers) -> Live program overlay (same compositor path)
```

| Rule | Detail |
|---|---|
| Previewable / undoable | Operator can preview and undo; no silent program change |
| Protected brand assets | Stay sealed; never shared-cache plaintext |
| Fonts | No GPL fonts without DEPENDENCIES row; licence-clean or user files |
| Additive | Optional graphics layers/templates in Live scene set |
| No network | Graphics do not open sockets; now-playing is local metadata only |

## Out of scope

Colour-parity Live rewrite (90-DEFERRED); OBS browser docks; second Chromium for graphics; purchases.

## Tests (downstream)

`test/live-graphics*.test.ts`: lower-third/timer/ticker templates, brand-kit reuse, undo, protected refuse. Typecheck + targeted tests.
