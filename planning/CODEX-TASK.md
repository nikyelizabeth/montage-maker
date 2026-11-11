## STATE (updated 2026-11-10 by Claude)
Last commit: see CODEX-LOG FIX-mixer-fader-alignment-overflow line
Done: thumb overflow fix (Strip.tsx + styles.css), red M mute (strip + drawer), static test
Next action: follow-up planning/queue/3554n1-FIX-mixer-fader-alignment-overflow-b.md (harness shots/rect test, Music Video full mixer = shared Mixer)
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: sonnet
Id: FIX-mixer-fader-alignment-overflow
Release: next private build (owner bug report 2026-11-10 15:53, dev build 1.6.9-dev.3)
Requested: 2026-11-10 15:56
Lane: A
Size: small
Depends: none
Owns: master strip, Combined (Music Video) page strips/sliders and their CSS, mixer view / channel strip / fader components and their CSS (Mix view, MixerStrip*, Fader*), tests, test/ui/baselines (mixer only), planning/reports
Must-not-touch: audio engine, gain/pan math, automation data

# Goal (owner's words)
"On the mixer page some of the drag bars are not aligned properly and dip below the page and the box they are in."

## Checkpoints
1. Shots of the mixer at 1366x768, 1920x1080 and a short window (e.g. 1366x620), 100/125/150% scale, light + mirage, with 4, 16 and 40 strips; mark every fader/slider (channel faders, send levels, pan, master) whose track or thumb extends outside its strip or the page, or sits misaligned with its neighbours.
2. Fix the layout so every fader track and thumb stays inside its strip at all sizes: strips use a fixed header/footer + flexible fader area (min-height:0 on flex children, no fixed pixel heights that exceed the container), all faders in a row share the same top/bottom baseline, thumbs clamp to the track ends, the 0 dB mark lines up across strips. When the window is too short, the fader area shrinks (down to a minimum), then the mixer scrolls â€” never clips below the page.
3. Layout test: for each size above, assert every fader thumb/track rect is inside its strip rect and the viewport, and all channel faders share top/bottom within 1 px. typecheck, full npm test; before/after shots in planning/reports/FIX-mixer-fader-alignment-overflow.md.

## Owner addition 2026-11-10 19:42 (dev-5 â€” still wrong)
"Master slider bars still not right; on the audio tracks and on Music Video the sliders dip below the container and the screen."
Extend scope: the **master** fader/slider, the **per-track volume/pan sliders in audio track headers** (Music page arrangement) and the **Music Video (Combined) page** strips/sliders â€” not only the Mixer page. Add these views to the checkpoint-1 screenshot matrix and to the layout test (every slider rect inside its container and the viewport). Owns extended to the track-header slider components, master strip, and the Combined page mixer/strip CSS.

## Owner correction 2026-11-10 19:43
"I am only talking about the strips." Scope = the **channel strips** (mixer-style strips with faders) wherever they appear: track strips, the **master strip**, on the Mixer view, the Music page and the Music Video (Combined) page. Do NOT change the per-track volume/pan sliders in the track headers (ignore that part of the 19:42 addition).

## Owner addition 2026-11-10 19:44
"The full mixer on the Music Video page should look like the Music page as well." The Combined (Music Video) page's full mixer must use the SAME mixer component and layout as the Music page mixer (same strips, master strip, meters, sends/inserts sections, spacing, colours) â€” one shared component, not a second implementation. Video-specific additions (if any) go in an extra section, never a different strip design. Add side-by-side shots (Music page mixer vs Music Video page mixer, same project) to the report; a test asserts both pages render the shared mixer component.

## Owner addition 2026-11-10 21:14 â€” mute button style
"On the Music Video studio mixer strip, the mute button for video audio is yellow when muted. I don't like that â€” a better-looking version, maybe the M turns red."
Strip **Mute** buttons (all strips, incl. the video-audio strip and master if it has one, on Mixer / Music / Music Video â€” same shared strip component): a compact rounded button labelled **M**; off = neutral (subtle outline, normal text colour); **on = the M turns red** (red text + a soft red tint/border, theme-token based, readable in light + mirage + high contrast; no yellow fill). Solo stays visually distinct (its own colour, e.g. the accent), so M and S are never confused. Add aria-pressed + tooltip "Mute (M)". Include mute on/off in the strip screenshots.

## Owner report 2026-11-10 21:43 (dev-7)
"Also full mixer still doesn't look right on music video section." The Music Video studio full mixer must look identical to the Music studio full mixer: same strip component, widths, fader/meter layout, knobs, buttons, master strip, spacing, colours (red "M" mute). Reuse the Music mixer component rather than a separate copy. Proof required: side-by-side screenshots of both full mixers at the same window size from the real app (harness), plus a test that both studios render the same mixer component. Do not mark done on code reading alone.
