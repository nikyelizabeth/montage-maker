# Sample pencil

Redraw individual samples on an audio clip at maximum arrangement zoom to remove a click. Edits are stored as a non-destructive offline process (the original audio is never rewritten). This is experimental: turn on **Sample pencil** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.14 release ships it.

## Use it

1. Enable **Sample pencil** in Settings → Labs.
2. In Music Studio → Arrangement, zoom to the maximum (keep clicking Zoom in until it stops).
3. Select one audio clip and open its Clip Inspector (or search **Sample pencil…** in Ctrl K).
4. Choose **All channels** or a single channel, set the window start in samples if needed, and draw on the canvas to flatten a click.
5. **Apply stroke** renders the original through the new sample-pencil step as **one undo step**. **Clear pencil** removes every sample-pencil step on that clip (other offline processes stay).

Protected projects still keep audio encrypted; the offline render path writes only sealed derived audio (same rules as other offline processes). No plaintext temp files are written.

![Sample pencil in the Clip inspector at maximum zoom](images/sample-pencil.png)

In-app Help (Ctrl K → HELP) covers it under **Music, mixer and EQ** (search “sample pencil”).

## Shortcuts

No dedicated global shortcut. Use the Clip Inspector or Ctrl K when Labs is on.

## Limits

- The arrangement must be at maximum zoom before Apply is enabled.
- One stroke may rewrite at most 48 000 samples; a process step holds at most 64 strokes.
- MIDI clips are not supported.
- Audible result uses the shared offline render path (preview and export agree sample for sample).
