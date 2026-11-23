# Mixer: loudness card and saved views

## Beginner Mixing defaults

The **Mix** page opens on the **Mixing** console: a clean layout so beginners are not crowded by every tool at once. Nothing about these defaults changes the sound, a route or the export — they are view preferences only.

![The Mix page Mixing console (V3.2): CONSOLE › Mixing selected, no channel list beside the strips, and strip names, faders and meters visible.](images/mixer-v3-help-mixing.png)

| Default | What you see |
| --- | --- |
| **CONSOLE › Mixing** | The default workspace. There is no extra panel under the strips (Recording, Mastering, Live and Vocal add theirs). |
| **Channel list** | Off. Turn it on with **Mixer view options › Channel list** or **Ctrl K › Show or hide mixer channel list**. **Live** and **Vocal** turn the list on for you and restore your own choice when you leave them. |
| **Strip sections** | On **narrow** strips, **Input / inserts**, **EQ** and **Sends** all start closed (a closed caption shows a count). On **wide** strips, inserts and sends start open and **EQ** starts closed. Click a caption (▸ / ▾) to open or close that section on every strip; **Ctrl K › Expand / Collapse mixer strip sections** does the same. |

![The compact Mixing console (V3.2): narrow strips with Input / inserts, EQ and Sends closed so the faders line up.](images/mixer-v3-help-compact.png)

You can open any section, turn the channel list on, or switch to another console at any time. Your choices are remembered for your profile. Unfinished chrome (for example **Production**, **Drum** and **Video Audio** under **More**, or **Control surface** in Live) stays greyed out with a reason — help never describes those as working.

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

### Loudness history

Under the rows, a small line draws the short-term loudness (**S**) of the last two minutes, one point per second. The **Mastering** console (Mix page header › **CONSOLE › Mastering**) shows the same history larger, in a **Loudness history** card with **Integrated**, **Short** and **TP** under it, plus **Clear history** (turn the measuring on with **Measure** on the LUFS card).

- The line only has points while the measuring runs; nothing is drawn from guesses.
- Starting a new measurement clears the line. **Clear history** (or **Ctrl K › Clear loudness history**) clears just the drawing: the measurement keeps running and **I** is not reset.
- The history is not saved with the project.

### Pk and RMS under each strip

Under the meters of each wide strip, a small row shows **Pk** (the peak hold, in dBFS) and **RMS** (the average level of the louder channel). Clicking the red clip bar above resets the peak hold too. The Master strip shows **Pk** only; its **RMS** shows **—** because the engine does not report a master RMS (use the LUFS card for the master). On a strip too slim for one line, **RMS** moves under **Pk**. Narrow strips and the docked mixer leave the row out.

To clear every strip at once, open **More ▾ › Reset clip indicators** in the Mix page header (or **Ctrl K › Reset clip indicators**). It resets each strip's clip bar, clip count, max peak and peak hold; a short line beside **More ▾** says how many strips had clipped. It is view only: metering keeps running and nothing goes into Undo.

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

## Find a channel

These tools are on the **Mix** page console. The mixer docked under the arrangement shows every strip and has none of them.

### Filter channels

Type in **Filter channels…** to show only the strips whose name contains every word you type (upper or lower case does not matter). A number such as `6` also finds track 6; `#6` finds track 6 only, never a name with 6 in it. **Esc** clears the field. The filter works together with **All**, **Tracks** and **Buses**: with **Tracks** picked and `vox` typed you see only the vox tracks. When nothing matches, the console says **No channel matches**. **Ctrl K › Find mixer channel…** puts the cursor in the field.

Filtering only changes what you see: hidden strips keep playing and are still in the export.

### Overview row

The row of small colour chips under the strips has one chip per strip on screen, in console order. Click a chip to select that strip and scroll to it. A chip with an amber ring is a pinned strip; the selected strip's chip has an accent ring.

### Channel list

