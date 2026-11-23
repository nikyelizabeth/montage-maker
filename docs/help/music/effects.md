# Built-in effects: editors, presets and A/B

Every built-in effect on a mixer strip (EQ, parametric EQ, high-pass, low-pass, compressor, limiter, gate, delay, reverb, convolution reverb, chorus, flanger, saturation, utility, de-esser, multiband compressor, amp, cabinet) has an editor. The de-esser is described in [Channel strip: de-esser, saturation and strip presets](strip-de-esser.md), the multiband compressor in [Multiband compressor](strip-multiband.md), outboard gear in [Hardware insert](hardware-insert.md), and amp / cabinet / vocal chains in [Amp, cabinet and vocal chains](amp-cabinet-vocal.md). It opens under the effect in **Effects on <track>**, the dialog a strip's effect rows open (see [mixer basics](basics.md)). One editor is open at a time.

![The parametric EQ editor: response curve with six band nodes and the high-/low-pass handles, then one row per band (shape, frequency, gain, Q)](images/fx-editor-eq.png)

## Open an editor

- Click a built-in effect row on a mixer strip (for example **EQ** or **Comp**): the dialog opens with that effect's editor open.
- In the dialog, click an effect's name to open or close its editor. **+ Insert** adds an effect and opens its editor; a factory preset from the same list is added with its editor closed, so click its name to open it.
- Ctrl K **Open effect editor** (also **Edit › Mixer**) opens the editor of the effect you are editing, or else of the first built-in effect on the selected track. **Edit › Mixer** also has **Effects and sends…**, **Bypass effect**, **Save effect preset…** and **Compare A/B**.

## Quick / Standard / Pro detail

The **Detail** control at the top of **Effects on <track>** chooses Quick, Standard or Pro presentation for Music effect surfaces. It never changes the song. When settings differ from an effect’s defaults, Quick and Standard still show them and mark the effect with **●**; its open editor shows a one-line **● Custom settings** with a **?** that explains it (see [Quick, Standard and Pro detail](ux-levels.md)). Every effect command stays findable in Ctrl K.

## Change settings

