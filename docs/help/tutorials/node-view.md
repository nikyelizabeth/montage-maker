# Try Node view

Open the layer stack as a node graph, toggle a node, and return to layers. Node view is a second **view** of the same data — not a separate compositing engine.

You need a project whose overlays map to a simple place/merge chain (plain picture overlays). Stacks with shapes, masks, keys, fades, keyframes or **3D** stay in the layer view with a reason — that is expected.

## Steps

1. Open a **Video** project with at least one ordinary overlay on the base picture.
2. Open **Layers** and expand **Node view**. Confirm a graph of nodes (base → place/merge → output).
3. Click a place or merge node. In the inspector, turn **Enabled** off, confirm the node looks disabled, then turn it back on (or **Ctrl+Z**).
4. Click **Add solid**. Confirm the **Node-only** badge appears (session draft; not saved to the project).
5. Click **Back to layers**. Confirm the badge clears and the layer stack is unchanged by the solid.
6. Optional: **Add merge**, reconnect **Background** / **Foreground**, then undo or **Back to layers**.

## Limits

- Node-only drafts are not written into the project file.
- Free-canvas drag wiring is not finished — reconnect from the inspector selects.
- No second compositor; export uses the same CPU evaluator as tests.
- Expression-driven node parameters are **not yet** (see [Expressions](../video/expressions.md)).

## Related

- [Node view (layer stack)](../video/node-compositing.md)
- [Blend modes](../video/blend-modes.md)
