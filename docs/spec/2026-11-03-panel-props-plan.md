# Panel properties plan (1.6.1, tasks G1-G4)

Written after inspecting the code on 2026-11-03. G2-G4 follow this; change it here first if reality differs.

## What exists (inspection)

- **Recipe panel** = a number `k` (0-based). Held by `PANEL_HOLDERS` in `src/shared/montage/panelStructure.ts` (media assignments, `Project.panels[k]` = `PanelConfig`, `render.layout` = count, `render.template`, scene layouts, `ScenePanel.index`, texts/layers). All structure changes go through that file (`addPanel`, `removePanel`, `movePanel`) and the op layer (`panel.add`, `panel.remove`, `panel.move`, `scene.addPanel` in `src/shared/oplayer/defs.ts`).
- **Per-project, per-panel settings** (`PanelConfig`, `types.ts`): source/mirror, flip, durations, offset, shuffle, fit/focus, sound, name. Normalised by `normalizePanels` (`project.ts`): missing fields take defaults, so old files open unchanged.
- **Per-scene, per-panel settings** (`ScenePanel`, `montage/model.ts`): clips, effects, link, `opacity?`. `opacity` is the template for every new visual property: optional field, unset = old look, `cleanX` drops defaults, `normalizeX` in `migrate.ts` cleans files, `laneX` copies it onto the timeline `Lane`.
- **Scene layouts**: `Scene.layout` is a `LayoutRef` (fixed grid / template / custom rects with `base`). `editedLayout` turns any layout into a custom one; `rawRects`/`panelRects` give pixel rects; `autoPanelRect` finds a free place. `scene.addPanel` (`sceneAddPanel.ts`) adds a cell to one scene.
- **Preview**: `preview/engine.ts` builds `PanelPaint[]` per frame (rect, source, opacity) and `preview/compositor.ts` `paint()` draws them in **lane (= panel number) order** on a canvas. See-through panels use `paintSeeThrough`.
- **Export**: `main/render.ts` (scene lanes + `panelRects`) -> `main/sceneGraph.ts` builds the FFmpeg filter graph; panels are `overlay`ed in lane order; opacity is `ffOpacity` (`format=yuva420p,lut=a=N`). `main/graphs.ts` `plainStack` is the fast path and must be switched off by any new property.
- **Serialization**: project JSON, `shared/project.ts` + `montage/migrate.ts` (`normalizeOpacities` style normalisers run on load). The 1.2 stable app ignores unknown fields.

## Where each new property lives

All new visual properties are **per scene panel** (`ScenePanel`), like `opacity`, because every scene has its own layout and opacity is already per scene. Panel-wide defaults (`PanelConfig`) are used only for the background (see below). Each is optional; **unset = today's look**, so old projects render identically (a test renders an old fixture's lanes/graph and compares them to the current output).

| Property | Field | Default (unset) | Op | Notes |
|---|---|---|---|---|
| Z-order (G2) | `ScenePanel.z?: number` (integer, higher = in front) | panel number order (lane order) | `panel.setLook` (new, G2) / `panel.bringForward` style helpers | Sort lanes by `(z ?? index*0, index)` stable; everything that iterates lanes uses the one helper `drawOrder()` in a new `montage/panelLook.ts`. Texts/overlays are unaffected (always above). |
| Border (G3) | `ScenePanel.border?: {w: px at output size, color: '#rrggbb', a?: 0..1}` | none | same op | Drawn inside the panel rect (does not change layout maths). |
| Corner radius (G3) | `ScenePanel.radius?: number` (px at output size, clamped to half the short side) | 0 | same | Mask over the panel picture and its border. |
| Shadow (G4) | `ScenePanel.shadow?: {dx,dy,blur,color,a}` | none | same | Drawn behind the panel, before it (so it also appears over earlier panels). |
| Panel background (G4) | `PanelConfig.bg?: string` ('#rrggbb') default none; per scene override `ScenePanel.bg?` | none = the montage background shows through letterbox bars as now | same | Fills the panel rect before the picture. |

