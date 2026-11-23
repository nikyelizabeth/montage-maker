# Monitoring, headphone mixes and talkback

**Monitoring** lives in the Music Studio **Mixer**, under **Tools: recorder, monitoring, metronome, tuner**, next to the recorder. It has three boxes: **Speakers**, **Cue mix** and **Talkback** (closed until you click its heading). It only changes what you hear while you work: nothing here enters the tracks, the mix or an export. Hover a control for a short explanation.

![Actual Monitoring panel in the Mixer Tools area](images/monitoring-panel.png)

## Monitoring bar (Mix page)

On the **Mix** page a slim **Monitor** bar stays visible under the mixer's filter row, so the everyday monitoring controls are always one click away. It drives the same settings as the Tools panel below; changing one updates the other.

- **A · Main / B · Alt**: the speaker set. **Dim**, **Mono** and **Mute** work as described under *Speakers*.
- **Out**: the audio output that is open now (for an ASIO driver its name, otherwise the driver type), the output pair and the sample rate. It says *No device open* or *Device lost* when there is none. Click it to open **Audio device setup**.
- **Cue 1**...**Cue 4**: pick a headphone mix; the slider next to them sets that cue's level. Hover a cue to see its output pair.
- **Talkback**: click to talk to the chosen cues, click again to stop; it reads **Talkback · ON** while you talk. It stays disabled until a talkback mic is chosen (hover it to see why).
- **Set up…** opens Tools, where speaker trims, cue sends, the talkback mic and solo mode live.
- Ctrl K: **Speakers A/B (Main/Alt)** switches the speaker set.

The bar appears only when recording and monitoring are available, and only on the Mix page of the main window (not in the docked mixer under the arrangement, nor in a popped-out mixer window). Showing it never starts the audio engine.

## Speakers

- **Main / Alt** chooses the speaker set; **trim** matches their loudness.
- **Dim** lowers the speakers (by 20 dB) without losing your level. **Mono check** plays the speakers in mono. **Mute speakers** silences them; headphone mixes keep playing. All three act on everything the speakers play (song playback, monitored inputs, solo), never on bounces or exports. The device test tone is not dimmed.
- Ctrl K: **Speakers dim on/off**, **Mono check on/off**, **Mute speakers on/off**.

## Speaker setup (speaker map, trim, delay, sub)

Open **Main speaker setup** (or **Alt speaker setup** while Alt is chosen) at the bottom of the Speakers box. Each speaker set has its own setup, so Alt can be a second pair on other outputs.

- **Left output / Right output / Sub output**: the device output each speaker is connected to (*Out 1*...*Out 16*), or **Not used**. By default Left plays Out 1, Right plays Out 2 and there is no Sub.
- **Trim** (per speaker, -24 to +12 dB): matches the loudness of one speaker to the others.
- **Delay** (per speaker, 0 to 20 ms): delays a nearer speaker so its sound reaches you at the same time as the farthest one. The readout shows the distance it stands for (1 ms is about 34 cm). Measure each speaker's distance to your listening position and give each nearer speaker the difference in distance divided by 0.343 m per ms.
- **Bass management** (needs a Sub output): the lows of Left and Right go to the Sub, and Left and Right play only above the **Crossover** (40 to 200 Hz, 80 Hz by default). The split uses a 24 dB per octave crossover whose two halves add back to the full sound, so nothing is lost or doubled at the crossover. Without bass management the Sub stays silent (a stereo mix has no separate low-frequency channel).

![Main speaker setup with a Sub on Out 3 and bass management at 80 Hz](images/monitoring-speaker-setup.png)

The summary line says **(custom)** once a set differs from the default. Changing a delay restarts that speaker's delay, so you may hear a short gap.

**Your mix is never changed.** The speaker setup only changes what the speakers play. The mix, bounces, recordings, captures and every export are taken before it, and with the default setup the outputs are exactly what they were before. Headphone cue mixes keep their own output pairs and are not affected. A device with only one output always plays the mix in mono (Left and Right added at half level) and ignores the speaker setup. While a round-trip latency measurement runs, the measurement signal goes straight to Out 1 and Out 2.

