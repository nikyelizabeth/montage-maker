# Record audio and keep recovered takes

The recorder captures armed inputs, shows their meters and keeps interrupted audio for recovery. Use [device setup](devices.md) to open a real input first.

## Use it

1. In Music Studio, choose **Set up inputs**, or **Set up stereo pairs** when your device offers them.
2. Arm each input with its **R** button (arrangement track header, mixer strip, or Record inputs). **M** enables software monitoring; avoid feedback between speakers and the microphone. The mixer in its own window shows **R** so you can see which strips are armed; arming still runs from the main Music window until the pop-out can reach the recorder.
3. Optional punch: set **Punch in** and **Punch out** at the playhead (transport **More** menu), then turn **Punch** on (⌖). The arrangement and transport rulers show the punch range. With punch on, a take keeps only that range.
4. Choose **Record**. Watch the input/CLIP and lost-frame indicators. Choose **Stop recording** when finished; do not use a transport view change as a substitute for Stop.
5. An ordinary completed take becomes clips in one undo step. Save and reopen to verify it. If recovery is offered after an interruption, prefer **Keep recovered audio**; locked protected takes must be unlocked first. **Discard** removes the take, so keep it unless you deliberately want that loss.

## Tracks

- **Add audio track** / **Add instrument track** are on an empty arrangement, under **+ Add track**, and in Ctrl K / Command Search.
- **Delete track** is on the track’s right-click menu (and Ctrl K when a track is selected). If the track has clips, the app asks before removing it; **Undo** brings the track back.

New completed takes also keep a raw recovery fallback until you explicitly choose Keep or Discard. Adding clips in memory does not remove this fallback. Keep it while placement is unavailable or your edits are not safely saved; this can use extra disk space. Discarding the raw fallback does not delete separate recording WAVs already used by arrangement clips.

## Shortcuts

Use the visible Record/Stop recording controls; no dedicated global Record shortcut is documented here. Transport Space is play/stop music, not permission to assume capture is stopped.

## Limits and troubleshooting

Protected recordings are stored encrypted. When you stop one, each take is re-encrypted into the profile's protected audio store and added to the arrangement as an opaque encrypted reference; no plaintext copy is written, and an unlock is needed first if the profile is locked. If the export is interrupted the raw recording stays available for recovery and a retry produces the same files. An isolated native test-hook capture in a locked, encrypted profile was placed as a clip with a decoded waveform, survived lock/restart/unlock, and left no plaintext audio in the profile files (play and render of the placed clip are not yet checked end to end; physical input is untested).

![Actual protected take placed as an encrypted clip](images/protected-take-placement.png) Recorded takes are shifted to compensate for input latency. A count-in is available (see [Metronome, count-in and tuner](metronome-tuner.md)); punch marks gate what is kept (see above). Pre-roll, comp/take-selection editing and physical multichannel/device-unplug coverage are incomplete. Software monitoring adds device latency. Speakers, headphone (cue) mixes, talkback and the feedback guard: see [Monitoring](monitoring.md).

**Device rate different from the project rate.** If your interface runs at another sample rate than the project (for example 44.1 kHz on a 48 kHz project), a take is still added: it lands at the same project position, the recorded file keeps the interface's rate, and playback and export convert it to the project rate with the same converter used for imported files. A note after **Stop recording** says which rate was converted. Punch and loop positions are converted for the recorder in the same way. Rates outside 8–384 kHz are not added; the recording stays saved.

## Watch the picture while you record

You can record against the video in the **Music Video** studio and switch studios during a take; the recording never stops for a switch.

