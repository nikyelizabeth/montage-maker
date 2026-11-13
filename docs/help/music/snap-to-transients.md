# Snap to transients

Snap edit moves, trims, splits and selection edges to detected onsets in audio clips. This is experimental: turn on **Snap to transients** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.13 release ships it.

## Use it

1. Enable **Snap to transients** in Settings → Labs.
2. Open Music Studio → Arrangement → **More ▾** → Snap → **Transients**.
3. Select an audio clip (or choose Transients to refresh every clip). The shared cache prefers analysis onsets when the project has them; otherwise it uses waveform peaks once ClipWave has loaded them into the shared cache.
4. Drag clips, trim edges, click the ruler to place the playhead, then split — positions snap to the nearest transient.

Protected projects still keep peaks and analysis encrypted; snapping only uses already-decoded peak data in memory.

## Shortcuts

No dedicated global shortcut. Use the arrangement Snap menu.

## Limits

MIDI clips have no audio transients. With no peaks yet (loading) or a silent file, Transients behaves like Off until detections arrive. Edge snapping to other clips still wins when you are within the usual edge radius.