`Lane` (`shared/timeline.ts`) gets the same optional fields through one `laneLook(p)` (like `laneOpacity`), so Preview and export read the same data.

## How each is drawn

- **Preview** (`compositor.ts`): `paint()` receives panels already in `drawOrder`. Per panel: shadow (canvas `shadowBlur` is NOT used - it differs from FFmpeg; draw a blurred rect with the same box-blur radius the export uses), background fill, picture clipped by a rounded-rect path, border stroke. Use the 8-bit alpha helpers from `panelOpacity.ts` so rounding matches.
- **Export** (`sceneGraph.ts`): per panel, after its opacity step: `geq`/alpha mask for radius (precomputed PNG mask via `lavfi` `color`+`geq` is cached per (w,h,r)), `drawbox` for border, a blurred black/colour box stream (`boxblur`) overlaid first for shadow, `color` source overlaid first for background. Overlay order follows `drawOrder`. `plainStack` returns false when any lane has a look field.
- **As built (G3):** the corner mask is a per-frame gray `geq` stream merged with `alphamerge` (not a `geq` that reads the picture: its pixel reads stop one pixel short of the right/bottom edges); the border is a ring-alpha colour stream overlaid before the mask; the shadow is a `geq`-alpha colour stream with `boxblur` on the alpha plane, overlaid before the panel. See `src/main/panelEdgesGraph.ts`; maths reference `shared/montage/panelEdges.ts`. Looks are not shared by `link`.
- **As built (G4):** the background is per scene panel only (`ScenePanel.bg` = `{color,a?}` or `{media,a?}`; no `PanelConfig.bg` default), media = a `layerMedia` id. Export: a segment the size of the panel's cell made by the montage-background machinery (`planPanelBackground`), used as the panel's clip-segment pad (`SlicePad`) so no alpha anywhere; opacity < 1 = the layer-stack job over the scene colour. Preview: `paintPanelBg` fills the scene colour then the colour/picture at the opacity. See `shared/montage/panelBackground.ts`.
- **Agreement test** (each of G2-G4): the same synthetic panel is painted with the compositor's pure helpers and with a small ffmpeg run; max channel difference reported (target <= 2/255 away from edges; edge antialiasing may differ by more and is reported).

## Migration rule

No version bump. A field absent means the default above; writers delete a field when it equals the default (`cleanX`); readers pass through `normalizeLooks` (new, in `migrate.ts`) which drops junk (non-numbers, out-of-range) and clamps. The 1.2 stable app ignores the fields (as it does `opacity`). Regenerating a scene (`generate.ts`) copies looks from the previous scene panel with the same id, as opacity does.

## Duplicate panel (G1, done in this task)

New op `panel.duplicate {panel}` -> `duplicatePanel` in `src/shared/montage/panelDuplicate.ts`. Rules:
- Appends panel N+1 through `addPanel` (so count, template, `PANEL_HOLDERS` stay consistent), then fills it from panel `k`: the whole `PanelConfig` (deep copy, name `"<name or Panel k+1> copy"`), the media assignments (`MediaItem.panels` and `layerMedia` that held `k` also hold N), and in each generated scene that has panel `k` and is not locked by the app: a `ScenePanel` with a deep copy of clips (new ids `p<N+1>.<n>`), effects, flip, offset, opacity and future look fields. `link` is **not** copied (a copy edits on its own).
- Placement: custom layouts (scene or recipe) get a copy of the rect offset by 4% of the frame (kept inside the frame), other layouts get the next free cell from `autoPanelRect` and become a custom layout of that scene only, as `scene.addPanel` does.
- Texts and overlays attached to the panel (`target: 'panel'`, `panel === k`, in a scene that got the copy) are copied as independent items on the new panel (new ids, `link` dropped), in the same undo step (owner decision, G1b). Clip-targeted overlays are not copied. Not copied: saved random picks (the copy picks its own, new seed).
- An arrangement that was up to date stays up to date (`generatedFrom` re-hashed) as for `scene.addPanel` with `keepCurrent`.
- One batch = one undo step. Refusals: automatic layouts, 64-panel cap, panel not there.