## Downmix rules (what the speakers get from a wider mix)

The speakers always receive a stereo mix. When the song's master is a surround format (LCR, 5.1, 7.1 or 7.1.4, see [Surround panner](surround-panner.md)), the engine folds it to stereo before the speaker setup:

- **L** and **R** stay as they are.
- **C** goes into both Left and Right at -3 dB.
- Every left surround, side, rear or height speaker goes into Left at -3 dB; every right one into Right.
- **LFE** is dropped (it is not sent to the Sub).

The fold is not level-normalised: loud content in many channels at once can sum above 0 dBFS, so leave some headroom on the master. Playing a surround mix on real surround speakers (one output per speaker) is not available yet.

## Solo mode (In place, AFL, PFL)

**Solo mode** in the Speakers box decides what a track's **S** (Solo) button does while you play:

- **In place** (default): only the soloed tracks are heard, exactly as when you export with tracks soloed.
- **AFL** (after-fader listen): the mix keeps playing unchanged and the speakers play the soloed tracks *after* their faders, so you hear them at their mix level. The panel shows *Speakers play the solo bus* while a track is soloed.
- **PFL** (pre-fader listen): the same, but *before* the faders, so you hear a track even when its fader is down.

AFL and PFL only change what the speakers play. Headphone cue mixes, the mix itself and every export stay the same: exports and bounces always use the in-place solo rule. Ctrl K: **Solo mode: In place / AFL / PFL** steps through the three.

## Solo safe on returns

**Returns** (aux strips) stay **solo safe** by default: when you solo a track that sends into a return, the return keeps playing so you still hear the effect. Soloing the return itself never mutes that return. A return whose solo safe is on shows a small green dot and outline on its **S** button; with solo safe off the button looks like any other strip's. To change it, open the strip's **⋯** menu and choose **Solo safe**, or **Ctrl+click** (Cmd+click) the **S** button. With solo safe off, the return follows ordinary solo and mutes when another strip is soloed. The setting is saved with the project and is one Undo step.

![Return 1 has solo safe on (green dot and outline on S); Return 2 has it off](images/solo-safe.png)

## Feedback guard

**Mute on feedback** is on by default. When a monitored microphone keeps getting louder together with the speakers, the speakers are muted and a message appears. Lower the level or use headphones, then choose **Resume speakers**. When input and output are the same device, a warning appears before you monitor.

## Cue (headphone) mixes

Up to four cue mixes, each on its own output pair.

1. Choose a **Cue mix** (1-4), then an **Output** pair (for example *Out 3/4*). A cue with **No output** stays silent and says *Not sent anywhere: choose an output*.
2. Set each input's level into the cue (**Off** = not sent). **Pre** sends it before that input's fader, so the cue level does not follow the mix.
3. **Cue level** and **Mute cue** act on the whole cue.
4. **Hearing limiter** (on by default) keeps the cue below the **Limiter ceiling** (-6 dB unless you change it).

Inputs appear here once the recorder has its inputs set up; until then the cue shows *Add record inputs to send them to this cue*. See [Record audio](recording.md).

## Talkback

1. Open **Talkback**, pick the **Talkback mic** input and tick the cues it should reach (**To cue 1**...). **Talk** stays disabled until a mic is chosen.
2. Hold **Talk** (mouse, Space or Enter) to speak; with **Latch** on, one press turns it on and the next turns it off. Without Latch, talkback also stops when the button or the window loses focus (for example Alt+Tab), so it never stays on by accident.
3. **Dim speakers while talking** lowers the speakers while you talk.
4. Ctrl K: **Talkback on/off**.

## Limits

Settings belong to this window and are not saved in the project (the speaker setup included). Hardware (direct) monitoring on your interface is outside the app and is not affected by mute, solo or the feedback guard. The output pair list offers the first 16 outputs; a pair the device lacks is refused by the engine.
