# Mix snapshots, mix A/B and mix templates

A **mix snapshot** keeps the whole mix of a project under a name, so you can try something and get back to it: every strip's fader, pan, mute, solo, polarity, input trim, solo-safe, output, sends and built-in effects, the master fader and master effects, and the level, mute and solo of each VCA. Snapshots are saved in the project.

Open **Snapshots ▾** at the top of the mixer (with the keyboard: Tab to it and press Enter; Esc closes it).

![The Snapshots menu of the mixer in the Light theme, open under the Snapshots button: Mix A / B, the Name field with Save mix and Save as template, the saved mix "Rough" with Recall, Compare, Update, Rename and Remove, and the Compare table showing that recalling "Rough" moves the Left fader from -13.8 dB to 0.0 dB](images/mixer-snapshots.png)

| Control | What it does |
|---|---|
| **Mix A / B** | Two quick mixes to compare. Pressing the other letter keeps the current mix in the active slot and switches to the other one. The first switch to **B** changes nothing (B starts as a copy of A); change the mix, then press **A** and **B** to hear both. Also in **Ctrl K** as **Switch mix A/B**. |
| **<strip> A / B** | Shown when one strip is selected: the same A/B for that strip only (fader, pan, switches, output, sends and effects). |
| **Save mix** | Saves the current mix under the name in **Name** (empty: "Mix 1", "Mix 2", ...). Up to 32 per project. |
| **Recall** | Brings the mix back to that snapshot. |
| **Compare** | Lists everything **Recall** would change: strip, setting, now and in the snapshot. |
| **Update** | Replaces the snapshot with the current mix. |
| **Rename / Remove** | Rename or delete the snapshot. |
| **Save as template** | Keeps the current mix in your profile, to use in other projects. |
| **Apply** (template) | Applies the template to the strips of this project that have the **same names** (upper/lower case does not matter). Sends and outputs follow the names too. |

- Every Recall, A/B switch, template Apply, save, update, rename and remove is **one Undo step** (**Ctrl Z**).
- A **locked** strip is never changed: Recall and Apply skip it and say so. A strip that cannot take a setting (for example a send to a return that was deleted) is skipped the same way; the rest of the mix is still recalled.
- Strips added after a snapshot was saved are left as they are; strips that were deleted are skipped.
- Recall plays and exports the same mix as before: in the check, the exported mix after Recall matched the original export to 0.000 dB.

## Saved mixes in the Mix page header

On the **Mix** page, the first four saved mixes also show as buttons beside **Snapshots ▾** (for example **Verse A** and **Chorus B**). Click one to recall it (one Undo step). The button of the saved mix that the current mix matches exactly is highlighted; when you move a fader, the highlight goes off until the mix matches a saved one again. Hover a button to see how many settings it would change. More than four saved mixes: a **+N** mark says how many more are in **Snapshots ▾**. To save, rename, compare or remove, use **Snapshots ▾**.

**Ctrl K** also has **Save mix snapshot** (saves the current mix as "Mix N"; rename it under **Snapshots ▾**) and **Recall next mix snapshot** (steps through the header buttons). Both work while the Mix page shows; neither has a default key.

## Protected projects

- A template saved from a **protected project** (one with its own password) is marked **protected**. It is kept only while your profile's encryption is on (encrypted on disk, never as a plain copy); without it, **Save as template** says so and saves nothing.
- A protected template can only be applied in a protected project, so its settings never end up in an unprotected project file.
- While Montage Mirage is locked the templates cannot be read or changed.

## Limits

- Hosted plugins (VST3/CLAP) and their settings are not part of a snapshot; use [strip presets](strip-de-esser.md) for those. Automation, clips and MIDI are not part of a snapshot either.
- Templates match strips by name only.
- A project with snapshots opened by an older version keeps them unchanged; that version does not show them.
- Music Studio is behind the development `musicStudio` flag.
