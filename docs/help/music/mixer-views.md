# Mixer: loudness card and saved views

## Loudness card

The **LUFS** card beside the Master strip shows how loud the whole mix is, measured the same way streaming services and broadcasters measure it.

![The docked mixer in the Light theme while a song plays: strips Audio 1 to 3 and Master, then the LUFS card with three bars and the values M −10.4, S −10.4, I −10.4, LRA 0.0, TP −6.9, the line +3.6 LU and the Measure button.](images/mixer-loudness.png)

1. Start playback.
2. Click **Measure** on the card. This is the same switch as **Mixer › Tools › Scopes › Loudness and scopes**, so either one turns the measuring on or off.

| Row | What it shows |
| --- | --- |
| **M** | Momentary loudness, the last 0.4 seconds (LUFS). |
| **S** | Short-term loudness, the last 3 seconds (LUFS). |
| **I** | Integrated loudness: the whole mix since you clicked **Measure** (LUFS). This is the number to compare with a target. |
| **LRA** | Loudness range: how much the loudness changes over the song (LU). |
| **TP** | True peak of the louder channel (dBTP). It turns red above −1 dBTP, where some players can distort. |
| Bottom line | How far **I** is from the target, for example **+3.6 LU** means 3.6 LU louder than the target. Within ±1 LU the line has a green edge. Before there is a reading, it shows the target instead. |

The three bars are M, S and I. Until the measuring runs, every value shows **—**: the card never guesses.

Measuring runs outside the audio engine's playback thread and never changes the sound or an export.

### Choose the target

Open **Views** in the mixer header and pick a **Target**:

| Target | Typical use |
| --- | --- |
| **−14 LUFS** | Music streaming (default). |
| **−16 LUFS** | Podcasts and spoken word. |
| **−23 LUFS** | Broadcast (EBU R 128). |

All three use a true-peak limit of −1 dBTP. To hide the card, clear **Loudness block** in the same menu.

## Saved mixer views

A view remembers how the mixer looks, so you can switch between, for example, a recording layout and a mixing layout in one click.

![The Views menu open over the docked mixer: a View name field with Save view, the saved view Tracking with Show, Rename and Delete, then Loudness block ticked and Target −14 LUFS.](images/mixer-views.png)

A view keeps:

- narrow or wide strips and the fader height
- which strips are hidden, which folders are collapsed and which strips are folded
- the meter type (**Mixer › Tools › Meters**)
- whether the loudness card shows

### Save a view

1. Set up the mixer the way you want it.
2. Click **Views** in the mixer header.
3. Type a name and click **Save view** (or press **Enter**). Saving with the name of an existing view replaces that view.

### Show, rename or delete a view

Open **Views**, then click **Show**, **Rename** or **Delete** next to the view. When the mixer looks exactly like a saved view, the **Views** button shows that view's name.

Showing a view never changes a level, a mute or a track. Hidden strips keep playing and are still in the export.

## Deleting a group or return track

Open a group or return strip's menu and choose **Delete group track…** or **Delete return track…** (or select the strip and use **Edit › Delete track** or **Ctrl K**). The confirmation says how many tracks play into the group (they go back to the master output) or how many sends go to the return (they are removed). **Undo** brings the strip back with its routing and sends.

## Limits

- Views are kept in your profile, not in the project. A view saved in one project hides only strips that exist in the project you show it in.
- In a protected project, a saved view keeps only the layout (strip width, fader height, meter type and the loudness card). Hidden and folded strips are not kept, so nothing about the protected project is written to your profile.
- You can keep up to 12 views.
- Views and the loudness card are not yet in **Ctrl K**.

See also: [meters and scopes](meters.md), [mixer basics](basics.md), [VCA groups and macros](mixer-vca.md).
