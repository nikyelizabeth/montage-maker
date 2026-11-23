# Node view (layer stack)

**Node view** is a second **view** of the same layer stack — not a second compositor. The layer list stays the authority. Edits that still fit the layer chain write back to layers (one undo step). Anything else becomes a **session-only node-only draft** with a badge; that draft is not saved to the project.

![Node view graph in the Layers inspector](images/node-compositing.png)

## Open Node view

1. Open a **Video** or **Music Video** project with overlays that the node mapper understands (simple place / merge chains).
2. Open the **Layers** inspector.
3. Expand **Node view**.

If a layer cannot be mapped (shapes, keys, masks, fades, keyframes, **3D scenes**, and similar), Node view stays closed with a short reason — it does not invent an empty graph.

## Use the graph

1. Click a node (or focus it and press **Enter** / **Space**) to select it.
2. In the inspector under the graph: turn **Enabled** off/on, set **Opacity** on place nodes, set **Blend** on merge nodes, or reconnect **Background** / **Foreground** / **Input**.
3. **Add solid** adds a loose solid-colour node; **Add merge** adds a merge that mixes two images. Wiring a solid that does not fit the layer chain puts you in **node-only** mode.
4. **Back to layers** drops node-only changes and returns to the last saved layer stack.
5. Disabling the base (or other graph shapes that cannot be a layer chain) also enters node-only mode with a clear badge.

## Shortcuts (Command Search)

These commands are **held** (local to the panel; not exposed to automation). Use them from **Ctrl K** while Node view is available, or use the on-panel buttons.

| Command | Label |
|---|---|
| `nodecomp.addSolid` | Node view: Add solid node |
| `nodecomp.addMerge` | Node view: Add merge node |
| `nodecomp.toggleSelected` | Node view: Enable/disable selected node |
| `nodecomp.backToLayers` | Node view: Back to layers |

## Limits and troubleshooting

- One evaluator; export uses the CPU path. There is no second compositor process.
- Free canvas drag / free wiring UI is not finished — select and reconnect from the inspector.
- Stacks with unsupported layers stay in the layer view with the stated reason.
- Node-only drafts are memory-only for this session; they do not write sealed cache for protected projects.
- Node view does not replace [3D layers](3d-compositing.md); a 3D layer keeps the stack in the layer view.

## Evidence

Harness `planning/app/checks/nodecomp-ui.mjs` (1366×768): graph listing, select, disable, node-only badge, Back to layers, Add solid / Add merge. Image above from `planning/app/shots/nodecomp-mirage-1366x768.png` via `npm run help:shot` (NODE-comp).

## Related

- Tutorial: [Try Node view](../tutorials/node-view.md)
- [Blend modes](blend-modes.md)
- [3D layers](3d-compositing.md)
