# Loop browser

Browse tagged loops, audition them, and drag them onto the Music arrangement. Packs come from optional sound-pack install (local zip today); remote pack download stays off until an owner-approved source is configured.

## Use it

1. Open **Loop browser** in Music or Music Video when the panel is available.
2. Filter by **tag** or search by name.
3. Select a row and press **Play** to audition (preview stops when you pick another loop or press **Stop**).
4. Drag a loop onto the arrangement to place it at the playhead on an audio track.

Protected Library loops keep their protected references — nothing is written as plaintext outside the protected store.

## Shortcuts

None dedicated yet. Use the shared Command Search for Music arrangement commands.

## Limits and troubleshooting

- Empty catalogue: import a **CC0** or **self-made** pack (see Optional sound packs) or tag Library audio for browsing later.
- Remote pack download is **not configured** in this build.
- Audition uses the ordinary media preview path, not the real-time audio engine thread.

## Interface levels

| Level | What you see |
| --- | --- |
| Quick / Standard / Pro | Same catalogue, filters, audition and drag |

## Related

- [Optional sound packs](../music/sound-packs.md)
- [Sample library](../music/sampler.md) (Library audio browser)

## Evidence

Unit and jsdom tests cover tags, audition controls and drag MIME. App-shell harness screenshots land when the panel is mounted in Music Studio (follow-up Owns).
