# Meters and scopes

Two places show level in the Music Studio mixer:

- **Strip meters** on every track, group, return and instrument strip. How they look is set once under **Mixer › Tools › Meters**.
- **Scopes** for the master output under **Mixer › Tools › Mastering › Scopes**: K-meter, phase correlation, balance, mid/side, a 1/3-octave spectrum and a goniometer.

Everything here is display only. It never changes the sound, the project or an export, and the analysis never runs on the audio thread.

![Meter options and strip meters](images/meters-options.png)

## Meter options (Mixer › Tools › Meters)

| Option | Choices | What it does |
|---|---|---|
| Meter type | Peak + RMS (default), Peak, RMS, VU, K-20, K-14, K-12 | Which bars each strip shows. Peak = every sample peak (left and right). RMS = average level of the louder channel. VU = a VU-style average that reaches 99 % of a steady level in 300 ms; 0 VU = -18 dBFS RMS. K-20/14/12 = K-system scale: 0 = -20 / -14 / -12 dBFS RMS. |
| Fall | Fast (40 dB/s), Medium (20 dB/s, default), Slow (8 dB/s) | How fast a bar falls after a peak. A new peak always shows at once. |
| Peak hold | Off, 1.5 s (default), 3 s, Until reset | How long the thin hold line stays. **Until reset** keeps it until you click the strip's clip indicator. |
| Pre-fader | off (default), on | Off: strips show the level after the fader (what the strip sends on). On: strips show the level just before the fader (after input trim, pan and the effects), so a strip still moves when it is muted or its fader is all the way down. The switch becomes available the first time the audio engine reports pre-fader levels (play something once); it is then remembered. |

The strip readout under the meter follows the type: dB for Peak and RMS, VU units for VU, K units (for example `+2.0 K-14`) for the K scales. With Pre-fader on, the bars and this readout show the pre-fader level. The max-peak readout and the clip indicator always use the post-fader sample peak (what leaves the strip).

**Open it from anywhere:** Ctrl K › **Meter options** opens Mixer › Tools and moves to Meters. Ctrl K › **Mastering: loudness and scopes** turns the master analysis on or off.

The options are a per-profile view preference: every project opens with the same choice.

## Scopes (Mixer › Tools › Mastering)

![Mastering scopes](images/meters-scopes.png)

Turn on **Loudness and scopes** while the audio engine is running (play something). The same switch drives the loudness readout (integrated LUFS, true peak) above it. It turns off again when you leave the mixer. If the engine is not running, the switch shows why and nothing is measured; the engine is never started just for metering.

| Scope | Reading |
|---|---|
| K-meter | RMS of the louder channel over 600 ms, on the chosen K scale (K-20, K-14 default, K-12). Also shows RMS left/right in dBFS and the VU-style level. A full-scale sine reads -3 dBFS RMS. |
| Phase | Correlation of left and right (300 ms): **+1** = mono, around **0** = wide, **below 0** = out of phase (parts cancel when played in mono). The thin line marks the lowest value since the scopes were turned on. `—` = no signal on one side. |
| Balance | Energy left vs right: "centre", or "40 % left" etc. |
| Mid / Side | Level of (L + R) / 2 and (L − R) / 2 in dBFS. A mono mix has no side (`—`). |
| Spectrum | 31 bands from 20 Hz to 20 kHz (1/3 octave, ISO centres), mean of left and right, top = 0 dBFS, guide lines at 100 Hz, 1 kHz and 10 kHz. |
| Goniometer | The last few milliseconds of audio as dots: a vertical line is mono, a wide cloud is wide stereo, a horizontal line is out of phase. |

## Accuracy

Measured by the built-in test (`npm run test:scopes`, closed-form sine cases): RMS and mid/side within 0.05 dB, VU within 0.1 dB, correlation within 0.01 (0.02 for quadrature), balance within 0.01, spectrum band level within 0.5 dB at 44.1, 48, 96 and 192 kHz. Bands above half the sample rate stay empty.

## Platforms

Windows: tested. macOS and Linux: the analysis code is plain C++ and the panel is shared, but neither is tested yet.

## Strip GR, width and phase (Mix view)

Each mixer strip shows three extra readouts under the pan knob (MixerV2):

| Readout | Source | When it shows a number |
|---|---|---|
| **GR** | Deepest live gain reduction from the strip's inserts (`meters.gr`) | While the audio engine reports that array for the strip |
| **WIDTH** | Per-channel stereo-width meter from the host | Not available yet — always **—** (never estimated from L/R peaks) |
| **PHASE** | Phase correlation (−1…+1) | On **Master** only, while **Loudness and scopes** is on (same correlation as Scopes). Per-track phase stays **—** until the engine exposes it |

A missing reading is always **—**, never a made-up 0. The vertical GR bar beside the peak meters follows the same rule: it shows a live bar only when `gr` is present; otherwise it shows **—**.

## Limits

- The Pre-fader switch stays unavailable on a new profile until something has played once (the levels come from the audio engine, never estimated from the fader).
- Scopes cover the master output only, not single tracks.
- Per-track width and phase meters wait on host fields; Master phase reuses scopes correlation.
- See also [Mastering panel](mastering.md), [Loudness targets](loudness-targets.md) and [Monitoring](monitoring.md).
