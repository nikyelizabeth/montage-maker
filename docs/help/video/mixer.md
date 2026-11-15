# Video and Music Video mixer

The **Mixer** panel (Video Studio and Music Video Studio) sets listening volume, track and panel levels, mute/solo, EQ, loudness normalisation and the limiter. Changes apply to preview and export the same way. Every level change is one Undo step.

## Open it

- Click **Mixer** in the studio bar, or use the mixer drawer under the timeline (**Mixer ▴**), then **Full mixer…**.
- In Music Video, the panel can also show the song's **Song mix** strips (the same Music Studio mixer).

## Listening volume

How loud the preview plays on this computer only. It is not saved in the project and never changes an export. Use the **?** next to Listening volume in the panel for the same wording.

## Normalisation and limiter

**Normalize loudness** targets −14, −16 or −23 LUFS (off by default). The preview is normalised only after **Measure now**; the export always measures. The **Limiter** keeps peaks below −1 dBFS. Details sit behind the **?** next to those controls.

## Levels order

Clip → panel → all panels → master; music piece → track → all music → master. Group and master levels never change the levels of the clips or tracks inside them. Overlay and background sound stay silent until switched on (see the **?** on those section headings).

## Drawer

The compact drawer under the timeline shows per-track faders. **Video audio** (Music Video) or **Video sound** stays adjustable while muted — mute only silences output; the level is remembered. Two separate fader drags are two Undo steps.

## Related

- [Music mixer basics](../music/basics.md)
- [Music, mixer and EQ](../music/view-modes.md) (Mix view strips)
- [Edit audio in Music Studio](edit-audio-in-music-studio.md)
