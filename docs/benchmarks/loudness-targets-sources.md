# Loudness target sources (MX-9)

Dated primary-source table for platform loudness presets. Internal evidence for builders (`R12b-targets-ui` and meter/export work). User-facing summary: [help/music/loudness-targets.md](../help/music/loudness-targets.md).

**Fetched:** 2026-11-10 (Lane C, docs-only). **Re-checked:** 2026-11-13 (Lane B, cursor) — Spotify / YouTube Help / Apple Podcasts 893 / Apple Digital Masters / EBU R 128 v5 / ATSC A/85:2026-07 Annex M still match the table below. Re-check again before shipping UI presets; platforms change guidance.

**Units:** LUFS (EBU) ≡ LKFS (ITU/ATSC) for the same ITU-R BS.1770 algorithm family. True peak = dBTP / dB FS true-peak per BS.1770.

**Scope of “predicted normalization”:** what the platform is documented to do at *playback* (or what we honestly mark as a Mirage working target when the platform publishes no LUFS number). Mirage does not rewrite uploaded files for these services.

| Preset id | Mirage integrated target | True-peak guidance | Predicted platform behaviour | Source class | Primary URL | Source date / edition | Fetched |
|---|---|---|---|---|---|---|---|
| `spotify` | **−14 LUFS** (Normal) | Keep below **−1 dBTP**; if louder than −14 LUFS, keep below **−2 dBTP** | Playback gain to −14 LUFS (ITU 1770). Louder → turned down; quieter → turned up with ~1 dB lossy headroom (example: −20 LUFS / −5 dBTP peak only lifts to −16). Album gain vs track gain (shuffle/playlist). Premium: Loud −11 / Normal −14 / Quiet −19. Web player & many 3rd-party devices: **no** normalization. | Official (Spotify for Artists) | https://support.spotify.com/us/artists/article/loudness-normalization/ | Live page (fetched 2026-11-10) | 2026-11-10 |
| `youtube` | **−14 LUFS** working | Prefer ≤ **−1 dBTP** (encoder headroom; not a YouTube-published TP rule) | YouTube Help documents **Stable volume** (viewer DRC; off for YouTube Music / official music videos) and optional audio enhancements — **no creator LUFS target published**. Mirage uses −14 as a working master aligned with Spotify’s published Normal level so loud uploads are less likely to be gain-reduced at playback. Do **not** claim YouTube “requires −14”. | Working (Help confirms no LUFS; Stable volume primary) | https://support.google.com/youtube/answer/14106294?hl=en (Stable volume); https://support.google.com/youtube/answer/16619284?hl=en (audio enhancements) | Live Help (fetched 2026-11-10) | 2026-11-10 |
| `apple-music` | **−16 LUFS** working | Leave **≥ 1 dB** headroom (Apple Digital Masters); treat ≈ **−1 dBTP** ceiling | Sound Check raises/lowers tracks so they play at similar loudness; **no music LUFS figure in Apple Music / Digital Masters**. Digital Masters: avoid clipping; leave ≥1 dB headroom. −16 is Mirage’s working music preset, cross-checked against Apple Podcasts’ published −16 Sound Check playback (see podcast row) — **not** an Apple Music music-spec number. | Working music + official Sound Check / Digital Masters | https://support.apple.com/en-us/109331 ; https://www.apple.com/apple-music/apple-digital-masters/docs/apple-digital-masters.pdf | Support published 2025-03-26; ADM PDF fetched 2026-11-10 | 2026-11-10 |
| `podcast` | **−16 LKFS / LUFS** (±1 dB) | True peak **≤ −1 dB FS** (BS.1770-5) | Apple Podcasts recommends preconditioning to ~−16 LKFS ±1 before encode; with Sound Check / loudness metadata, playback levels sit at **−16 dB**. | Official (Apple Podcasts for Creators) | https://podcasters.apple.com/support/893-audio-requirements | Live page (fetched 2026-11-10) | 2026-11-10 |
| `ebu-r128` | **−23.0 LUFS** | Production true peak **≤ −1 dBTP** (±0.3 dB meter tol.) | Broadcast normalisation target. Live: ±1.0 LU tolerance when −23 not practical; QC workflows ±0.2 LU. Streaming guidance: EBU R 128 s2 (separate). | Official recommendation | https://tech.ebu.ch/docs/r/r128v4_0.pdf (v4.0 text); catalogue https://tech.ebu.ch/publications/r128 (v5.0, 2023-11, same −23 LUFS target) | R 128-2020 (Aug 2020 PDF); v5.0 listed 2023-11 | 2026-11-10 |
| `atsc-a85` | **−24 LKFS** (no-metadata default) | Maximum true peak **−2 dBTP** | Without metadata / prior arrangement: Target Loudness **−24 LKFS*** (±~2 dB measurement tolerance). With metadata: dialnorm matches measured loudness. Streaming annex: single target in **−23…−27 LKFS** unless parties agree otherwise. Long-form prefers dialogue/anchor loudness (BS.1770-1 + dialogue gating per Annex M notes). | Official RP | https://www.atsc.org/wp-content/uploads/2026/07/A85-2026-07-Annex-M.pdf ; index https://www.atsc.org/atsc-documents/a85-techniques-for-establishing-and-maintaining-audio-loudness-for-digital-television/ | A/85:2026-07 approved 2026-07-08 | 2026-11-10 |

\* ATSC footnote: do not deliberately aim at the loud or quiet edge of the tolerance band.

## Predicted gain (simple model)

For a measured integrated loudness \(L\) and preset target \(T\):

- **Gain (dB) ≈ \(T - L\)** before true-peak / headroom caps.
- If \(L > T\): platform (or Mirage “match target”) **turns down** by about \(L - T\).
- If \(L < T\): platform may **turn up**, often limited by true-peak headroom (Spotify documents this explicitly; others often do not).

UI copy for builders (after meters land): show measured integrated LUFS + true peak, the preset \(T\), and a short line such as “About 3 dB quieter on Spotify Normal” / “About 2 dB louder if the platform lifts soft masters”.

## Measurement notes for builders

- Prefer ITU-R BS.1770-family meters; do not claim bit-identity with ffmpeg `ebur128`.
- Spotify and Apple Podcasts cite ITU 1770 / BS.1770-5; EBU R 128 adds gating/metering Tech 3341; ATSC A/85 Annex M still points long-form dialogue measurement at **BS.1770-1 + dialogue gating** — document the mode the meter uses.
- Existing montage export helpers already expose coarse −14 / −16 / −23 choices (`LOUDNESS_TARGETS` in `src/shared/montage/audio.ts`); MX-9 presets supersede those labels once UI wires this table.

## Not claimed

- Legal “compliance” or CALM certification from hitting a preset.
- YouTube or Apple Music official music LUFS numbers (unpublished on pages above).
- Identity between preview meters and platform servers.
- Purchases, accounts, or installed third-party meter apps (none used for this fetch).

## Related tasks

- Docs (this): `R12b-targets-sources`
- UI one-click presets: **`R12b-targets-ui`** (`planning/replan/proposed-tasks/1.6.12/02-R12b-mastering/3613b-F-targets-ui.md`) — Depends: this doc + `R12b-meter-place-MT1`
