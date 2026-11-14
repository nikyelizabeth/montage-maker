# Track import and export

Bring selected tracks from another Mirage project into the one you have open, or export selected tracks as a reusable package. This is experimental: turn on **Track import/export** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.13 release ships it.

## Use it

1. Enable **Track import/export** in Settings → Labs.
2. In Music Studio, choose **File → Import → Import tracks…** (or search **Import tracks…** in Ctrl K) and pick a Mirage project file.
3. If that project has its own password, unlock it first. Protected media is never written as plaintext.
4. Tick the tracks to bring in. Routing dependencies (folders, buses, aux returns a send needs) are included so the mix still makes sense.
5. **Import tracks** adds them as **one undo step**, with clips, built-in inserts, hosted plugins (with state), sends/routing and automation remapped into this project.

To export: select a track (or clips on the tracks you want), then **File → Export → Export tracks…** (or Ctrl K). Mirage writes a `.mmtracks.json` package and a sibling media folder. Sealed (encrypted) files stay sealed; Library items stay references.

In-app Help (Ctrl K → HELP) covers it under **Music, mixer and EQ** (search “track import”).

## Shortcuts

No dedicated global shortcut. Use File → Import / Export or Ctrl K when Labs is on.

## Limits

- Take lanes, comps and drum-pattern links are not transferred yet (notes on drum clips still move).
- Project and Library video/media refs stay references; only music-section audio sources are file-copied.
- Sample-rate differences are warned; clip lengths stay in samples.
- Instrument-typed tracks import as MIDI tracks that keep their instrument preset.
