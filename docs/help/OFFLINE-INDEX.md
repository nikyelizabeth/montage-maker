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
| live-index | Live Studio index | [live/README.md](live/README.md) | live, stream, privacy curtain, templates, browser source | In development (dev flag); hub for shipped Live pages |
| live-chat | Chat and alerts | [live/chat.md](live/chat.md) | chat, alerts, block, revoke, connect, Live | Shipped panel; no chat service registered in this build |
| live-go-live | Go Live | [live/go-live.md](live/go-live.md) | go live, RTMP, ingest, stream | User-typed server only; never starts alone |
| live-setup | Live setup | [live/setup.md](live/setup.md) | setup, bitrate, recommend, ingest test | Apply never starts a public stream |
| live-health | Stream health | [live/health.md](live/health.md) | health, dropped frames, bitrate, encoder | While live only |
| live-markers | Stream markers | [live/markers.md](live/markers.md) | marker, cue, recording mark | Local program recording |
| live-schedule | Schedule | [live/schedule.md](live/schedule.md) | schedule, future start, consent | Locked profiles never unlock themselves |
| live-obs | Import OBS scenes | [live/obs-import.md](live/obs-import.md) | OBS, import, scene collection | Local JSON only; no plugins/remote URLs |
| live-abr | Adaptive bitrate | [live/adaptive-bitrate.md](live/adaptive-bitrate.md) | adaptive bitrate, ABR, quality steps | Not shipped yet — honest limits page |
| capture-index | Capture help index | [capture/README.md](capture/README.md) | capture, screen, record, schedule | Truthful pages from tested behaviour |
| capture-profiles | Capture profiles | [capture/profiles.md](capture/profiles.md) | profile, Tutorial, Gameplay, Stream, Meeting | CAP-profiles |
| capture-recording-ui | Record your screen | [capture/recording-ui.md](capture/recording-ui.md) | record, screen, stop, indicator | Dev flag |
| capture-scheduled | Scheduled recording | [capture/scheduled.md](capture/scheduled.md) | schedule, delay, interval | Never silent; needs editor |
| capture-parity | Platform parity | [capture/parity.md](capture/parity.md) | ScreenCaptureKit, PipeWire, Windows | Deferred platforms labelled |
| documents-index | Documents help index | [documents/README.md](documents/README.md) | documents, markdown, PDF, script | Hub for Documents Studio pages |
| documents-workspace | Documents workspace | [documents/workspace.md](documents/workspace.md) | draft, recover, outline, lyric, wiki | DOC-workspace |
| documents-project-notes | Project notes | [documents/project-notes.md](documents/project-notes.md) | Notes panel, All notes, track badges, NOTES lane, clip notes | NOTES-help; stays in project; no AI/network by default |
| music-lyrics-while-working | Lyrics while working | [music/lyrics-while-working.md](music/lyrics-while-working.md) | lyrics, playhead, Insert current time, LRC | NOTES-lyrics-follow |
| documents-pdf | PDF annotate and visual stamps | [documents/pdf-annotate.md](documents/pdf-annotate.md) | PDF, annotate, stamp, form fill | Visual stamp is not a legal signature |
| documents-script | Script, mind maps and math | [documents/script-mind-math.md](documents/script-mind-math.md) | screenplay, mind map, LaTeX, KaTeX | DOC-script-math-maps |
| documents-storyboard | Storyboard boards | [documents/storyboard-boards.md](documents/storyboard-boards.md) | storyboard, shot strip, New storyboard, brainstorm | CA-boards; no script-to-rough-cut |
| documents-chords | Document sections and chord links | [documents/chord-sections.md](documents/chord-sections.md) | chord, section, arrangement marker | DOC-chord |
| captions | Automatic captions | [settings/captions.md](settings/captions.md) | captions, whisper, SRT, VTT, style preset, burn-in | CA-caption-polish |
| edit-by-transcript | Edit by transcript | [video/edit-by-transcript.md](video/edit-by-transcript.md) | transcript, cut words, fillers, pauses | CA-text-edit |
| podcast-interview | Podcast interview | [video/podcast-interview.md](video/podcast-interview.md) | podcast, speakers, LUFS, chapters | CA-podcast; no publish |
| take-stacks | Take stacks | [video/take-stacks.md](video/take-stacks.md) | take stacks, swap, split, confirm | CA-take-stacks |
| linked-variations | Linked variations | [video/linked-variations.md](video/linked-variations.md) | variation, vertical, override, conflict, reset to master | 1.8.4; preview keeps master frame; no smart reframe |
| export-variations | Export variations | [video/export-variations.md](video/export-variations.md) | export variations, batch, one job each | 1.8.4; master render settings |
| project-branches | Project branches | [video/project-branches.md](video/project-branches.md) | branch, compare, merge, try a cut | 1.8.4; no side-by-side playback |
| tutorial-captions-transcript | Captions and cut by transcript | [tutorials/captions-and-transcript.md](tutorials/captions-and-transcript.md) | captions, transcript, cut | 1.8.3 journey |
| tutorial-podcast | Podcast interview setup | [tutorials/podcast-interview.md](tutorials/podcast-interview.md) | podcast tutorial | 1.8.3 journey |
| tutorial-take-stacks | Stack interview takes | [tutorials/take-stacks.md](tutorials/take-stacks.md) | take stacks tutorial | 1.8.3 journey |
| tutorial-storyboard | Plan shots on a storyboard board | [tutorials/storyboard-boards.md](tutorials/storyboard-boards.md) | storyboard tutorial | 1.8.3 journey |
| image-index | Image help index | [image/README.md](image/README.md) | image, photo, studio, export | Hub for Image Studio + Library culling |
| image-studio | Image Studio | [image/image-studio.md](image/image-studio.md) | open, export, quick edit | Dev flag |
| image-masks | Local adjustments and masks | [image/masks.md](image/masks.md) | mask, brush, lasso, feather | Local tab |
| image-filters | Image effects | [image/filters.md](image/filters.md) | blur, sharpen, noise, distort | Filter tab |
| image-retouch | Retouch | [image/retouch.md](image/retouch.md) | clone, heal, dodge, burn | Retouch tab |
| image-sync | Sync edits | [image/sync-edits.md](image/sync-edits.md) | sync, copy settings, Jobs | Many pictures |
| image-merges | Photo merges | [image/merges.md](image/merges.md) | panorama, HDR, focus stack | New file only |
| image-thumbnails | Thumbnail maker | [image/thumbnails.md](image/thumbnails.md) | thumbnail, template, A/B | New file only |
| image-social | Social templates | [image/social-templates.md](image/social-templates.md) | cover, banner, story, post | Gallery starters |
| image-culling | Ratings, flags and compare | [image/culling-ratings.md](image/culling-ratings.md) | stars, pick, reject, colour, compare | Library culling |
| video-3d-compositing | 3D layers, cameras, lights and models | [video/3d-compositing.md](video/3d-compositing.md) | 3D, glTF, GLB, OBJ, camera, lights, material, Add 3D model, FBX refused | 1.8.4b; inspector working view; preview/export paint not yet |
| video-node-compositing | Node view (layer stack) | [video/node-compositing.md](video/node-compositing.md) | node view, merge, solid, layer stack, node-only | 1.8.4b; second view, one evaluator |
| video-expressions | Expressions (not yet in the UI) | [video/expressions.md](video/expressions.md) | expression, sandbox, wiggle, not After Effects | Core only; EXPRb for UI; AE dialect deferred |
| tutorial-first-3d-layer | First 3D layer | [tutorials/first-3D-layer.md](tutorials/first-3D-layer.md) | 3D tutorial, orbit, dolly | 1.8.4b journey (working view) |
| tutorial-import-gltf-light | Import glTF and light it | [tutorials/import-gltf-light.md](tutorials/import-gltf-light.md) | glTF, lights, intensity | 1.8.4b journey |
| tutorial-node-view | Try Node view | [tutorials/node-view.md](tutorials/node-view.md) | node view tutorial, Add solid, Back to layers | 1.8.4b journey |
| mv-auto-montage | Auto Montage | [music-video/auto-montage.md](music-video/auto-montage.md) | auto montage, Library footage, Keep, Leave out, Shuffle, Add to timeline | 1.8.5; Ctrl K Auto Montage…; harness paused |
| music-mix-assistant | Mix assistant | [music/mix-assistant.md](music/mix-assistant.md) | mix assistant, target, level, masking, Apply suggestions | 1.8.5; Mixer › Tools / Ctrl K; harness paused |
| music-audio-quantize | Audio quantize | [music/audio-quantize.md](music/audio-quantize.md) | audio quantize, transients, grid, groove, strength | 1.8.5; clip menu / Ctrl K; harness paused |
| music-amp-cabinet-vocal | Amp, cabinet and vocal chains | [music/amp-cabinet-vocal.md](music/amp-cabinet-vocal.md) | amp, cabinet, vocal chain, podcast, rap, singing, voice-over | 1.8.5; + Insert + Plugins › Vocal chains; harness paused |
| music-ai-music | AI music (hidden) | [music/ai-music.md](music/ai-music.md) | AI music, generation, licence gate, deferred | 1.8.5; feature hidden — no UI |

Studio folders (`music/`, `video/`, `library/`, `settings/`, `tutorials/`, `live/`, `capture/`, `documents/`, `image/`, …) keep their own pages; see [README.md](README.md). [COVERAGE.md](COVERAGE.md) remains the conservative feature inventory.