- **Knobs**: drag up/down (hold Shift for fine moves), or focus a knob and press the arrow keys (Page Up/Down for bigger steps, Home/End for the lowest/highest value, Enter for the default). Frequencies and times move on a log scale, the same way their automation lane does. Double-click a knob to reset it.
- **Lists and buttons**: shapes, slopes, note values and modes are lists or segmented buttons; on/off settings are switches.
- **Dry/wet** mixes the processed sound with the original.
- Each knob gesture (one drag, one held key, one wheel run) or each pick is **one Undo step**.
- The header has **Presets ▾**, **A**/**B** and **Reset** (every setting of this effect back to its default).
- Bypass an effect with its **●** button in the effect row, or Ctrl K **Bypass effect** (one Undo step).

## The parametric EQ curve

The curve shows the EQ's response (its settled shape; there is no live spectrum).

- Drag a numbered node to change that band's frequency (left/right) and gain (up/down). Alt-drag or the wheel changes its Q (width).
- Focus a node with Tab and use the arrow keys: Left/Right = frequency, Up/Down = gain, Page Up/Page Down = Q (Shift for fine steps), Home = that band's default frequency, gain and Q.
- The triangles at the left and right edges are the high-pass and low-pass filters: drag them, or use Left/Right.
- A band's **shape** list (Off, Bell, Low shelf, High shelf, Notch) switches it on or off; the high-/low-pass **slope** list does the same for the filters.

## Dynamics: compressor, limiter, gate

The compressor, limiter and gate editors start with a **transfer curve**: input level (across) against output level (up). The bend sits at the threshold (the limiter's flat top is its ceiling), and the knee and ratio shape it as you turn the knobs. Next to it, the **GR** meter shows how far the effect is turning the sound down right now (bar and dB value); it reads **–** while there is no live reading (see [Limits](#limits)).

- **Detector** (Peak / RMS) and **Key input** (Self / External) are segmented buttons: click one, or Tab to the group and use Left/Right. **Key source** (next to Key input) picks the track whose sound drives the detector, for example the voice that ducks the music ([how](strip-mid-side.md#duck-music-under-a-voice)). The key is what you hear from that track (after its effects and fader): a muted source gives no key, so nothing is ducked. **External** with no source (None) keys from the effect's own input.
- **Stereo mode** (Stereo / Mid only / Side only, also on the parametric EQ) processes the whole signal, only the mid or only the side: see [Channel strip: mid/side and strip thumbnails](strip-mid-side.md).
- The limiter's **Peak mode** chooses **Sample** (sample peak) or **True peak**; hover a button for its full name. In True peak mode the curve and the Ceiling knob both read the ceiling in **dBTP** (in Sample mode the knob reads dBFS, same number), so a -1 dBTP ceiling also catches peaks between samples. The factory presets **Master limiter -1 dBTP** and **Streaming limiter -1 dBTP** use it.
- **Oversampling** (1x / 2x / 4x / 8x, compressor and limiter, like the saturation's) runs the effect at 2, 4 or 8 times the sample rate. Fast attack and release settings then stop adding harsh, out-of-tune tones in the highs (on a 10 kHz tone with a very fast compressor, 8x is about 30 dB cleaner than 1x), and the limiter also sees peaks between samples. Each step adds a short delay that the mixer compensates (compressor 43 / 50 / 53 samples, limiter about one more), and costs CPU: **8x does about eight times the work of 1x**, so keep it for the master or a few busses. 1x is the default and sounds exactly like effects made before the choice existed. In True peak mode at 2x to 8x the limiter holds the dBTP ceiling on music; on extreme full-band noise pushed far into it the true peak can end up to about 0.15 dB over, so for strict delivery specs use True peak at 1x or set the ceiling 0.2 dB lower.

![The limiter editor: transfer curve with the ceiling, the empty GR meter, Ceiling, Release and Input gain knobs, and Peak mode set to True peak](images/fx-editor-limiter.png)

## Time: delay, reverb, chorus, flanger

- **Tempo sync** (a switch) locks the delay time, or the chorus/flanger rate, to the project tempo; **Note value** picks the length (1/4, 1/8 dotted, 1/16 …). The line next to Note value says what it works out to, for example **1/4 = 500 ms at 120 BPM**. It uses the tempo in force at the playhead (on a tempo ramp, the BPM where the ramp starts) and names that BPM. With no project tempo it says so and the **Time** (or **Rate**) knob is used instead. While sync is on, the Time (or Rate) knob is dimmed: it does not change the sound then, but you can still turn it (or Tab to it) to set it for when sync is off; hover it for the reason.
- The reverb editor draws its **decay**: pre-delay first, then the tail falling 60 dB over the **Decay time**, labelled **RT60** with the same value as the knob. Below 0.2 s there is no fixed decay: the editor says **Tail length follows Size**, and Size and Damping set the tail.
- The reverb's **Low cut** and **High cut** read **Off** where they have no effect: Low cut below 20 Hz, High cut below 1000 Hz (0, the default, is off).

![The delay editor in the Light theme with Tempo sync on: the Time knob dimmed and "1/4 = 500 ms at 120 BPM" next to Note value](images/fx-editor-delay.png)

![The reverb editor with a 2 s decay: the decay curve labelled RT60 2.00 s above the Size, Damping, Width, Pre-delay and Decay time knobs](images/fx-editor-reverb.png)

## Convolution reverb

**Convolution reverb** places the track in a recorded-style space: the sound is combined with an *impulse response* (the "echo fingerprint" of a room). Pick it from **+ Insert** like any other effect.

- **Impulse response** picks one of six built-in spaces: **Small room**, **Studio room**, **Concert hall**, **Cathedral**, **Plate** and **Spring**. They are made by Montage Mirage itself, so they sound the same on every computer and need no download. Changing it while playing fades from the old space to the new one (about 50 ms), without a click.
- **Pre-delay** (0–200 ms) waits before the reverb starts, which keeps a voice clear in front of the room.
- **Decay trim** (10–100 %) shortens the space: it keeps that share of the impulse response and fades the end out.
- **Width** (0–200 %) narrows or widens the reverb; 100 % is the space as made.
- **Low cut** and **High cut** thin out the reverb's lows or darken its highs. At 0 the knob reads **Off** (Low cut below 20 Hz and High cut below 1000 Hz also have no effect).
- **Output gain** sets the reverb's level; **Dry/wet** mixes it with the original (new inserts start at 25 % wet).
- The editor draws the space's **decay**: pre-delay, then the tail falling 60 dB over the space's reverb time, ending where Decay trim cuts it. The label names the space and how long it is.
- Six factory presets cover the spaces: **Vocal room**, **Drum room**, **Concert hall**, **Vocal plate**, **Cathedral (long)** and **Guitar spring**.
- Pre-delay, Width, Low cut, High cut, Output gain and Dry/wet can be automated. The space and Decay trim cannot: changing them rebuilds the reverb.
- The effect delays its track by 128 samples (under 3 ms at 48 kHz); the mixer lines every other track up with it automatically, and exports drop that delay, so the export lines up with your timeline.

### Your own impulse response

You can use an impulse-response file of your own instead of a built-in space:

1. Open the convolution reverb's editor and set **IR source** (under the decay drawing, first on the row with the import button) to **Own file**. Until a file is chosen the editor says *No impulse response file is chosen yet; the built-in space plays.*
2. Press **Import impulse response…** next to it and pick the file. Ctrl K **Import impulse response…** does the same for the convolution reverb you are editing (else the first one on the selected track), opening its editor first when needed.
3. The editor shows what plays: the file name, its length and its layout, for example *Hall IR stereo.wav · 1.50 s · stereo*. The import is one Undo step.

![The convolution reverb editor with IR source set to Own file and the imported file shown as Hall IR stereo.wav · 1.50 s · stereo](images/fx-conv-ir-own-file.png)

- Files: **WAV** or **AIFF**, **mono**, **stereo** or **4-channel true stereo** (left to left, left to right, right to left, right to right), at most **12 seconds**. Any other file is refused with the reason under the button, and the reverb keeps what it had.
- The file becomes part of the project like an imported audio clip. In a protected project it is stored as protected project media and only decrypted in memory, never written to disk unencrypted.
- If the file cannot be used later (missing from the project, or no longer one of the layouts above), the reverb never goes silent: the built-in space chosen in **Impulse response** plays and the editor says why.
- What you hear while playing and what **Export mix** writes are the same.
- With a usable own file, the decay drawing labels that file (name · length) and draws a plain decay to its end. While **IR source** is **Own file**, the built-in space picker is labelled **Fallback space** (it stays enabled and plays when the own file cannot be used).

![A 3-channel file refused in the Light theme: Impulse responses must be mono, stereo or 4-channel true stereo; this file has 3 channels](images/fx-conv-ir-refused.png)

### Measure a room

**Measure a room…** (under Import impulse response…) records a real room with your speaker and microphone and saves it as a space; **Saved space** then lists the project's spaces for every convolution reverb. See [Acoustic Space Designer](acoustic-space-designer.md).

## Utility

**Utility** has its Gain, Balance, Width and Dry/wet knobs on one row and, below them, switches for **Invert left**, **Invert right**, **Mono**, **Swap left / right** and **DC filter**. Its invert switches flip one channel inside the effect; the mixer strip's own **Invert polarity** button is a separate, track-level control.

![The Utility editor: Gain, Balance, Width and Dry/wet knobs on one row, the five switches on the row below](images/fx-editor-utility.png)

## Presets

**Presets ▾** lists the factory presets for this effect type, then your own presets.

- Pick one to load it (one Undo step).
- **Save as preset…** asks for a name and saves the current settings to your profile (Ctrl K **Save effect preset…** does the same for the effect you are editing).
- **Import preset file…** adds a preset file to your presets.
- **Rename preset…**, **Export preset file…** and **Delete preset…** appear when you have presets of your own for this effect type. Each opens a small form under the header: pick the preset in **My preset**, then **Rename** (type the new name), **Export…** (choose where to save the file) or **Delete** (the form asks first; deleting cannot be undone). Factory presets cannot be renamed or deleted. Export is refused on a protected profile.

## Compare A/B

**A**/**B** keeps two versions of the settings while the editor is open. The first press makes **B** a copy of **A**; change B, then press again to hear A. Each switch is one Undo step ("Compare A/B"). The second version is not saved with the project: closing the editor keeps only the settings you are hearing. Ctrl K **Compare A/B** does the same for the effect you are editing.

