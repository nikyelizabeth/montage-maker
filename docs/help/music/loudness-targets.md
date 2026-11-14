# Loudness targets (platforms)

Montage Mirage has the loudness targets for the main music, podcast and broadcast platforms ready in its code. The one-click controls are **not in the app yet**; do not look for them in Mix or Export. They will appear once the loudness meters are on screen.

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

1. Mix and export as you do now ([Mix as audio file](export-wav.md)).
2. Measure with an external ITU-R BS.1770 meter if you need a platform level before the in-app meters ship.
3. Prefer artistic dynamics; chasing "as loud as possible" only gets turned down on normalizing services.

## Shortcuts

None yet. Targets will register through Command Search when the controls ship.

## Limits and troubleshooting

- The one-click targets and the "turned down / turned up" readout wait on the on-screen meter work.
- Hitting a number does not certify legal broadcast compliance.
- The working targets are where the platform published no LUFS figure.
- Protected / encrypted projects keep the same export protection rules as other mix exports.

## Interface levels

No Quick/Standard/Pro difference yet — the feature is not exposed.

## Evidence

Sources table committed 2026-11-10 from primary platform and standards pages (see benchmarks doc); re-checked 2026-11-13 with no value changes. The target values are in the app's code and tested; no in-app harness screenshot yet because the controls are not built.
