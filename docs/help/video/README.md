# Video help coverage

This folder is reserved for truthful pages written from tested current behavior. No feature is documented as complete merely because this folder exists. See ../COVERAGE.md for missing pages; each exposed feature needs real harness evidence and a current page.

- [Mixer](mixer.md) — listening volume, panel/track levels, mute, EQ, loudness, drawer
- [Video editing tool names](editing-tool-names.md) — Lift / Extract / Export (Deliver) / Ripple · Roll · Slip glossary
- [Keyboard editing](keyboard-editing.md) — mark, subclip, insert, trim, J/L cuts, disable and export from the keyboard and Ctrl+K
- [Disable clip](disable-clip.md) — keep a clip on the timeline (V) without showing or exporting it
- [Generators](generators.md) — colour bars, solid/gradient mattes, countdown leader, credits roll (no media file)
- [Credits roll and crawl](credits-roll.md) — rolling / crawling credits generator
- [Waveform zoom and lane meters](waveform-zoom-lane-meters.md) — vertical waveform zoom (display only) and per-lane peak/RMS meters
- [Slow-motion conform](slow-motion-conform.md) — high-fps source → every frame in a lower-fps project (Conform to project rate)
- [Speed curves (ramps)](speed-ramps.md) — Inspector speed curve over time (presets, Apply = one undo; not optical flow)
- [Freeze, reverse and boomerang](freeze-reverse-boomerang.md) — reverse, forward/back boomerang, freeze frame at playhead
- [Film look](film-look.md) — Grain, Soft glow, and Vignette (first-slice film-style looks; no brand names)
- [Blend modes](blend-modes.md) — overlay / background layer blend registry (preview = export; no brand names)
- [Luma key](luma-key.md) — threshold / softness / invert on clips, overlays and panels (preview = export; colour key later)
- [Adjustment layers](adjustment-layers.md) — grade everything beneath within range + mask (shared GradeSpec; preview = export)
- [Picture-in-picture](picture-in-picture.md) — corner insets S/M/L, side-by-side / top-bottom splits; overlay Place + add panel (no silent media)
- [Vector masks](masks.md) — rect / ellipse / polygon / Bezier + garbage mattes (all four shapes exported; animated values preview-only; distinct from whole-frame overlay exclusion)
- [Preset browser](preset-browser.md) — effect stacks, transition sets and looks (search, favourites, apply)
- [Panel animation](panel-animation.md) — fade / slide / zoom / stagger and layout morph on panel keyframes (M2)
- [Value and speed graph](keyframe-graph.md) — per-property keyframe graph (handles, presets, multi-select; same data as the keyframe lane)
- [Colour correction](colour-correction.md) — nondestructive grade (exposure…vibrance); preview/export share one LUT bake
- [Shot matching](shot-matching.md) — multi-panel look unify via Match colour (COLOUR-C3 reuse; editable GradeSpec)
- [Copy and paste look](copy-paste-look.md) — Paste Attributes checklist (colour / curves / wheels / LUT / effects) and named look presets
- [Video scopes](scopes.md) — Waveform Monitor, Vectorscope (skin-tone line), Histogram from the post-colour Preview
- [Colour grade and HDR](colour-and-hdr.md) — tonemap before grade in preview; SDR-limited HDR export with a grade; MaxCLL/MaxFALL preserved
- [Lens correction](lens-correction.md) — optical distortion / CA / vignette (synthetic + user JSON); [attribution](lens-profiles-ATTRIBUTION.md)
- [LUTs (.cube)](luts.md) — import Library LUTs, intensity, order vs colour; preview/export `lut3d`
- [Export grade as LUT](lut-export.md) — bake colour grade (+ optional user LUT) to `.cube` 17/33/65
- [HEIC and HEIF photos](heic-photos.md) — Windows HEIF preferred, libheif fallback, Convert decoder label
- [Camera RAW stills](raw-stills.md) — not supported yet; convert to JPEG/PNG/TIFF/HEIC first
- [Edit index](edit-index.md) — searchable list of every edit (jump, multi-select, CSV)
- [Source and program monitors](source-and-program-monitors.md) — source In/Out marks beside the program preview
- [Insert, overwrite, replace and fit to fill](three-four-point-edits.md) — three/four-point edits from the source monitor
- [Match frame](match-frame.md) — F / Shift+R between program playhead and source monitor
- [Trim mode](trim-mode.md) — two-up view of a cut; ripple, roll, slip, slide with keys and J / K / L (Shift+T)
- [J and L cuts](jl-cuts.md) — a clip's sound starts before or plays on after its picture (Shift+J / Shift+L, Inspector values, timeline edge drag)
- [Subclips and chapter markers](subclips-and-chapters.md) — named ranges of a library clip; marker cue list / client notes / chapter list (video platforms)
