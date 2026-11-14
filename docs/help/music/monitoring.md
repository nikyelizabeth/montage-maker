# Monitoring, headphone mixes and talkback

**Monitoring** lives in the Music Studio **Mixer**, under **Tools: recorder, monitoring, metronome, tuner**, next to the recorder. It has three boxes: **Speakers**, **Cue mix** and **Talkback** (closed until you click its heading). It only changes what you hear while you work: nothing here enters the tracks, the mix or an export. Hover a control for a short explanation.

![Actual Monitoring panel in the Mixer Tools area](images/monitoring-panel.png)

## Speakers

- **Main / Alt** chooses the speaker set; **trim** matches their loudness.
- **Dim** lowers the speakers (by 20 dB) without losing your level. **Mono check** plays the speakers in mono. **Mute speakers** silences them; headphone mixes keep playing.
- Ctrl K: **Speakers dim on/off**, **Mono check on/off**, **Mute speakers on/off**.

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

Settings belong to this window and are not saved in the project. Hardware (direct) monitoring on your interface is outside the app and is not affected by mute, solo or the feedback guard. The output pair list offers the first 16 outputs; a pair the device lacks is refused by the engine.
