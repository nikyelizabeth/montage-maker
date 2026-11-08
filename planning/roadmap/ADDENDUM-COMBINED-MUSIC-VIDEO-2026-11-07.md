# Addendum: Combined Studio music-video workflow (owner-approved 2026-11-07 05:22 PT)
Visual target: concept canvas Combined.dc.html (v2). Build on the combined model (drafts/1.6.12/3619) and the shared timeline (3435g); use the component library and registries.

| # | Feature | Notes |
|---|---------|-------|
| CM-1 | Song energy curve behind the timeline | from existing analysis (loudness/onsets), toggle, theme-aware |
| CM-2 | Suggested cuts | ghost markers on strong hits and section changes; Tab accepts, Esc dismisses; density setting |
| CM-3 | Multicam performance takes | auto-sync takes to the song (audio fingerprint/cross-correlation), angle lane, live switching snapped to beat/bar, re-edit after |
| CM-4 | Music-driven effects lane | audio-reactive effects (e.g. kick -> zoom/flash/glow) shown as editable hit lane |
| CM-5 | Karaoke word timing | word-level lyric timing from alignment, per-section caption styles |
| CM-6 | Vertical/square versions | 9:16 and 1:1 reframe preview with subject tracking, per-shot override, multi-format export in one job |
| CM-7 | Shot coverage strip | per section coverage %, gap placeholders ("Needs footage") |
| CM-8 | Stem mixer drawer | song stems/tracks quick faders + video audio + master inside Combined |
Release: plan into 1.6.12 alongside the combined model (CM-1, CM-2, CM-7, CM-8 first; CM-3, CM-4, CM-5, CM-6 next). Deferred pieces go to DEFERRED-FEATURES.md.

## Extension (owner 2026-11-07 05:25 PT): same upgrades for Video and Music modes
Visual targets: Main.dc.html (v2) and VideoEditor.dc.html (v2) on the concept canvas. Extend existing roadmap items where they already exist (comping, chord track, automation, captions); do not duplicate.

Video Studio:
| VM-1 | Real filmstrip thumbnails per clip + real waveforms (visual, 1.6.8 via 3435g) |
| VM-2 | Suggested cuts from scene changes / speech pauses / music beats; Tab accepts |
| VM-3 | Transcript lane: edit video by editing text; filler-word removal; trim silences |
| VM-4 | Auto captions lane from voiceover, styled with the design system |
| VM-5 | Auto-ducking of music under voice, shown as an editable volume curve |
| VM-6 | 9:16 / 1:1 reframe with subject tracking; scopes in the viewer; loudness target per platform |
| VM-7 | Inspector "smart assists" section + mixer drawer (shared component with Combined) |

Music Studio:
| MM-1 | Real waveforms with transients for every track (visual, 1.6.8 via 3435e4/3435g) |
| MM-2 | Linked-video lane: thumbnails of the music video so producers see the cuts |
| MM-3 | Chord track with key/chord detection; lyrics lane with word timing (shared with Combined karaoke) |
| MM-4 | Comp take lanes visible under the track (swipe comping) + automation lanes inline |
| MM-5 | Loudness (LUFS) target display + reference track A/B |
| MM-6 | Song energy overlay and section colour bands across the arrangement (shared with Combined) |
Release: visuals (VM-1, MM-1, section bands/energy overlay styling, mixer drawer component) in 1.6.8 design tasks; features planned into 1.6.12 with CM-1..8.

## Suite editing upgrades (owner 2026-11-07 05:32 PT, "yes" to all 8)
Shown on Combined/Main/VideoEditor boards (v2.1). Shared across Video, Music, Combined (and Image/Live where it fits).
| SE-1 | Hover-scrub previews in media pool and timeline; audio snippet on hover | 1.6.10 |
| SE-2 | Content search: footage by what is in it (on-device analysis only, no cloud), audio by tempo/key/mood | 1.6.12 |
| SE-3 | Alternates stacked on a clip (shots, vocal takes, music cues), cycle during playback | 1.6.10 |
| SE-4 | Review comments: viewers of a shared preview leave timecoded notes that appear as pins on the timeline; resolve list | 1.6.12 |
| SE-5 | One shared keyframe/curve editor lane for video motion, effects and audio automation | 1.6.10 |
| SE-6 | Render-status line above the ruler + out-of-sync badges on clips | 1.6.8 (3435g) |
| SE-7 | Focus mode (F): hide side panels, restore layout | 1.6.8 (3435f3 panel registry) |
| SE-8 | Hover previews of effects, transitions, looks and templates on the actual clip before applying | 1.6.12 |
