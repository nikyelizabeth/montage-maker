# Stems by role: dialogue, music and effects

Film and video post usually wants three stems: everything spoken, all music and all sound effects. Mirage can save these three files from one render.

![Mix as audio file, Normal: the Stems card is chosen, Where reads "Dialogue, music, effects", and the summary reads "WAV 24-bit · dialogue, music and effects · whole song"](images/dme-stems-normal.png)

## Use it

1. Open **File › Export › Mix as audio file…** (or click **Export mix**).
2. **Normal:** choose **Stems**, then set **Where** to **Dialogue, music, effects**. This gives 24-bit WAV files.
   **Advanced:** set **Export as** to **Stems: dialogue, music and effects**. Pick any format, and use **Also save as** for more formats.
3. Click **Choose folder and render…** and pick a folder.

You get up to three files:

| File | Holds |
| --- | --- |
| `Mix - 01 Dialogue.wav` | Speech: voice-over, narration, interviews, production sound |
| `Mix - 02 Music.wav` | Music: instruments, MIDI tracks, songs, score |
| `Mix - 03 Effects.wav` | Sound effects: foley, ambience, hits |

- The numbers always stay the same. If no audible track has a role, its file is left out and the other two files keep their numbers. For example, a song with no dialogue gives `02 Music` and `03 Effects`.
- Tick **Also save the full mix (Master)** to add `Mix - 00 Master`.
- The Jobs list shows each render as **Stem 01 Dialogue**, **Stem 02 Music** and **Stem 03 Effects**.
- Each stem keeps the level, pan, effects and sends of its tracks, the same as the other stem modes on [Mix as audio file](export-wav.md#stems).
- When the master bus has no processing, the three stems add up to the full mix. Each file is rounded to its bit depth separately, so at 24-bit the sum can be 1 to 2 steps (LSB) away from the mix. This is checked with the real engine in the tests.
- In a protected project every stem is saved encrypted (`.mmenc`).

![Mix as audio file, Advanced: Export as "Stems: dialogue, music and effects" with "3 files" beside it, Format WAV 24-bit](images/dme-stems-advanced.png)

## How each track gets its role

Mirage checks these rules in order. The first rule that matches sets the role:

1. **A role saved on the track** (the project field `dmeRole`). A role saved on a folder or group bus applies to every track inside it.
2. **A role word in the track's name**, then in the names of the folders and group buses above it. The nearest name wins. Case and trailing numbers don't matter, so "VO 2" counts as "VO".
   - Dialogue: *dialogue*, *dialog*, *DX*, *VO*, *voice*, *voice-over*, *narration*, *narrator*, *interview*, *lav*, *boom*, *ADR*, *speech*
   - Music: *music*, *MX*, *score*, *song*, *soundtrack*
   - Effects: *effects*, *SFX*, *FX*, *foley*, *ambience*, *ambient*, *amb*, *whoosh*, *impact*, *hits*
3. **Music Video (Combined) projects:** an audio track whose clips all come from the project's video media counts as **Dialogue**. This is the sound recorded with the picture.
4. **Anything else is Music.**

The easiest way to set roles by hand is to put tracks in folders named **Dialogue**, **Music** and **Effects**. Words like *vocal* or *vox* are not dialogue: a sung vocal is music.

## Limits

- The mixer has no menu for choosing a role yet. Use track or folder names; a role that is already saved in the project file is used as it is.
- The stems cover the music section's tracks. In a Music Video project, video clip audio that has not been brought into Music Studio is not in these stems.
- Tested on Windows. macOS and Linux are not verified yet.

Related: [Mix as audio file](export-wav.md), [Mixer: loudness card and saved views](mixer-views.md).
