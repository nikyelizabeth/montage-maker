# Loudness targets (platforms)

Montage Mirage has one-click loudness targets for the main music, podcast and broadcast platforms. Turn on **Normalize loudness** in the Mixer's Master section, then pick a target. The preview and the export both bring the whole mix to that level, at most +20 dB, and never change your own levels.

The readout under the picker shows the measured loudness (once the mix is measured), the change normalization will apply, and a note about what the platform tends to do. Normalization does not check true peaks: the limiter keeps sample peaks below -1 dBFS, and you should still check your true-peak ceiling with an external meter.

## What each target means

Loudness is measured as integrated **LUFS** (same idea as **LKFS**). Platforms often change **playback gain** so tracks and shows sit at a similar level. They usually do **not** rewrite your file. A louder master is turned down; a quieter one may be turned up only if there is peak headroom.

| Target | Aim for (integrated) | True-peak ceiling | What the platform tends to do |
|---|---|---|---|
| Music streaming, Normal | -14 LUFS | Below -1 dBTP (-2 if louder than -14) | Playback to -14 LUFS; a louder setting exists for premium plans; some devices skip normalization |
| Video streaming (working target) | -14 LUFS | Prefer -1 dBTP or lower | The platform publishes no creator LUFS number; its volume setting is for viewers |
| Music streaming (working target) | -16 LUFS | At least 1 dB of headroom | Matches song loudness; the platform publishes no music LUFS figure |
| Podcast | -16 LKFS (plus or minus 1) | -1 dB FS or lower | Podcast platforms ask for about -16 LKFS before publishing |
| Broadcast, EBU R 128 | -23.0 LUFS | -1 dBTP or lower | Programme loudness for European broadcast |
| US TV, ATSC A/85 default | -24 LKFS | -2 dBTP | US TV exchange without other loudness metadata |

Full sources, fetch dates and notes: [loudness-targets-sources.md](../../benchmarks/loudness-targets-sources.md).

## Use it (today)

1. Open the Mixer and tick **Normalize loudness** in the Master section.
2. Pick the target for your platform. Open the preview, then press **Measure now** so the preview uses the measured level; the export always measures.
3. Read the readout, then mix and export as you do now ([Mix as audio file](export-wav.md)).
4. Prefer artistic dynamics; chasing "as loud as possible" only gets turned down on normalizing services.

## Shortcuts

None yet.

## Limits and troubleshooting

- Until the mix is measured, the preview plays without normalization. The export still applies it.
- The targets are integrated LUFS values; the readout does not check true peak.
- Hitting a number does not certify legal broadcast compliance.
- The working targets are where the platform published no LUFS figure.
- Protected / encrypted projects keep the same export protection rules as other mix exports.

## Interface levels

No Quick/Standard/Pro difference: the same targets in every level.

## Evidence

Sources table committed 2026-11-10 from primary platform and standards pages (see benchmarks doc); re-checked 2026-11-13 with no value changes. The target values are in the app's code and unit-tested. The picker in the Mixer's Master section:

![Loudness target picker in the Mixer's Master section](images/loudness-target-picker.png)

Harness check: `planning/app/checks/r12b-targets-ui-b.mjs` (5/5). The readout line after measuring is covered by unit tests only, not by a screenshot.