![The compressor editor in the Light theme: transfer curve, gain-reduction meter, knobs, key input and detector buttons](images/fx-editor-compressor.png)

## Automation lanes

Right-click a knob (or focus it and press **Shift+F10** or the Menu key; the first entry then has the focus, arrows move between entries and Escape closes just the menu) for:

- **Show automation lane**: adds that parameter's lane to the track at the current value. It reads **Automation lane shown** when the lane already exists, and is not offered for mode switches (they cannot change while playing). Dry/wet has a lane too.
- **Reset to default**: that one parameter.

See [automation](automation.md) for drawing and recording moves.

## Mix a song with built-in effects and export it

You need no plugins. A worked example (checked end to end in the app): a vocal track with **Vocal presence (parametric)** then **Vocal leveler**, a drum track with **Noise gate (drums)** then **Gentle warmth**, a bus with **Quarter echo** then **Plate-ish**, and **Master limiter -1 dBTP** on the master. Add each one from **+ Insert** in the track's **Effects on <track>** dialog, then right-click a parameter and choose **Show automation lane** to automate it.

![A song with built-in effects on three tracks and the master, and an automation lane under the vocal track](images/song-with-builtin-fx.png)

- **Export mix** includes every effect and every automation lane: what you hear while playing is what the file contains (the real-time and the exported mix were compared sample by sample and are identical).
- **Save** keeps the effects, their settings and the automation lanes with the song; reopening restores them all.
- The master limiter at **-1 dBTP** keeps the exported file at or below that level in this example (measured true peak -1.05 dBTP).

## Limits

- The limiter holds its ceiling at 100% dry/wet, even against a large overload: with four hot tracks about 11 dB over a -1 dBTP ceiling the exported file measured -1.06 dBTP. Below 100% dry/wet the unlimited dry signal is mixed back in, so peaks can go above the ceiling; keep a master limiter at 100%.
- The GR meter shows the engine's live reading while the audio engine runs (about ten updates a second); with the engine stopped or not reporting that track it reads **–** rather than a made-up value.
- With an editor open at 1366 x 768 the whole dialog scrolls; a fix that keeps the dialog's buttons in view is planned.
- Music Studio is behind the development `musicStudio` flag.