- Start the take in Music Studio as usual, then open **Music Video** (Advanced view). The picture follows the music while the take runs, the same way it follows normal playback (see [Picture and sound inside this computer](timecode-sync.md#picture-and-sound-inside-this-computer-music-video-studio)).
- While a take runs, a red **● REC 0:12** badge in the top bar shows the elapsed time from every studio (Video, Music, Music Video). Point at it for the number of armed inputs. It goes away when the take stops.
- Scrubbing the Music Video playhead during a take moves only the picture; the music position stays on the take, so the recording is placed where it was recorded. The picture returns to the take's position while it plays. After **Stop recording** the playhead is linked both ways again.
- To stop, go back to Music Studio and choose **Stop recording**. The take is added as clips in one undo step, even if you switched studios while it ran.

![Music Video studio during a take: the picture follows the music and the top bar shows REC 0:07](images/record-video-monitor.png)

Limits: the badge only shows a take; arming and stopping stay in the Music Studio recorder. A window opened during a take shows the badge with the recorder's next status report (a fraction of a second). Tested on the null test device; real-interface lip-sync while recording is untested.

## Recording a track, bus or the master

Each recording strip has a **Source** list: an input (mono or a stereo pair), another track's output, a bus or aux return, or **Master**. Strip N records onto the N-th audio track (the first take adds it when it is missing).

1. Open **Mix** › **Tools: recorder…**. To print the whole mix, choose **Print the mix**: it adds a strip whose source is **Master**. It works without any audio input.
2. Or pick a source in a strip's **Source** list (Ctrl K **Record source…** jumps to it). A source that would feed back is listed but greyed out; hover it for the reason: a track cannot record its own output, or a bus it already plays into.
3. Arm the strip (**R**) and choose **Record**. The take becomes a clip on that strip's track, as with an input.

What is recorded:

- **Track or bus** — its signal after its fader, in stereo, including its effects. The track keeps playing as usual.
- **Master** — the master mix after the master effects. While the take runs, the recording track itself is left out of the mix, so the print never contains itself. Other tracks, and the buses it sends to, play as usual. It is back in the mix after **Stop recording**.
- Internal sources are placed by their plugin delay, not by the device latency, so the take lines up with what played. **M** (software monitoring) is off for them because they are already in the mix.

Limits: if a recorded track or bus is deleted during a take, the rest of that take is silent and a note after **Stop recording** says so. A folder has no output of its own, so it is not offered. While the project switches to a new mix, about 10 ms of the recording follows only the new mix.

![Recorder strips printing the master](images/record-sources.png)

If there is no input, open one in device setup. If capture reports lost frames/error, stop safely and retain the recovered data; do not treat a partial take as a clean recording. Lock, quit and sign-out coordinate a safe stop; after restart check recovery rather than assuming recording automatically resumed. Keep originals when protection conversion offers that option; deletion requires a separate explicit confirmation and safety checks.

The current development build fixes a final encrypted-flush failure when locking an app-encrypted profile during recording. Captured audio remains locked until you unlock; check **Keep recovered audio** afterward. The isolated native test-hook capture below recovered its entire one-second stereo take and stayed stopped after unlock. Physical input and power-loss behavior still need separate checks.

![Actual Music Studio after encrypted capture, lock and unlock](images/recording-after-lock.png)

Closing or locking a password-protected project now stops the recorder before its key is removed, including when you have already switched to another project. Open and unlock the original project to recover its protected audio. Locking another project can conservatively stop the current take too. A failed stop keeps the project key and reports the problem; retain the take for recovery.
If you lock while recording is still starting, the start is cancelled. Recording does not resume after unlock. A cancelled start can leave an empty recovery entry if no audio had reached the input yet; retained audio stays available for recovery. Wait for input setup to finish before starting again. The development checks cover cancellation during encrypted-store creation, transport setup and a delayed native start reply; they do not prove physical-device or power-loss behavior.

Locked recovery shows **Saved audio is locked**, with **Keep recovered audio** disabled until its protection is unlocked. Its duration is unavailable while locked; the card does not report zero seconds as a saved duration. The screenshot below is from an isolated native test-hook recording with a project key removed after its entire one-second stereo backlog was flushed.

![Actual locked recovery after safe project-key removal](images/recording-project-key-removal.png)

If the project or its protection changes while Stop is finishing, the returned audio is kept for recovery and is not inserted into the new project. Use the visible Record control to bind a new take to its document. If protected placement cannot finish (for example the profile is locked), a protected Stop leaves its saved audio visible under **Recorded audio is kept for recovery**. The isolated screenshot shows a real one-second stereo test-hook take; close/reopen/unlock and encrypted Keep were verified separately.

If a password/protection change finishes after you opened another document, the current document is left untouched. Open the original project to check the result. If protection changed but its autosave could not be confirmed, keep the original file and save again before continuing.

![Actual completed protected recording available for recovery](images/completed-recording-recovery.png)

## Record MIDI

1. In Music Studio, select a MIDI or instrument track and open a MIDI input in [device setup](devices.md).
2. Choose **Record MIDI** on the transport, or **Edit › Playback › Record MIDI on the selected track** (also Ctrl K). This arms the track, starts playback and begins the take. While a take runs, **Record MIDI** and Play are disabled and Stop is available.
3. Play, then choose **Stop**. The take is placed on the selected track as one undo step (**Edit > Undo** removes the whole take).

Opening another project, starting a new one, or closing the current project ends a live MIDI take immediately (the journal stays on disk for recovery). Prefer **Stop** first when you want the take placed in the project you are leaving.

![Actual Music Studio during a MIDI take](images/midi-record-live.png)

### Fold recorded notes to scale (optional)

Tick **Fold recorded notes to scale** next to the transport, then pick a key and scale. It is off by default. When the take is placed (a fresh take, or one offered by **Place it**), each out-of-key note moves to the nearest note in the scale. The raw recording on disk is not changed, so placing again without the option gives the original notes. The setting is remembered in the clip. Drum tracks are never folded. If two notes land on the same pitch and overlap, the longer one is kept with the louder velocity. Poly-pressure follows its note; other controllers are not changed. This does not change what you hear while you play (live monitoring through a fold is not available yet). Checked by unit tests only; no in-app screenshot yet.

### A finished take that was never placed

If the app was closed or crashed right after a take finished but before it was placed, the take is kept on disk. When you open the saved project again, Music Studio shows **A finished MIDI recording from an earlier session was not placed** with **Place it** and **Not now**. **Place it** adds the take as one undo step; **Not now** leaves it for later. Nothing is deleted either way. To see the offer again in the same session (for example after **Not now**), use **Media › Recover MIDI takes…** or Command Search (Ctrl K) and type “Recover MIDI”. Only takes made in that same saved project are offered; a project that was never saved has no stable identity, so its takes are kept but not offered. A take that was interrupted before it ended is never offered, and a locked profile offers nothing until you unlock.

![Actual Music Studio offering an unplaced MIDI take after restart](images/midi-recovery-notice.png)

![Command Search listing Recover MIDI takes after Not now](images/midi-recovery-ctrlk.png)

Checked in the app harness with a test MIDI source: recording, placing and undoing a take; quitting during a take in a PIN-protected profile (the take's journal stayed on disk with no plaintext MIDI, and recording did not resume after unlock); offering and placing a finished take after a restart; and suspending the native audio process during a take in a PIN-protected profile (the take was not reported as finished, the app did not hang, and no plaintext MIDI was on disk). Physical MIDI keyboards and a real Windows sign-out were not checked in the app. Those cases are covered by unit tests only.

Video-only projects never start the audio or MIDI services.

## Intentional lock versus a crash (MIDI)

An intentional lock, sign-out or quit first tries to save pending MIDI events securely for up to about a quarter of a second, then removes the key. If that save is late or fails, the profile still locks, the take is marked interrupted and no MIDI is written unencrypted. A crash, power loss or unexpected sleep gives no such chance, so recovery shows only what was already saved. After either case, check recovery rather than assuming the take resumed.

## Interface levels and evidence

Use current visible controls; three-level complexity is planned. The real fixture-only screenshot on [Music basics](basics.md) shows the current protected-placement/latency limit.1.6.6 QA verified capture/recovery/lock/protection subflows, not every input device or a completed whole musician journey. No new recording was faked for this page.
