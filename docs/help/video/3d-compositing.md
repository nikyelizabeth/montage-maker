# 3D layers, cameras, lights and models

Place a **3D model** as a layer, then orbit, light and edit it in the Layers inspector. The inspector viewport draws the same CPU frame path the export will use once preview wiring lands. Supported files: **.glb**, **.gltf** and **.obj** (pick textures / `.bin` / `.mtl` with the model when needed).

![3D viewport in the Layers inspector](images/3d-compositing-viewport.png)

## Add a 3D model

1. Open a **Video** or **Music Video** project.
2. Choose **Media › Add 3D model…** (or press **Ctrl K** and search **Add 3D model**).
3. Pick a `.glb`, `.gltf` or `.obj` file. The picker’s **3D models** filter lists those types; **All files** also works.
4. Select the new layer. In **Layers** properties you get a **3D viewport** plus **3D camera**, **3D lights**, **3D material** and **3D model** sections.

FBX files, and glTF packed with **Draco** or **meshopt** compression, are **refused** with a message. Export as glTF/GLB or OBJ from your modeller instead. See [Deferred](#deferred-formats-and-features).

## Orbit and dolly the viewport

- **Drag** in the stage to orbit. **Arrow keys** orbit too (hold **Shift** for a larger step).
- **Scroll**, or press **+** / **−**, or use **Closer** / **Farther**, to dolly.
- Each gesture is one undo step (drags and sliders coalesce while you hold them).
- A locked layer still shows the picture; tools are disabled.

The notice under the viewport is honest: **This view is the working view. The main preview and export don't draw 3D layers yet.** Use the inspector frame until that wiring ships.

## Camera, lights, material, model

| Section | What you can change |
|---|---|
| **3D camera** | Field of view, depth of field (focus distance + f-stop), near clip, **Reset camera** (back to 4 m in front of the model) |
| **3D lights** | Type (Sun / Point / Spot / Ambient), intensity, colour, position (point/spot), casts shadows; add / remove; at most **16** lights |
| **3D material** | Base colour, metallic, roughness, transparency (opaque / cut-out / see-through), draw both sides; “Not drawn:” notes from the importer |
| **3D model** | Part and triangle summary; **Add another 3D model…**; format note |

![3D lights section](images/3d-compositing-lights.png)

![3D model section](images/3d-compositing-model.png)

Empty layers show a short notice to add a model. A broken scene shows an error. Heavy models may draw the viewport at low resolution while you work; the exported frame is full quality when export painting is available.

## Shortcuts

| Action | How |
|---|---|
| Add 3D model | **Media › Add 3D model…** or **Ctrl K** → Add 3D model |
| Orbit | Drag stage; **← → ↑ ↓** (Shift = larger step) |
| Dolly | Scroll; **+** / **−**; **Closer** / **Farther** |
| Undo | **Ctrl+Z** |

## Limits and troubleshooting

- Main **preview** and **export** do not paint 3D layers yet (working view only).
- **FBX** is not supported (licence). **Draco / meshopt** compressed glTF is refused.
- No network model packs, no motion-tracker producer, no After Effects–style expression dialect on this surface.
- Protected projects still import through the sealed overlay path; refusal messages never leak a protected file’s real name.

## Deferred formats and features

Listed in `planning/roadmap/DEFERRED-FEATURES.md` and the 1.8.4b 90-DEFERRED ledger: FBX import; AE expression dialect; motion-tracker producer. Draco/meshopt only if a later licence-clean task lands. Preview/export paint of 3D is a separate build task, not a help claim.

## Evidence

Harness `planning/app/checks/3d-ui.mjs` (1366×768): viewport paint, orbit, dolly, undo; empty / error / locked / lights / model / FBX-refuse shots. Images above copied with `npm run help:shot` from `planning/app/shots/3d-ui-*-mirage-1366x768.png` (3D-UI / FIX-3D-UI-review).

## Related

- Tutorial: [First 3D layer](../tutorials/first-3D-layer.md)
- Tutorial: [Import glTF and light it](../tutorials/import-gltf-light.md)
- [Node view of the layer stack](node-compositing.md)
- [Expressions (not yet in the UI)](expressions.md)
