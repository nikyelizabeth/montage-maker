# Plug-ins (VST3)

Music Studio can **find and list** your VST3 plug-ins, **run VST3 effects on a track** (see [Effects on a track](#effects-on-a-track)) and **play a VST3 instrument on an instrument track** (see [Instruments on a track](#instruments-on-a-track)). Built-in Music Studio processors (EQ, Comp and the other insert chips in the mixer) are separate and work as before.

## Use it

1. In Music or Music Video Studio, open **Tools › Plugins…** (or search "Plugins" with Ctrl K).
2. The dialog is two panes: the plug-in list on the left, and **Scan / folders / details** on the right.
3. Press **Scan new only** in the right pane. Montage Mirage reads the standard VST3 folders (`C:\Program Files\Common Files\VST3` and your own `AppData\Local\Programs\Common\VST3`) plus any folders you added. Unchanged files keep their last result (so later scans are quick). **Re-scan all** is not available yet — use **Try again** / **Retry scan** on a problem row to re-read that file.
4. The list shows each plug-in's name, vendor, type (Instrument or Effect), format (VST3) and status: **Found** (scanned and listed) or **Quarantined**. With many plug-ins only the list scrolls; search, the filters, the scan pane and Close stay in view. Type in the search box to filter by name, vendor or file; use **All / Instruments / Effects / Problems** (quarantined files) to narrow the list. Click a name to show its details in the right pane.
5. **Add folder…** (right pane) picks another plug-in folder on a local drive. **Remove** takes it off the list; its plug-ins disappear at the next scan. The standard folders are marked **Standard** (point at it for the full name).

![Plugins dialog: two panes — list on the left, Scan new only / folders / safety on the right](images/plugins-two-pane-mirage.png)

Scanning only happens when you press Scan new only: never when the app starts, never in Video Studio. Favourites and a per-plug-in latency column are not in this build yet (latency for running inserts is in the mixer; see [Latency and CPU in the mixer](#latency-and-cpu-in-the-mixer)).

## Quarantine

Each plug-in file is opened in a **separate, short-lived scanner program**, one file at a time (two at once at most). If a plug-in crashes the scanner, does not answer within 30 seconds, returns an invalid description or contains no plug-in, that file is **quarantined**: it stays in the list with a **Quarantined** badge and the reason (technical detail, such as an exit code, in small text below), and it is not read again. The app and the rest of the scan carry on.

- **Try again** on a quarantined row makes the next scan read that file again (screen readers hear "Try again:" plus the file name). If it still fails, it goes straight back into quarantine.
- Updating a quarantined plug-in (a new file size or date) also lets the next scan try it again.

![Plugins dialog with two quarantined test files and their reasons](images/plugins-quarantine.png)

The picture comes from a test run: the folder shown (`C:\Users\Public\Documents\MM Test VST3`) is a test folder standing in for the standard folders, not the real standard VST3 folder on your computer.

## Scan as Trusted

Some plug-ins cannot be read inside the sandbox (copy protection, licence helpers, or the current sandbox limit). They are quarantined with **"could not be read inside the plugin sandbox"** or **"took too long"**, and only those rows offer **Scan as Trusted…**.

1. Press **Scan as Trusted…** on the row.
2. Read the question. It names the plug-in file and the start of its SHA-256 fingerprint, the vendor the plug-in **claims** (or that it names none), and says what Trusted means: the plug-in runs **outside the sandbox for up to 30 seconds and can read your files and use the network**. Montage Mirage cannot see other windows or profiles that are unlocked.
3. **Scan as Trusted** reads that one file once; **Cancel** changes nothing.

![Scan as Trusted question for a quarantined test plug-in](images/plugins-trusted-scan.png)

- Only do this for plug-ins from vendors you trust. The scan still runs in its own short-lived program (one process, at most 1 GB of memory, no clipboard or other windows, no Montage Mirage keys or settings) and is stopped after 30 seconds.
- **Not available** while this profile has encryption on, while any protected Library folder or project is unlocked, in a guest session, or while a scan runs. Lock them (or use a profile without protection) first.
- A plug-in found this way shows **Found · Trusted scan**. If you insert it on a track it also **runs outside the sandbox** there (in its own program, without Montage Mirage keys or project paths), except while a protected profile, Library folder or project is unlocked: then it is not loaded.
- If the file changes (an update), the next scan reads it **inside the sandbox** again; choose Scan as Trusted again if it still needs it.
- When Montage Mirage's scanner itself is updated, plug-ins quarantined with "could not be read inside the plugin sandbox" are read once more automatically at the next scan, in the sandbox.

## Effects on a track

1. In the mixer, click a track's **insert chips** (the list under the track name). **Plugins on <track>** opens. Ctrl K **Insert plugin...** opens it for the selected track, or for the first audio or instrument track when none is selected (with the mixer shown).
2. Choose a scanned effect under **Add effect** (on an instrument track it is in the **Effects** group, below the **Instrument** group). It runs while the song plays; the slot shows the added delay in milliseconds and samples (see [Latency and CPU in the mixer](#latency-and-cpu-in-the-mixer)).
3. On each plug-in: the round button is green with a tick while the plug-in is working; click it to **bypass** the plug-in (the button turns grey and the chip in the mixer is crossed out). **Dry/wet** mixes the original sound back in, **Remove** takes it off. Each change is one undo step.

![Plugins on Audio 1: a test effect bypassed after a crash, with Re-enable](images/plugins-slot-crash.png)

- **If a plug-in crashes or stops answering**, the track keeps playing without it: the plug-in is restarted but stays **bypassed** ("Bypassed after a crash") until you press **Re-enable**. Its round button is grey and cannot be clicked until then, and its mixer chip is crossed out in the warning colour with a ⚠ mark (a plug-in you bypassed yourself has no mark). A notice names the plug-in and the track (while the song plays it goes to the notification centre, the bell). A plug-in that crashes 3 times within a minute stays off for the session.
- **Export:** a mix or stems export runs each plug-in again, block by block, so the file is not delayed by the plug-in. A plug-in that is bypassed (or crashed and was not re-enabled) is left out and the export report says so ("... was bypassed, so this render does not include it."). If a plug-in stops answering during an export, the export fails with its name and nothing is saved.
- Plug-ins run in the **sandbox** by default (effects and instruments alike): each one runs from its own temporary copy in Montage Mirage's data folder, which only that plug-in can read; the copy is deleted when you remove the plug-in or close the song. You do not need Scan as Trusted for a plug-in the scan found normally. A plug-in that loads but cannot work inside the sandbox says it "cannot run in the plugin sandbox yet"; use [Scan as Trusted](#scan-as-trusted) only for plug-ins you trust.
- If a sandboxed plug-in cannot start, the slot says why in plain words, for example "too large to copy into the plugin sandbox" (more than 512 MB), "Too many sandboxed plugins are open" (the copies together are limited to 4 GB), or "The plugin host copy did not match the installed one".
- Stereo effects only; up to **4 running plug-ins per track** (more are kept in the project and pass audio through; their slot says "Not running" with a grey button, and the mixer chip's tooltip counts them as not running). While the song plays, the other tracks are delayed by the same amount as a track with a plug-in, so they stay in time; the whole mix then plays late by the **PDC** figure under the master. Exports are not delayed.
- The picture comes from a test run with Montage Mirage's own test effect (MirageStubGain).

## Instruments on a track

1. On an **instrument track**, open **Plugins on <track>** from the mixer chips (as above).
2. In the **Instrument** group, choose a scanned instrument in the **Instrument** list. It plays the track's notes instead of the built-in synth, while the song plays and in exports. Choosing another instrument replaces it (one undo step); **Remove** goes back to the built-in synth. The list shows **Current: <name>** while the instrument runs, and **<name> (not running)**, **(starting)** or **(bypassed)** otherwise.
3. The slot is marked with an **Instrument** badge. **Level** sets its volume; the round button bypasses it (the track is then silent).

- **Level vs Dry/wet:** an effect slot has **Dry/wet**, which mixes the track's original sound back in. An instrument has no original sound to mix in (it makes the sound), so its slot has **Level**, a plain volume for the instrument. While the instrument is not running, the Level slider is dimmed: you can still change it, and the value is used once the instrument runs.
- **If the instrument cannot start**, the slot says so in plain words (for example "could not start. The plugin host could not start. The track is silent.") and the round button is grey.

- **If the instrument crashes or stops answering**, the track goes silent (other tracks keep playing): it is restarted but stays bypassed ("Bypassed after a crash") until you press **Re-enable**, and a notice names it and the track. Notes held at the moment of the crash are released.
- **Export:** the instrument plays the notes again, block by block, exactly on time. A bypassed instrument is left out (the track is silent in the file) and the export report says so. If it stops answering during an export, the export fails with its name and nothing is saved.
- One instrument per track: a second instrument slot, or an instrument on an audio track or the master, shows "Not running". Stereo instruments only.
- While the song plays, the instrument sounds one audio buffer late (the slot shows the delay in samples); exports are exactly on time.
- Editing the song while it plays (notes, tracks, or a plug-in change) restarts the instruments at the playhead with a very short pause, so they keep playing. Moving a fader or pan does not interrupt them.

## Plug-in settings in your song

- **Saving:** when you save the song, the current settings of every running plug-in are read and saved with it (this is not an undo step). The next time you open the song, each plug-in gets its saved settings back before it plays its first sound, also in exports.
- **"Settings could not be restored":** if a plug-in refuses its saved settings, it runs with its defaults and its slot says so. The saved settings stay in the song unchanged; Montage Mirage does not overwrite them with the defaults when you save.
- **"Could not be read" when saving:** if a plug-in does not hand over its current settings in time (or they are larger than 16 MB), the settings saved before are kept and the slot says so.
- **Other version:** settings saved with another version of the plug-in (or on another system) are kept but not applied; the slot says which version they come from. **Apply saved settings** uses them anyway.

![Plugins on Audio 1: a missing test effect with Relink plugin..., the relink panel open inside its slot](images/plugins-missing-relink.png)

### Missing plug-ins and Relink

- If a plug-in in the song is not installed (or no longer found by the scan), its slot says **Missing plugin: <name>**. The song opens normally, the track's audio **passes through** the slot unchanged, and the slot and its settings are kept exactly as they were, also when you save.
- The mixer shows it too: the track's insert chip gets a **⚠** marker and is crossed out; its tooltip says **Missing plugin: <name>. Audio passes through.** A chip with a small amber dot holds settings from another plug-in version that are not applied yet.
- A slot that cannot be read at all (**Damaged plugin slot**, or **Plugin slot from a newer version** when the song was saved by a newer Montage Mirage) is kept exactly as it is and passes audio through; it has no actions, so nothing in it can be lost.
- **Relink plugin...** (on the slot's notice, its **⋯** menu, a right-click on the slot, or Ctrl K) opens a panel inside that slot and lists the installed plug-ins of the same kind that match by id, name or maker. Choose one with **Relink**. The same plug-in (for example installed in another folder) keeps its settings. A different plug-in starts with its defaults; the old plug-in's settings are kept aside in the slot until you choose **Discard old settings**. While those are kept, relinking to yet another plug-in is refused ("Discard them first").
- When nothing matches, the panel says so: install the plug-in or add its folder in **Tools › Plugins…** and scan, then try again.

### Presets

- **Save plugin preset...** saves the plug-in's current settings under a name in your profile (not in the song), so you can use them in other songs. A song that is protected with a password can only save presets while your profile's encryption is on (the presets would otherwise be stored unencrypted); the panel says so.
- **Load plugin preset...** lists your presets for that plug-in; **Load preset** puts the preset's settings into the slot (one undo step) and the plug-in uses them right away.

### Insert-chain presets, where used, CPU

In **Tools › Plugins…** (Plug-in manager):

- **Chains & presets** (under the list) saves the **built-in** insert chain of the selected mixer track (De-ess → Comp → EQ, and so on). **Apply** replaces that track's built-in inserts in one Undo step. Hosted VST3 slots are not part of a chain preset — use a track or strip preset for those.
- **Vocal chains** (same card) lists factory stacks for **Podcast voice**, **Rap vocal**, **Singing vocal** and **Voice-over**. **Apply** replaces the selected track’s built-in inserts in one Undo step. Details: [Amp, cabinet and vocal chains](amp-cabinet-vocal.md).
- Select a plug-in to see **Where it is used** in the **current project** (strip names that host it). Other projects are not scanned yet.
- **CPU per instance** is the host's live slot metric while that instance is running. It shows **—** when the host has not reported a reading (never estimated).

![Plugins on Audio 1: the test effect running with its saved settings restored](images/plugins-slot-settings-restored.png)

The pictures come from a test run with Montage Mirage's own test effect (MirageStubGain): its saved setting halved the level on reopening, and once removed from its folder the slot showed Missing plugin while the audio passed through.

## Plug-in editor windows

![Plugins on Audio 1: the running test effect with its Editor button](images/plugins-editor-button.png)

1. Open **Plugins on <track>** and press **Editor** on a running plug-in (or use the slot's **⋯** menu / right-click: **Show plugin editor**). The plug-in's own window opens as a separate window titled with the plug-in and track name. The first time, it opens on the same screen as Montage Mirage, a little in from the app window's top-left corner; each further new editor opens slightly lower and to the right of the last one, always inside the screen's free area (never under the taskbar). The **Editor** button is a toggle: it stays pressed while the window is shown, and pressing it again **docks** the window (hidden, the plug-in keeps running); press it once more to show it again at the same place. It is greyed out with the reason while the plug-in is not running (for example before the song has played once: play the song, then try again).
2. **Plugin editors** in the music dock (under the mixer) lists every open or docked editor: plug-in, track, **Dock** or **Show**, and **Close**. On the **Mix** page the list sits in one row under the mixer strips. Hover a button to see what it does.
   - **Dock** hides the window and keeps it in the list (marked **Docked**); **Show** brings it back at the same place. **Close** removes it from the list. Docking or closing never stops the plug-in or changes the sound. The window's own close button docks it.
3. **Saved per song:** when you close the song or quit, the place of each editor (shown or docked) is remembered; the next time you open the song and it plays, the editors come back there. An editor that was on a monitor that is no longer connected comes back on the screen you have. Places are stored in your profile without song names or paths, and are not saved for password-protected songs, while locked, or in a decoy session.

![Plugin editors in the music dock: the test effect on Audio 1 with Dock and Close](images/plugins-editor-list.png)

![Mix page: the Plugin editors list in one row under the mixer strips, the test effect docked, with Show and Close](images/plugins-editor-list-mix.png)

- **Locking** Montage Mirage closes every plug-in window first (they are not saved at that moment) and then stops the plug-ins.
- **If a plug-in crashes**, its window closes and the editor is docked; press **Show** after it runs again. A plug-in without a window says "This plugin has no editor window."; one whose window fails to open says "The plugin editor could not be opened."
- **App shortcuts do not work while a plug-in window has the focus** (keys go to the plug-in). Click back into Montage Mirage to use them.
- The window title shows the plug-in and track names only for a song that is not password-protected; otherwise it shows a generic title.
- Plug-in windows are hidden while Music Studio is off in this build.
- The pictures come from a test run with Montage Mirage's own test effect (MirageStubGain), which runs in the plug-in sandbox and has a small test window. Some real plug-ins may not be able to show their window from inside the sandbox; they then say "The plugin editor could not be opened."

## Latency and CPU in the mixer

For every track, bus and plugin side by side, sorted by cost, and a log of dropouts with their likely cause, open **Tools > Performance…** ([Performance panel](performance.md)).

![Mix page: Audio 1 with the latency test effect shows 30.7 ms · CPU <1 %; the master shows PDC 30.7 ms](images/plugins-latency-mix.png)

In a song that has plug-ins, each mixer strip shows one more line above its output, for example **30.7 ms · CPU <1 %**:

- **Latency** in milliseconds: how much the track's plug-ins delay it (hover for the same figure in samples). Tracks without plug-ins stay blank.
- **CPU**: how much of each audio block the track's plug-ins use together (100 % = the whole time the computer has for one block). Above **90 %** the figure turns into a warning badge (**! CPU 95 %**): the plug-ins are close to causing dropouts. In narrow strips and the docked mixer only the latency is shown; hover it for the CPU figure (an overloaded strip still shows the badge).
- The strip's **⋯** menu lists the same figures as the tooltip (latency in ms and samples, CPU and peak, memory, underruns), so you can read them with the keyboard too. Screen readers announce each line in full, for example "Audio 1 plugin latency 30.7 ms, CPU under 1 %".
- **PDC** under the master: plugin delay compensation. Montage Mirage delays every other track by the same amount as the slowest one so the mix stays in time; the PDC figure is how late the whole mix plays while you listen. Exports are not delayed. If a plug-in reports more delay than can be compensated, the figure shows a warning badge. In the docked mixer and narrow strips the word **PDC** is shown under the figure.
- The **?** in the master's **⋯** menu (**Master options**) explains these figures. Master options open beside the master strip, so the master volume and the PDC figure stay in view.

![Plugins on Audio 1: the latency test effect with 30.7 ms · 1472 samples and its load line](images/plugins-latency-slot.png)

In **Plugins on <track>**, each running plug-in shows its delay in ms and samples, and a load line: **CPU** (average and **peak** since the last update), the plug-in's **memory** (MB) and **underruns** (times the audio device ran short since the plug-in started; these are counted for the whole device, not only this plug-in). Hover the line for the number of blocks this plug-in delivered late. The figures update once a second while the song plays; nothing is shown for a plug-in that is not running.

- **Recording:** if a plug-in changes its delay while you record, a notice says "Plugin latency changed while recording; timing of this take may be off" (once per take). Check the take's timing, or record it again.
- The figures only exist while Music Studio plays; they are not saved in the song. A longer performance view and a dropout log come later.
- The pictures come from a test run with Montage Mirage's own latency test effect (MirageStubLatency, 512 samples of delay; the slot adds two audio buffers for the sandbox handoff, 1472 samples at 48 kHz here).

## Plug-in processes (Each alone, Per track, Shared)

Every running plug-in lives in a helper process next to Montage Mirage, so a plug-in that crashes never takes down the app or your song. In **Tools › Plugins…**, **Run plugins** chooses how plug-ins share those processes (this profile; it applies at once to the song that is open):

![Plugins dialog: Run plugins set to Shared; the test effect is marked "Isolated after a crash"; its details show "Always run alone" (off) and "Isolated automatically after 1 crash" with Forget](images/plugins-hosting.png)

- **Each alone** (default): one process per plug-in. A crash affects only that plug-in: it is bypassed and restarted, and you switch it back on with **Re-enable**.
- **Per track**: the plug-ins of one track share a process.
- **Shared**: all plug-ins share as few processes as possible.

Per track and Shared use less memory and start faster when a song has many plug-ins; the audio delay is the same in every mode. The price: when one plug-in crashes, the other plug-ins of its process restart too. They come back by themselves with their settings and are not bypassed; changes since you last saved may be lost and their editor windows close (a notice says "… restarted because another plug-in in its host stopped"). The plug-in that crashed is bypassed and from then on runs in a process of its own.

![Plugins on Audio 1 in Shared mode after the first test effect crashed: it is "Bypassed after a crash" with Re-enable; the second one kept running](images/plugins-hosting-crash.png)

Always alone, whatever the mode:

- plug-ins that crashed, hung or were quarantined in this profile (the list shows **Isolated after a crash**, the details "Isolated automatically after 1 crash"; this happens by itself, so the **Always run alone** switch stays off; press **Forget** to let the plug-in share again),
- plug-ins you set to **Always run alone** (select the plug-in in the list; the switch is under its details; the list shows "Runs alone (your choice)"),
- sandboxed plug-ins share only with copies of the same plug-in; trusted and sandboxed plug-ins, and plug-ins of a password-protected profile, never share a process with others.

The setting and the crash history are stored per profile (encrypted on a profile with encryption on; plug-in ids and counts only).

## Shortcuts

None of its own. **Tools › Plugins…** and Ctrl K reach it; **Stop** cancels a running scan. Ctrl K **Insert plugin...** opens the selected track's plug-ins (the first audio or instrument track when none is selected). Ctrl K also has **Relink plugin...**, **Save plugin preset...**, **Load plugin preset...**, **Apply saved plugin settings** and **Discard old plugin settings**: they act on the plug-in slot you used last in a Plugins dialog, otherwise on the first slot of the selected track that offers them. Ctrl K **Show plugin editor**, **Dock plugin editor** and **Close plugin editor** act on the slot you used last in a Plugins dialog (Show: otherwise the first docked editor; Dock / Close: otherwise the last opened editor). When there is nothing to act on they say so (for example "Open a track's Plugins dialog and pick a plugin first."). They have no default keys.

## Limits and troubleshooting

- "Listed" does **not** mean the plug-in runs: only effects you insert on a track (and the instrument you choose for an instrument track) run, and only while Music Studio plays or exports.
- The scanner runs **inside the plug-in sandbox**: it reads a temporary copy of the plug-in (kept in Montage Mirage's own data folder and deleted after each file), cannot open your other files, cannot use the network or start other programs, and gets no Montage Mirage keys, passwords or project paths.
- Plug-ins larger than 512 MB, or plug-in folders that contain links, are not scanned ("too large to scan" / "contains links").
- Many plug-ins cannot yet be read inside the sandbox. They show as quarantined with "could not be read inside the plugin sandbox" (or "took too long"); see [Scan as Trusted](#scan-as-trusted) for plug-ins you trust.
- Folders on network shares, whole drives, and folders inside Montage Mirage data, the Library or a project are refused.
- The plug-in list is stored per profile. On a profile with encryption on it is stored encrypted; while the profile is locked nothing is read or shown.
- If the saved list cannot be read (for example a damaged file), it starts empty with a notice; press Scan to fill it again.
- Some plug-ins only report their channel layout when loaded; those show no layout detail yet.
- Do not install a Steinberg licence or SDK for Mirage: the app does not ask you to. ASIO device drivers are a separate topic ([audio devices](devices.md)).
- VST is a registered trademark of Steinberg Media Technologies GmbH. The VST 3 SDK licence (MIT) is listed in About › Licences and third-party software; see also [VST3 notices](../../legal/VST3-NOTICES.md).

## Interface levels

Quick / Standard / Pro show the same Plugins dialog; it is an Advanced-tier command (Tools menu and Ctrl K), hidden while Music Studio is off in this build.