Off by default on **Mixing** (see [Beginner Mixing defaults](#beginner-mixing-defaults)). Turn it on with **Mixer view options › Channel list** or **Ctrl K › Show or hide mixer channel list**. It stays on or off for your profile. The list shows every channel: click one to select it and scroll there (if the filter hid it, the filter clears first). Click **☆** to bookmark a channel; **History** shows the strips you picked most recently. Bookmarks and History last for this session only.

### Pin strips

Select one or more strips and use **Ctrl K › Pin or unpin selected mixer strips**. Pinned strips stay at the left edge while the other strips scroll. Run it again to unpin them. Pins last for this session.

## Console workspaces

The **CONSOLE** buttons in the **Mix** page header show the same mixer in a layout for the job you are doing: **Mixing** (the default), **Recording**, **Mastering**, **Live**, and under **More**, **Vocal**. Switching only changes what the console shows: no level, mute, route or effect changes, nothing is added to Undo, and the export stays the same. Your choice is remembered for your profile. You can also switch with **Ctrl K › Console: Mixing** (or Recording, Mastering, Live, Vocal).

| Workspace | What it adds under the strips |
| --- | --- |
| **Mixing** | Nothing under the strips: the default console with the [beginner chrome](#beginner-mixing-defaults) (channel list off; strip sections collapsed as above). |
| **Recording** | **Rec armed ×N** (how many tracks are armed right now), **Punch**, **Punch in**, **Punch out**, **Record source…**, **Recorder & inputs…** (opens Tools) and **Talkback**. Cue 1–4 stay on the monitoring bar; arm tracks with **R** on each strip. |
| **Mastering** | The master's effect chain in order (bypassed effects are marked), **Effects on Master…**, **Mix / Reference** and **Mastering tools…**, then the **Loudness history** card (see above). The LUFS card stays beside the Master strip. |
| **Live** | Larger **M**, **S** and **R** buttons, the channel list, and **mix focus**: the Add row steps aside. **Esc** or **Exit focus** turns mix focus off and you stay in Live (large buttons, scenes and banks remain); click **Live** again to turn focus back on. If a VCA spill is open, the first **Esc** closes the spill and the next one leaves focus. To leave Live, pick another workspace. **Scenes** are your saved mixes (see [mixer snapshots](mixer-snapshots.md)): click one to recall it (one undo step), **+ Scene** saves the current mix. **Bank** buttons jump to channels 1–8, 9–16 and so on. |
| **Vocal** | The channel list, a button for each vocal channel (names with Vox, Vocal, Lead vocal, Double, Harmony, BV…) and **Vocal chain…**, which opens the inserts of the selected channel. Effect presets are in each effect's editor. |

**Production**, **Drum** and **Video Audio** in **More** and **Control surface** in Live are not built yet; they are shown greyed out. **Live** and **Vocal** turn the channel list on; when you leave them, the list goes back to how you had it before. Other switches leave the list as you set it. You can still turn it on or off inside any workspace.

## Stereo field, Bass mono and the fullscreen mixer

At the right end of the monitoring bar, the **Field** chip shows the master's stereo field: the phase correlation (from +1, mono, to −1, out of phase) and the balance (**C** for centre, or how far left **L** or right **R**). It turns red when the master is out of phase and amber when it is very wide. The reading comes from the audio engine's master scopes, so it shows only while music plays and **Loudness and scopes** is on in **Tools › Mastering**; otherwise it reads **Field —**. Click it to open Tools for the full scopes (goniometer, correlation history, balance).

**Bass mono** (summing the low end to mono below a crossover) is not built in the audio engine yet, so it is shown greyed out; hover it for the reason. Use **Mono** to check how the mix sounds in mono.

**Fullscreen mixer** at the right of the mix focus banner (Live), or **Ctrl K › Fullscreen mixer** in any workspace, lets the Mix page fill the window below the menu row: the studio bars and page tabs step aside. The window itself is not put into full screen, so it stays inside your screen and never covers the taskbar. **Esc** or **Exit fullscreen** brings the bars back; in Live, the first **Esc** leaves fullscreen and the next one leaves mix focus. Leaving the Mix page also ends it. Fullscreen is view only: it is not saved, not in Undo, and never changes the sound.

## Reference comparison (Mastering) and the sidechain key

In the **Mastering** console, the **Reference comparison** card compares your mix with a reference recording by measurement. Click **Ref A** to open **Tools › Mastering › Reference match** and measure a reference file; then measure the mix there (capture the master while it plays, or measure a bounced mix). The card then shows how the reference differs: **Match LUFS** (loudness), **Width** and **Tone** (the tonal region that differs most). Until both are measured these buttons are greyed out; hover them to see which step is missing. Clicking one opens Reference match, where you tick the suggested master moves and apply them as one undo step. The measurements stay in memory for the open project only.

Listening to the reference file itself is not built yet, so the console's **A/B** button is greyed out; hover it for the reason.

**Sidechain:** select a track and open the **Inspector**: under the track's fields, **Sidechain** picks which track the track's compressor or gate listens to (for example, duck the bass when the kick plays). Choosing a track or **None** is one undo step (**Set key source**); it is the same setting as **Key source** in the effect's editor. Without a compressor or gate on the track the choice is greyed out with the reason. **Ctrl K › Sidechain key…** jumps to it.

## Customize mixer

Open **More › Customize…** in the **Mix** page header (or **Ctrl K › Customize mixer…**). The panel beside the Master strip gathers the mixer's view choices in one place:

- **Layout**: **Wide strips** or **Narrow strips**, and which strip sections are open on every strip (**Inputs & inserts**, **Mini EQ**, **Sends**) plus the **Channel list**.
- **Meter type**: **Peak**, **RMS** or **Peak + RMS**. VU, K-system, falls and peak holds are in **Tools › Meters**.
- **Console workspace**: the same choices as the **CONSOLE** buttons (see above).

Every choice is a view preference remembered for your profile. Nothing changes in the project, the sound or the export, and nothing is added to Undo. **LUFS / true peak on strips** and **Spectrum** are not built yet and are shown greyed out; colours follow the app theme and UI scale.

## Copy and paste strip settings

1. Select one strip (click its name) and choose **More › Copy settings**.
2. Select the strips to paste onto (Ctrl-click or Shift-click to add strips).
3. Choose **More › Paste settings** to paste everything, or **More › Paste special…** to tick only what you want: **Volume**, **Pan**, **Input trim & polarity**, **Built-in effects**, **Sends**, **Output**, **Colour & icon**.

A paste is one undo step: **Ctrl Z** puts every strip back. Pasted sends replace the target's sends; pasted effects are copies with their own settings. The strip note is never copied. A locked strip keeps its level, pan, trim, sends and output (the line beside **More** says what was skipped and why); a strip that cannot take a setting (for example a bus routed into itself) skips just that setting. **Plug-ins** and **Automation** are not pasted yet and are shown greyed out in Paste special. The copied settings stay only while the app is open. The same actions are in **Ctrl K**: **Copy mixer strip settings**, **Paste mixer strip settings**, **Paste special to mixer strips…**.

## Routing overview and bus highlight

Open **More tools…** under the strips (or **Ctrl K › Show routing overview**). The **Routing overview** draws where every track plays: tracks on the left, groups and returns in the middle, **Master** on the right. Solid lines are outputs (to a group, a return or Master); dashed lines are sends to returns. Only routes that really exist in the project are drawn; a track whose output names a deleted group draws no line. Change a route on its strip (**Output**, **Sends…**) — the overview itself is read-only.

Under the graph, **Highlight** lists every group, return and folder. Click one to make it and every channel that feeds it glow on the strips and in the graph (also channels that reach it through another group); for a folder, its member tracks glow. Click it again or **Clear** (Ctrl K: **Clear bus highlight**) to stop. The highlight is view only: it is not saved, not in Undo, and never changes the sound. On an ultrawide screen the overview takes a wider part of the Tools dock with larger labels.

Each group and return strip also shows a small **←N** tag in its top row: the number of tracks routed straight into it (their output or a send goes there; a track that does both counts once). Tracks that reach it only through another group are not counted — use **Highlight** to see the whole path. An empty group shows **←0** in a dimmer colour.

## Mixer folders

Select strips (click a name, **Ctrl**/**Shift**-click to add more) and press **Folder from selected** under the strips (or **Ctrl K › Folder from selected mixer strips**). A new folder strip appears where the first picked track was, and the picked tracks go inside it. A folder organises: it has no audio path of its own.

- The folder strip's meter shows the loudest track inside the folder (peak, dBFS), with its peak hold under it. It is not a summed level.
- **M** and **S** on the folder mute or solo every track inside it.
- **Collapse** hides the strips of the tracks inside (they keep playing); **Expand** shows them again.
- The folder menu (**⋯**) has **Hide** and **Ungroup folder**: the tracks move out of the folder and the folder goes. Unmute and unsolo the folder first, so ungrouping never changes what you hear. **Ctrl K › Ungroup mixer folder** works on a selected folder strip.

Creating and ungrouping a folder are one undo step each (**Ctrl Z**). Tracks in different folders or groups cannot go in one new folder together; instrument and MIDI tracks cannot go in a folder yet. A folder has no volume fader yet.

## Group badges and the Groups overview

The small letters at the top of a strip name its groups: the group track it plays into (outlined in that group's colour) and every VCA that controls it (dashed outline), for example **D** for *Drum bus*. Hover the letters for the full names; a strip in more than two shows **+n**.

**More tools…** (or **Ctrl K › Show groups overview**) lists every group track with the tracks routed to it, every VCA with the tracks it controls (a VCA inside another VCA is indented under it), and every folder with its tracks. **Select** selects those strips, so a fader move takes them together; **Highlight** (groups and folders) makes them glow, the same as in the Routing overview. Both are view only. Group-level insert bypass, sends and pan linking are not in the mixer yet.

## Deleting a group or return track

Open a group or return strip's menu and choose **Delete group track…** or **Delete return track…** (or select the strip and use **Edit › Delete track** or **Ctrl K**). The confirmation says how many tracks play into the group (they go back to the master output) or how many sends go to the return (they are removed). **Undo** brings the strip back with its routing and sends.

## Limits

- Views are kept in your profile, not in the project. A view saved in one project hides only strips that exist in the project you show it in.
- In a protected project, a saved view keeps only the layout (strip width, fader height, meter type and the loudness card). Hidden and folded strips are not kept, so nothing about the protected project is written to your profile.
- You can keep up to 12 views.
- Views and the loudness card are not yet in **Ctrl K**.

See also: [meters and scopes](meters.md), [mixer basics](basics.md), [VCA groups and macros](mixer-vca.md).
