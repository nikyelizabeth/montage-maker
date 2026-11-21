# Offline Markdown help catalog (HD-3)

Local, searchable list of help pages that ship with the product tree. No network is required. The in-app Help panel (F1 / ? Help / contextual ?) searches guided topics and opens these Markdown pages from Guides → Offline reference and Ctrl K (REACH-11); this catalog indexes paths and keywords for humans and for the generator (`npm run help:offline:gen`).

How to use without the app: open any path below in a Markdown viewer, or search this file for keywords.

| Id | Title | Path | Keywords | Release note |
|---|---|---|---|---|
| in-app-help | In-app Help | [settings/in-app-help.md](settings/in-app-help.md) | F1, search, offline, what's this, Ctrl K HELP | Shipped (UQ-5 / HD-3 panel) |
| maintenance-centre | Maintenance centre | [settings/maintenance-centre.md](settings/maintenance-centre.md) | maintenance, health, repair, cache, temp, confirm | Shipped (R14-maintenance-center-mount) |
| ai-providers | AI providers | [settings/ai-providers.md](settings/ai-providers.md) | AI, provider, OpenAI, Anthropic, Gemini, cloud, local-only, privacy, key | Preferences → Advanced → Online AI; Ctrl K “AI provider settings…” |
| local-models | Local models | [settings/local-models.md](settings/local-models.md) | local models, VRAM, Qwen, Ollama, LM Studio, identity | Preferences → Advanced → Local models; Ctrl K “Local models…” |
| accessibility | Accessibility | [accessibility.md](accessibility.md) | Narrator, NVDA, keyboard, screen reader | Partial foundation |
| mv-index | Music Video tools index | [music-video/README.md](music-video/README.md) | music video, R14, 1.6.15 | Structure (1.6.15) |
| mv-beat | Beat and tempo analysis | [music-video/beat-tempo-analysis.md](music-video/beat-tempo-analysis.md) | tempo, beat, BPM, analysis | Stub — not in app yet |
| mv-cut | Cut to beat | [music-video/cut-to-beat.md](music-video/cut-to-beat.md) | cut, beat, snap, montage | In app (Music Video assists bar, Edit › Trim, Ctrl K) |
| mv-anchor | Anchors | [music-video/anchors.md](music-video/anchors.md) | anchor, sync, tempo map | Stub — not in app yet |
| mv-visuals | Music-driven visuals | [music-video/music-driven-visuals.md](music-video/music-driven-visuals.md) | modulation, visualizer, reactive, modulate picture, labs | Labs: Modulate picture (whole picture or a timeline lane, Preview + export) |
| mv-lyrics | Lyrics | [music-video/lyrics.md](music-video/lyrics.md) | lyrics, lyric video, timing, LRC | Music Video › Edit › Timeline › Lyrics timing… (REACH-04) |
| mv-transpose | Transpose | [music-video/transpose.md](music-video/transpose.md) | transpose, pitch, picture | Stub — not in app yet |
| mv-loops | Loop browser | [music-video/loops.md](music-video/loops.md) | loop, sample, pack, download, Ctrl K | Present — Tools › Loop browser… (Library ∪ installed packs; remote download dark) |
| music-export | Mix as audio file | [music/export-wav.md](music/export-wav.md) | mix, stems, WAV, AIFF, FLAC, MP3, export, File Export | Live — File › Export › Mix as audio file… + Ctrl K (REACH-28) |
| music-fit-to-length | Fit to length | [music/fit-to-length.md](music/fit-to-length.md) | fit to length, shorten, lengthen, song length, end with the video, phrases, cut, repeat, keep this part, Ctrl K | Live — Music Studio clip menu "Fit to length…" + soundtrack menu "Fit music to video…" + Ctrl K (R14-fit-to-length-ui) |
| mv-stems | Stem exchange | [music-video/stem-exchange.md](music-video/stem-exchange.md) | stems, exchange, export, package, other DAW, open package, Ctrl K | Live — File › Export › Save exchange package… + File › Import › Open exchange package… + Ctrl K (R14-exchange-ui) |
| mv-workspace | Music Video workspace | [music-video/workspace.md](music-video/workspace.md) | music video, combined, studio pill | Partial — studio exists |
| mv-actions | Music and video in one project | [music-video/combined-actions.md](music-video/combined-actions.md) | add video, sync, attach music, montage song, arrangement | Present — Ctrl K + Edit › Music Video + harness shot |
| mv-assists | Song energy, suggested cuts, coverage, hits and takes | [music-video/music-video-assists.md](music-video/music-video-assists.md) | energy, suggested cuts, Tab, accept, dismiss, coverage, needs footage, density, hits, beat, zoom, flash, swell, multicam, takes, angles, sync, switch angle | Live — Music Video timeline bar (Energy / Cuts / Coverage / Hits / Takes) + harness shots |
| mv-send-to | Send to another studio | [music-video/send-to.md](music-video/send-to.md) | send to, live link, copy, Ctrl K, Edit, Tools, song, clip | Live — Edit/Tools › Send to + Ctrl K (REACH-01/12) |
| whats-new | What's new and Help replay | [whats-new.md](whats-new.md) | what's new, demo, dismiss, replay intro | Shipped dialog (1.6.9 list); 1.6.15 help + i18n scaffold |
| heic-photos | HEIC and HEIF photos | [video/heic-photos.md](video/heic-photos.md) | HEIC, HEIF, Windows HEIF, libheif, Convert decoder | COLOUR-HEIC — OS prefer + label |
| preset-browser | Preset browser | [video/preset-browser.md](video/preset-browser.md) | presets, effects library, favourites, tags, apply, import | FX-preset-browser — Tools › Preset browser… |
| colour-correction | Colour correction | [video/colour-correction.md](video/colour-correction.md) | grade, exposure, wheels, curves, match colour, before after | COLOUR-K5 — Inspector Colour |
| luts | LUTs (.cube) | [video/luts.md](video/luts.md) | LUT, .cube, intensity, Library LUT | COLOUR-K6 — user LUT |
| lut-export | Export grade as LUT | [video/lut-export.md](video/lut-export.md) | export .cube, 17, 33, 65, bake grade | COLOUR-SF12 |
| lens-correction | Lens correction | [video/lens-correction.md](video/lens-correction.md) | lens, distortion, CA, vignette, profile JSON | COLOUR-lens — SF-11 |
| raw-stills | Camera RAW stills | [video/raw-stills.md](video/raw-stills.md) | RAW, CR2, NEF, ARW, DNG, unsupported | COLOUR-RAW — deferred; honest unsupported |

Studio folders (`music/`, `video/`, `library/`, `settings/`, `tutorials/`, …) keep their own pages; see [README.md](README.md). [COVERAGE.md](COVERAGE.md) remains the conservative feature inventory.
