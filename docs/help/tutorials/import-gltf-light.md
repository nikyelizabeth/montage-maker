# Import glTF and light it

Import a glTF/GLB (or OBJ), then add or adjust a light in the Layers inspector. Complements [First 3D layer](first-3D-layer.md).

## Steps

1. Open a **Video** project. Choose **Media › Add 3D model…** and pick a **.glb** or **.gltf** (textures / `.bin` alongside when needed). OBJ works the same way.
2. Select the 3D layer. Confirm the viewport draws the model.
3. Expand **3D lights**. If the scene has no lights, surfaces use only their own glow — choose a type under **Add a light** (Sun, Point, Spot or Ambient).
4. Set **Intensity** and **Colour (hex)**. For Point or Spot, move **Position X/Y/Z**. Optionally turn on **Casts shadows**.
5. Expand **3D model** and read the part / triangle summary. Confirm the notice: FBX and Draco/meshopt are not supported.
6. Undo light changes with **Ctrl+Z**. Save if you want to keep the lighting.

## Limits

- At most **16** lights; a further add shows a clear refusal.
- FBX is refused (licence). Compressed glTF (Draco/meshopt) is refused until a licence-clean decoder ships.
- Main preview/export still do not paint 3D — use the inspector viewport.
- Do not expect After Effects lights or a tracker-driven light.

## Related

- [3D layers, cameras, lights and models](../video/3d-compositing.md)
- [First 3D layer](first-3D-layer.md)
