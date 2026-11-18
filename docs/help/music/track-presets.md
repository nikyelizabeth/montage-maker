# Track and strip presets

A **preset** is a named copy of one mixer track's settings that you can recall on another track, in another project, or as a new track.

![Track presets dialog listing a saved strip preset, with Close, Delete and New track from preset](images/track-presets.png)

Two kinds:

- **Strip** — the channel strip only: fader, pan, polarity, input trim, colour and icon, built-in effects, plugins (with their saved settings), sends and output.
- **Track** — the strip plus the track's type and its instrument.

Clips, notes, automation, the strip note and the strip lock are never part of a preset.

## Save a preset

1. Open the strip menu (⋯) of a track in the Mixer.
2. Choose **Save as preset…**, type a name, pick **Strip only** or **Whole track**, and choose **Save preset**.

If a preset with that name (and kind) already exists it is **not** replaced. You are asked first and can choose **Replace preset** or change the name.

## Use a preset

- **On an existing track:** strip menu › **Apply preset…**, select a preset, **Apply to <track>**. This replaces that strip's settings in one step; **Undo** puts the old settings back. A locked strip is refused.
- **As a new track:** **+ Add track** › **From preset…** (or **New track from preset** in the same window). A *Track* preset creates a track of the saved type; a *Strip* preset creates an audio track.

Applying is always one Undo step. If part of a preset cannot be applied the window lists it, for example a send to a return that has no match in this project, or effects on a track type that has no effects. Routing is matched by the **name** of the return or bus, so give your returns and buses consistent names across projects.

## Delete a preset

Select it in the preset list and choose **Delete…**, then confirm. Nothing is deleted without that confirmation.

## Privacy

Presets belong to your profile, not to a project. When your profile is protected they are stored encrypted, like your other profile data, and plugin settings inside them are never written to disk in the clear.

If a **protected project** contains plugin settings, they can only be saved into a preset while your profile's own encryption is on; otherwise the preset is refused with a message saying so.

Presets are not exported or shared as files.
