# Export variations

Queue one export per variation from the Variations manager. Each one renders as its own job.

## Steps

1. File → Variations → **Variations…**.
2. Press **Export variations…** (disabled until at least one variation exists).
3. All variations are selected. Click rows to include or leave out.
4. Press **Export n selected**. One job per variation is added to Jobs.

## What you get

- Files are named `<project name> - <variation name>`. If a name is taken, a number is added; nothing is overwritten.
- A variation can point at an export preset. If that preset no longer exists, the dialog says so and the master’s export settings are used.
- A job that fails to queue is listed with its reason and does not stop the others.

## Limits

- Output uses the default output folder and the master’s render settings. A variation’s own frame size (for example 1080×1920) is **not** applied to the exported file yet, so a “vertical” variation still exports at the master’s frame.
- Reframing is manual (per clip focus) and has no screen yet. Smart reframe, short-form auto-cuts and language versions are not available.
- It is not in the Normal / Advanced export window; see [Export: Normal and Advanced](export-normal-advanced.md) for that.

## Related

- [Linked variations](linked-variations.md)
