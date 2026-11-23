# First 3D layer

Add one 3D model, orbit it in the Layers inspector, and confirm undo. This is the newly possible **3D working-view** journey. The **main preview and export do not draw 3D layers yet** — check the picture in the inspector viewport.

Use your own `.glb`, `.gltf` or `.obj`. There is no Open-demo montage for these steps.

## Steps

1. Open or create a **Video** project.
2. Choose **Media › Add 3D model…** (or **Ctrl K** → **Add 3D model**). Pick a `.glb` / `.gltf` / `.obj`. Confirm a new layer appears.
3. Select that layer. In **Layers** properties, confirm the **3D viewport** paints the model and shows the working-view notice.
4. Click the stage and press **←** / **→** (or drag) to orbit. Press **+** or **Closer** to dolly in. Press **Ctrl+Z** until the camera is back where you started.
5. Open **3D camera**, change **Field of view**, then undo once.
6. Save, quit and reopen. Confirm the 3D layer and camera are still there.

## Limits

- Preview/export paint of 3D is not finished — do not judge the main program monitor for this layer yet.
- FBX and Draco/meshopt models are refused; convert to glTF/GLB or OBJ first.
- No expression-driven camera, no motion tracker, no network model pack.

## Shortcuts used

| Step | Keys / control |
|---|---|
| Add model | **Media › Add 3D model…** / **Ctrl K** |
| Orbit / dolly | Drag, arrows, **+** / **−**, **Closer** / **Farther** |
| Undo | **Ctrl+Z** |

## Related

- [3D layers, cameras, lights and models](../video/3d-compositing.md)
- [Import glTF and light it](import-gltf-light.md)
