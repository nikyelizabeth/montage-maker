# Multi-output instruments

Some instrument plugins (drum samplers, multi-timbral samplers, orchestral players) have more than one output. Music Studio can give each output its own mixer channel, so the kick, snare and hats of a drum plugin get their own fader, pan, effects, sends and output. Music Studio, plugin dialog of an instrument track.

## Give an output its own channel

1. Open the instrument track's plugins (the plug button on its mixer strip, or the track menu).
2. Choose a hosted instrument in the **Instrument** section. While it runs, an **Outputs** section shows one box per output the plugin has. If the plugin has a single output, there is no Outputs section.
3. **Output 1** always plays on the instrument track itself.
4. Tick **Output 2**, **Output 3**, … to give that output its own channel. A new aux channel appears in the mixer, named after the track and the output (for example "Drums Output 2"). It works like any aux channel: fader, pan, mute, solo, effects, sends and output.

![The plugin dialog of the track "Lead" with a multi-output instrument: Output 1 plays on the track, Output 2 is ticked and plays on the mixer channel "Lead Output 2" with a "Show in mixer" button beside it, Output 3 is off](images/multi-output-instruments.png)

5. Click **Show in mixer** next to an output's channel name to select that channel in the mixer and scroll the mixer to it. Nothing else opens; if the mixer is closed or the channel is hidden, the dialog tells you instead.

![The docked mixer scrolled to the selected channel "Lead Output 2", next to "Lead"](images/multi-output-instruments-mixer.png)

Untick an output to remove its channel. Each change is one step: **Undo** (Ctrl+Z) brings the channels back as they were. The channels never hold recorded audio, so removing one never deletes any of your recordings. Sends that other tracks made into a removed channel are removed with it, as when you remove any aux channel.

The outputs you turned on are saved with the project.

## What you hear

- Every output plays exactly in time with the others, to the sample. Plugin delay compensation includes each channel: an effect with latency on one output's channel delays the other outputs by the same amount, so the drum kit stays together.
- **Mix as WAV**, stems and other exports play the outputs the same way as playback.
- Which sounds go to which output is set inside the plugin (its own output or routing page). Music Studio does not change that.
- A few plugins do not accept several outputs at once. They then run with their main output only, the plugin dialog says how many outputs the plugin turned on (once the restarted instrument has reported it), and the channels after that stay silent.
- Turning outputs on or off restarts the instrument once; its current settings are kept.

Up to 8 outputs per instrument are supported (Output 1 on the track and up to 7 extra channels). Each output is stereo.
