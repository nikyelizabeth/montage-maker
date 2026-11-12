# Processing threads (multicore mixing)

**Processing threads** sets how many CPU cores mix your tracks while a song plays in Music Studio and the Music Video studio. With more than one thread, tracks that do not depend on each other (for example the tracks feeding different buses) are mixed at the same time on several cores, and buses and the master wait for their inputs. Built-in instruments render on the same threads as their tracks.

The sound is **identical at every setting**: one thread and sixteen threads give the same samples, bit for bit, and exports are not affected. The setting only changes how much CPU time one audio buffer needs, which matters with many tracks, heavy effects or small buffer sizes.

## Use it

1. Open **Audio device setup…** (Command Search: type *Processing threads* or *Audio device setup*), or **Settings > Audio & MIDI**.
2. Choose **Processing threads**:
   - **Auto (recommended)**: the app picks the number for this computer and buffer size.
   - **1 (single)**: everything is mixed on the audio thread, as in earlier versions.
   - **2** up to one less than the number of logical cores of this computer: that many threads in total (the audio thread plus helpers).
3. The choice is saved with your profile. It takes effect the next time the audio device opens (choosing another device, sample rate or buffer size, or starting the app). Until then the window shows **Applies the next time the audio device opens.**

![Audio device setup with Processing threads set to 4](images/processing-threads.png)

![The same setting in the Light theme](images/processing-threads-light.png)

## What Auto does

Auto uses one thread on computers with fewer than 4 logical cores. Otherwise it adds helper threads: up to one less than the physical cores (counted as half the logical cores), at most 4 helpers at buffer sizes of 64 frames or less and at most 8 above. On a 20-core test computer that is 5 threads at 64 frames and 9 threads at 128 frames and more.

Measured on that computer with nothing else running (64 tracks, half of them with an instrument, EQ and compressor on every track, 60 seconds of playback, editing and seeking): no dropouts with one thread or with Auto, and the busiest audio buffer needed about half the CPU time with Auto (peak load 69% → 33% of the time available at 64 frames, 64% → 43% at 128 frames).

## When to lower it

- Other programs (a video call, a game, a second audio app) need CPU time while you play: choose fewer threads.
- You hear dropouts (**Dropouts per minute** in **Advanced: latency & dropouts** stays above 0) with a high number of threads on a laptop in power-saving mode: try **1 (single)** or **2**, then a larger buffer size.
- A song with only a few tracks gains nothing from more threads.

## Limits

- Export, bounce and freeze render offline on one thread; they are already faster than real time and give the same file at any setting.
- The number of threads is capped at 16 and at one less than the logical cores of the computer. A value saved on a bigger computer stays listed so it is not changed silently; the engine uses at most what this computer has.
