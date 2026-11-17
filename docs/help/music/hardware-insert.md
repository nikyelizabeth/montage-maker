# Hardware insert

A **Hardware insert** puts outboard gear (a hardware compressor, an EQ, a guitar pedal, a tape machine) into a track's effects, like a built-in effect. The track's sound leaves your audio interface on two outputs, goes through the gear, and comes back on two inputs. **Ping** measures how long that trip takes, and the mixer delays the other tracks by the same time, so the processed track stays in time with them.

Add it from **+ Insert** in **Effects on <track>** (pick **Hardware insert**). On the mixer strip it shows as **HW**.

![Effects on Guitar in the Light theme: the Hardware insert editor with Send to "Outputs 3-4", Return from "Inputs 1-2", Round trip "Not measured" with the Ping button and the warning "Not compensated: press Ping with the device connected", the Send level and Return level knobs at 0.0 dB, Channels Stereo / Mono and Dry/wet 100 % wet](images/hardware-insert.png)

## Connect and measure

1. Connect the interface outputs you choose under **Send to** to the gear's input, and the gear's output to the inputs you choose under **Return from**. Turn direct monitoring for those inputs off on the interface.
2. Open the music workspace with that interface as the audio device (Settings › Audio & MIDI), with an input device chosen.
3. Lower the monitor level (speakers or headphones) before you ping: Ping plays a short click on the send outputs, which can be loud into real outboard gear or into the room when the send uses your monitor outputs. Then press **Ping**. The click is recorded on the return inputs. The result shows as **Round trip**, for example *812 samples (16.9 ms at 48 kHz)*. It is one **Undo** step.

| Control | What it does |
|---|---|
| **Send to** (Outputs 1-2 … 31-32; Mono: Output 1 … 32) | Where the track's sound leaves the interface. **Outputs 1-2** are usually your speakers: the send is then heard there too (the picker says so). |
| **Return from** (Inputs 1-2 … 31-32; Mono: Input 1 … 32) | Where the gear's sound comes back. |
| **Round trip** + **Ping** | The measured delay through the interface and the gear. Until you ping, it reads **Not measured** and the track is not compensated (it plays late by the round trip). Choosing another send or return clears it: ping again. |
| **Send level / Return level** (-24–24 dB) | Level into the gear and back from it. Both can be automated. |
| **Channels** (Stereo, Mono) | Mono sends the left and right mixed on one output and returns one input on both sides (for mono gear). |
| **Dry/wet** | Blend of the track without and with the gear (the dry part is delayed by the same round trip, so the blend has no comb effect). |

- If the round trip was measured at another sample rate than the device now runs at, the editor says **Measured at 44.1 kHz; the device runs at 48 kHz. Ping again.**
- **No signal came back**: the click did not arrive on the return inputs. Check the cables, that the gear is on and passes sound, the channel numbers, and that the levels are not at their minimum.
- A bypassed hardware insert sends nothing and keeps its delay, so switching it on and off does not shift the track.
- Two hardware inserts on the same send outputs: only one of them is sent (one writer per output); give each its own outputs.

## Bouncing and exporting

The gear can only process in real time. **Bounce** and **Freeze** of a track with a hardware insert switch to **Real-time** automatically and compensate the measured round trip (see [instruments](instruments.md)). A mix export renders faster than real time without the interface, so the hardware insert passes the track through unprocessed (still lined up). Bounce the track first if the export must contain the gear's sound.

## Measured accuracy

Checked on every build (native test "R12b-hardware-inserts", 0, 1 and 3 mixer threads): through a simulated cable from outputs 3-4 back to inputs 1-2 with a 300-sample round trip, the track with the hardware insert lines up with a dry track exactly (bit for bit) once the round trip is entered; mono, bypass (still 300 samples late) and the export without a device (the same as without the insert) agree too, and nothing is allocated on the audio thread. The real audio engine pings outputs 3-4 through its test cable and measures exactly the 777 samples it was given; the mixer then reports 777 samples of compensation.

## Limits

- The pickers list channel numbers, not the interface's own channel names.
- Ping and the hardware path were tested with the engine's simulated cable; a ping through real outboard gear has not been measured yet (it needs the gear connected).
- The export does not contain the gear's sound (see above).
- Music Studio is behind the development `musicStudio` flag.
