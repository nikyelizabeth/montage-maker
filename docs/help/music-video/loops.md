# Loop browser

Browse Library audio and installed sound-pack loops, audition them, and drag them onto the Music arrangement. Remote pack download stays off until an owner-approved source is configured.

## Use it

1. In **Music** or **Music Video**, open **Tools › Loop browser…** (or Command Search: **Loop browser**).
2. Filter by **tag** or search by name. Pack rows carry a `pack` tag and the pack id.
3. Select a row and press **Play** to audition (preview stops when you pick another loop or press **Stop**).
4. Drag a loop onto the arrangement to place it at the playhead on an audio track.

Protected Library loops keep their protected references — nothing is written as plaintext outside the protected store. Installed pack files live under your sound library folder (outside protected Library media).

## Shortcuts

| Action | How |
| --- | --- |
| Open Loop browser | Tools › Loop browser…, or Ctrl K → “Loop browser” |

## Limits and troubleshooting

- Empty catalogue: import audio into the **Library**, or install a **CC0** / self-made pack into the sound library (see Optional sound packs). Remote pack download is **not configured** in this build (no catalogue pins or hosting URL yet).
- Audition uses the ordinary media preview path, not the real-time audio engine thread.
- Installed pack audio appears in this panel automatically once a pack is on disk; the Sound Pack Manager UI stays dark until pins ship.

## Interface levels

| Level | What you see |
| --- | --- |
| Quick / Standard / Pro | Same catalogue, filters, audition and drag |

## Related

- [Optional sound packs](../music/sound-packs.md)
- [Sample library](../music/sampler.md) (Library audio browser inside the sampler)

## Evidence

![Loop browser in Music Studio](images/loop-browser-mirage-1366x768.png)

Unit and jsdom tests cover tags, pack feed merge, audition controls and drag MIME. Harness: `planning/app/checks/reach-02-loop-browser.mjs` (REACH-03 reuses the same shot).
