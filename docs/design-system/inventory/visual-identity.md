# Visual identity with the catalogue (UX-12)

One product across studios: shared tokens and chrome, studio accents only as context. Sources of truth are listed; do not invent private palettes in feature CSS.

## Icon set

| Item | Source | Rule |
|---|---|---|
| Icons | `src/renderer/src/components/icons.tsx` (`Icon({ name, size })`) | One family; icon-only actions use `IconButton` with `label` |
| Brand mark | `BrandMark`, `Wordmark`, `BrandLockup` in `components/BrandMark.tsx` | A1 Sharp Peaks + MONTAGE MIRAGE wordmark; never plain-text brand or the old play-button icon |
| App / installer / taskbar tile | A4 tile (concept source under `planning/designs/concept/`) | Keep optical lockup; do not substitute |

Move of `Icon` into `ui/` remains **proposed — needs G1** (PATTERNS).

## Type scale

| Token | Values (px) / families |
|---|---|
| `--font-xs` … `--font-xxl` | 11, 12, 13, 15, 18, 24 (`FONT_SIZE` in `designTokens.ts`) |
| `--font-min` | 11 — compact density never goes below |
| `--leading-tight/normal/loose` | 1.2 / 1.4 / 1.6 |
| `--font-family-ui` | Inter, Segoe UI, system-ui |
| `--font-family-display` | Space Grotesk, then UI stack |
| `--font-family-counter` | Share Tech Mono / Consolas |
| `--font-family-script` | Courier Prime / Courier New |

Pinned by `test/typographyScale.test.ts` and `test/designTokens.test.ts` (bundled fonts, no remote `url()`).

## Spacing, shape, elevation

| Group | Tokens |
|---|---|
| Space | `--space-0` … `--space-8` → 0, 2, 4, 6, 8, 12, 16, 24, 32 |
| Radius | `--radius-sm/md/lg/pill` |
| Border | `--border-thin/thick` |
| Shadow / elevation | `--shadow-1/2/3`, `--elevation-0` … `--elevation-3` |
| Hit / density | `--hit-target-min` (24px), `--row-height`, `--control-pad`; compact via `data-density='compact'` |

## Motion

| Token | Default | Reduced motion |
|---|---|---|
| `--motion-fast/base/slow` | 90 / 160 / 280 ms | `0ms` under `prefers-reduced-motion` or `data-reduce-motion='true'` |
| `--ease-out`, `--ease-in-out` | cubic-bezier curves in `MOTION` | Unchanged; durations zero |
| `--counter-glow` | accent-tinted glow | `none` when motion reduced |

Non-essential motion must respect reduce-motion; status remains readable without animation or colour alone.

## Colour roles (product + brand)

| Role | Source | Notes |
|---|---|---|
| Surfaces / text / focus / status | `styles.css` + `src/shared/appearance.ts` (themes: Mirage, Studio, Hardware, Light, Gray, Pink, High contrast; System follows OS) | Appearance tests cover contrast |
| Brand gradient | `--mirage-pink` `#FF4F9A` → `--mirage-violet` `#9B7BFF` | Brand surfaces only (AI button, mark) |
| Track / clip palette | `--track-1` … `--track-8` (Okabe–Ito based) | Colour-blind-safe slots |
| State overlays | `--state-hover/active/selected/focus/error/warning/success`, `--state-disabled-opacity` | Never colour-only signalling |
| User accent pickers | `appearance.ts` accent names (mirage, purple, blue, …) | Skin-aware; not a per-studio private palette |

UI tokens never change preview/export artwork colour.

## Studio accents (context, not a second brand)

From `STUDIO_ACCENT` in `src/shared/workspaceMode.ts` (token references only; `studioRegistry` rejects non-`var(--…)` accents):

| Studio (workspace mode) | From | To |
|---|---|---|
| Video | `var(--accent)` | `var(--accent-2)` |
| Music | `var(--accent-2)` | `var(--audio)` |
| Music Video (`combined`) | `var(--accent)` | `var(--audio)` |

Future studios (Capture, Docs, Live, Image, …) must register accents the same way — design-token refs, no hard-coded hex in the descriptor.

## Themes that must keep working

Every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast, and System) must keep readable text, visible meters/selection/focus, and no clipped primary controls. Release evidence: `npm run qa:ui` matrices; inventory does not waive that gate.
