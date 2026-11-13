# Loudness targets (platforms)

Montage Mirage will offer one-click loudness targets for Spotify, YouTube, Apple Music, podcasts, EBU R 128 and ATSC A/85 once LUFS / true-peak meters land. This page records the **source values** those presets will use. The one-click controls are **not in the app yet**; do not look for them in Mix or Export.

## What each target means

Loudness is measured as integrated **LUFS** (same idea as **LKFS**). Platforms often change **playback gain** so tracks and shows sit at a similar level. They usually do **not** rewrite your file. A louder master is turned down; a quieter one may be turned up only if there is peak headroom.

| Preset | Aim for (integrated) | True-peak ceiling | What the platform tends to do |
|---|---|---|---|
| Spotify | −14 LUFS (Normal) | Below −1 dBTP (−2 if louder than −14) | Playback to −14 LUFS; Premium Loud −11 / Quiet −19; web / many devices skip normalization |
| YouTube | −14 LUFS (Mirage working) | Prefer ≤ −1 dBTP | YouTube does **not** publish a creator LUFS number; Stable volume is a separate viewer setting |
| Apple Music | −16 LUFS (Mirage working) | ≥ 1 dB headroom / ≈ −1 dBTP | Sound Check matches song loudness; Apple publishes no music LUFS figure |
| Podcast | −16 LKFS ±1 | ≤ −1 dB FS | Apple Podcasts preconditioning; Sound Check playback around −16 dB |
| EBU R 128 | −23.0 LUFS | ≤ −1 dBTP | Broadcast programme loudness |
| ATSC A/85 | −24 LKFS | −2 dBTP | US TV / CALM-oriented exchange without other metadata |

Full URLs, fetch dates and notes: [loudness-targets-sources.md](../../benchmarks/loudness-targets-sources.md).

## Use it (today)

1. Mix and export as you do now ([Mix as audio file](export-wav.md)).
2. Measure with an external ITU-R BS.1770 meter if you need a platform level before the in-app meters ship.
3. Prefer artistic dynamics; chasing “as loud as possible” only gets turned down on normalizing services.

## Shortcuts

None yet. Planned presets will register through Command Search when the UI task ships.

## Limits and troubleshooting

- Presets and on-screen “platform will turn down/up” readouts wait on meter engine work and the UI follow-up task.
- Hitting a number does not certify legal broadcast compliance.
- YouTube and Apple Music music rows are **working** targets where the vendor published no LUFS figure.
- Protected / encrypted projects keep the same export protection rules as other mix exports.

## Interface levels

No Quick/Standard/Pro difference yet — the feature is not exposed.

## Evidence

Sources table committed 2026-11-10 from primary vendor / standards pages (see benchmarks doc); re-checked 2026-11-13 with no value changes. No in-app harness screenshot: controls are not built.
