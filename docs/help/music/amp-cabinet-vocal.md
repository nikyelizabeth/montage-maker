# Amp, cabinet and vocal chains

**Amp** and **Cabinet** are built-in mixer inserts for guitar- and bass-style drive and speaker voicing. **Vocal chains** are ready-made insert stacks (podcast, rap, singing, voice-over) you apply to a track in one Undo step. They use only existing factory processors — nothing new is downloaded.

**Where:**

- Amp / Cabinet: on a mixer strip open **Effects on \<track\>** → **+ Insert** → **Amp** or **Cabinet** (or pick a factory preset such as **Clean amp** / **Closed 4x12 cabinet**).
- Vocal chains: **Tools › Plugins…** → **Chains & presets** → **Vocal chains** → **Apply** on the selected track.

Convolution rooms (Vocal room, plate, and so on) are already documented under [Built-in effects → Convolution reverb](effects.md#convolution-reverb); this page does not repeat that editor.

No screenshot yet: the in-app harness is paused for this build.

## Amp

1. Add **Amp** from **+ Insert** (or a factory preset: **Clean amp**, **Crunch amp**, **Lead amp**, **Bass DI drive**).
2. Choose a **Voicing**: **Clean**, **Crunch**, **Lead** or **Bass DI**.
3. Set **Gain**, **Bass** / **Mid** / **Treble**, **Tightness**, **Level**, and **Oversampling** (1x / 2x / 4x / 8x). Higher oversampling adds a short delay that the mixer compensates.
4. Pair with a **Cabinet** on the next insert for a speaker-like finish.

These are generic voicings, not named product emulations.

## Cabinet

1. Add **Cabinet** (or **Open 1x12 cabinet**, **Closed 4x12 cabinet**, **Bass 8x10 cabinet**).
2. Pick a **Cabinet** model: **Open 1x12**, **Combo 2x12**, **Closed 4x12**, **Bass 1x15**, **Bass 8x10**.
3. Nudge **Mic brightness** and **Level**.

The cabinet is a synthesised voicing (no impulse-response file, no added latency). For recorded rooms and imported IRs, use [Convolution reverb](effects.md#convolution-reverb) and [Acoustic Space Designer](acoustic-space-designer.md).

## Vocal chains

Select a track, open **Tools › Plugins…**, scroll to **Vocal chains**, and press **Apply** on one of:

| Chain | What it stacks (factory presets) |
|---|---|
| **Podcast voice** | Rumble cut, gate, leveler, de-ess, presence |
| **Rap vocal** | Low cut, vocal compress, bright de-ess, light drive, short room |
| **Singing vocal** | Gentle leveler, gentle de-ess, air EQ, plate |
| **Voice-over** | Rumble cut, tight hiss gate, leveler, de-ess, vocal EQ |

Apply **replaces** that track’s built-in insert chain in **one Undo step**. A locked track, a folder target or a missing track is refused with a plain reason. A track holds at most six inserts; a chain that would exceed that fails honestly instead of truncating.

## Shortcuts

Amp, Cabinet and vocal chains use the shared effect / plug-in manager paths. Open the effect editor with Ctrl K **Open effect editor** when an insert is selected. There is no separate vocal-chain command id.

## Limits and troubleshooting

- Saving a project that uses Amp or Cabinet needs a build that understands those insert kinds; an older build keeps them verbatim but bypassed and may refuse a mix render until you remove them.
- Vocal-chain presets carry **no media**; on a protected project the chain is sealed with the rest of the song like any other inserts.
- Hosted VST3 slots are not part of a vocal chain — see [Plug-ins](plugins.md).
- Music Studio stays behind the development `musicStudio` flag.

## Related

- [Built-in effects](effects.md) (including convolution reverb)
- [Acoustic Space Designer](acoustic-space-designer.md)
- [Plug-ins / Chains & presets](plugins.md)
- [Mix assistant](mix-assistant.md)

## Evidence

Release 1.8.5 / AU-creative-fx. Native DSP / RT / vocal-chain tests pass; **harness paused** — no app screenshot copied with `help:shot` yet.
