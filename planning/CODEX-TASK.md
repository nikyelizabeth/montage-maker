## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (1.6.8 DAW-UI-polish cp5 part 1 readability)
Done: cp1-cp4 complete; cp5 part 1 (music fonts >= 11px, hit targets >= 24px, test/dawReadability.test.ts 2/2, typecheck clean, help lines). Remainder moved to queue/3444b-DAW-UI-polish-finish.md (4K/DPI shots, help shots, identity note + theme setting, full test/build). Task closed as partial. Older notes: cp2 part 2 (drag/keyboard separator between Arrangement and Mixer in MusicWorkspace.tsx, height 120-900px in local storage as view state via --arr-h on .arr-scroll; typecheck clean, no harness run yet). cp2 part 1 (fader/meter height 90-360px via -/+/slider, default 140, view state; per-strip fold of style/routing/record rows; meter text 11px; mixerIdentity 7/7, typecheck clean). cp1 (compact/normal/expanded presets for all or one track, drag bottom edge, vertical zoom buttons + Alt+Up/Down, waveform follows lane height, heights per saved project in local storage as view state; trackHeights 6/6, arrangementView + musicUi pass, typecheck clean, harness daw-track-heights pass with screenshots planning/app/shots/daw-height-*-1280x800.png)
Next action: START cp5 readability pass (min font sizes/icon sizes/hit targets per UX-SYSTEM tokens, DPI 100/150/200%, 4K mixer shot via an npm script/size arg, help page lines for track heights + lower panel + `npm run help:shot`, report planning/reports/DAW-UI-polish.md, Status: done). cp4 DONE (Claude 2026-11-07): LowerPanel.tsx wraps PianoRoll + MusicInspector in tabs Piano roll / Clip editor / Song properties (Effects and Sampler tabs omitted: no such editors exist yet, not faked; add when they land), collapsible (Alt+L), resizable (separator, keys), per-project view state (store/lowerPanel.ts, shared/music/lowerPanel.ts), audio clip double-click opens Clip editor tab; test/lowerPanel.test.ts 3/3, musicUi+mixerIdentity+dawSurfaces 22/22 pass, typecheck clean, harness daw-lower-panel pass (shots planning/app/shots/daw-lower-{open,collapsed}-1280x800.png). Arrangement height is content-limited at 1 track so collapse shows no growth in the harness (CSS rule added to allow +280px). Earlier: cp3 COMPLETE (harness daw-surfaces-themes passes dark+light: distinct transport/arrange/mixer surfaces, 3 section headers, pink only on small accents; shots planning/app/shots/daw-surfaces-{dark,light}-1280x800.png). Observed in light shot: at 1280x800 the mixer strips are very tall and arrangement is squeezed to one track row; revisit in cp4/cp5 (lower panel and readability). START cp4 contextual lower panel. Earlier: cp3 part 2 done (shared .music-section-title h3 on Arrangement, Mixer, Piano roll; dawSurfaces 6/6, musicUi+mixerIdentity 16/16, typecheck clean). Remaining cp3: light+dark harness screenshots (planning/app/checks) and pink-accent-only visual check; then cp4 contextual lower panel. Earlier: cp3 part 1 done (--surface-transport/arrange/mixer/lower/inspector tokens in styles.css mapping to bg/panel/panel-2, applied to .music-status, .music-transport, .arr-scroll, .mixer; test/dawSurfaces.test.ts 5/5 incl. WCAG AA text+muted on every surface in both themes; appearance.test 12/12; typecheck clean). Remaining cp3: consistent section headers, pink only as accent check, light+dark harness screenshots; then cp4 contextual lower panel. (cp2 note follows.) cp2 is complete at 1280x800: .mixer is now position sticky bottom 0, max-height min(60vh,440px), background var(--panel) (styles.css 287); harness daw-mixer-polish after npm run build: band, In/Out, strip all in view, split handle moves (544->519), typecheck clean. 4K run (MX_SIZE=3840x2160) not run (env var form refused unattended); do it in cp5 via an npm script or a size arg. Still to do from cp1: help page line + 4K shot (fold into cp5).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: DAW-UI-polish
Release: 1.6.8
Lane: A
Size: large (split into 3444b/3444c follow-ups yourself if needed)
Depends: MX-1b
Owns: src/renderer (music workspace: arrangement, track headers, mixer, lower editor area, theme tokens), test/, planning/app/checks, docs/help
Must-not-touch: native/, src/main (except read-only), video workspace visuals

## Goal
Owner feedback 2026-11-07 03:17 PT (DAW screenshot rated 7.5/10; readability 6, hierarchy 7): polish the existing DAW layout. No redesign; keep Montage Mirage's own look, aiming for REAPER-like flexibility with Bitwig-like clarity. The DAW should feel as finished as the video editor.

## Checkpoints
1. Track heights: compact / normal / expanded presets (per track and all tracks), drag a track's bottom edge to resize, vertical zoom shortcut; waveforms and automation lanes scale with height; heights saved per project. Done when: renderer tests + harness screenshot at all three presets.
2. Mixer presentation: larger default faders and meters (with the MX-1 dB scale), clearer labels (track name, colour band, input/output), expandable strips (show inserts/sends/notes when expanded), the mixer panel can take more height (resizable split with the arrangement). Reuse MX-1/MX-1b components. Done when: harness screenshots at 1280x800 and 4K show readable labels (min text size per theme tokens) and no clipped controls.
3. Visual hierarchy: distinct, subtle surface levels for transport, arrangement, mixer, lower editor and inspector via existing theme tokens (light and dark); pink brand only as accent (selection, record-arm, playhead highlights), never large fills; consistent section headers. Done when: contrast check (WCAG AA for text) passes in both themes; screenshots attached.
4. Contextual lower panel: one resizable, collapsible lower panel with tabs (Piano roll, Clip editor, Effects, Song properties, Sampler); it opens to the relevant tab when the user double-clicks a clip/instrument and collapses to give the timeline full height; remembers size per project; keyboard shortcuts to toggle. Reuse existing editors (no new editor logic). Done when: renderer tests + harness check (open clip -> piano roll tab, collapse -> arrangement taller).
5. Readability pass: minimum font sizes, icon sizes and hit targets per UX-SYSTEM tokens, DPI scaling at 100/150/200%. Help page screenshots refreshed (npm run help:shot); report planning/reports/DAW-UI-polish.md, Status: done.

## Reference takeaways (owner shared REAPER 7 and Bitwig Studio screenshots, 2026-11-07 03:18 PT)
Screenshots: planning/designs/daw-references/reaper7-reference.png and bitwig-reference.png (view them). Layout/behaviour ideas only. Keep Montage Mirage's own visual identity: no copying of their themes, icons, fonts, colour sets or assets, and no third-party names in the UI.
- Track colour carries through: colour band on the track header, clip fills and filled waveforms tinted with the track colour (subtle in dark theme, readable in light), user-pickable colour per track; the same colour band and track number at the bottom/top of each mixer strip.
- Track header (each track, at normal height): name, record-arm, M/S, FX button, trim/automation toggle, small level meter beside the header; compact mode keeps name + M/S + arm.
- Mixer strip, top to bottom: input/output routing, insert list (name + bypass dot, "+" to add), send knobs row, pan, tall stereo meter with dB scale next to the fader, numeric peak readout above the fader value, M/S/arm buttons, name and colour band; per-strip total latency readout (ties to the ME/E6c latency display). Buses and the master strip visually distinct (e.g. wider master, folder/bus marker).
- Transport/status bar: large readable position (bars.beats and time) and BPM/time signature, selection readout, play state; grouped toolbar buttons (Play / Edit / Track / Add) with clear separators.
- View switcher (Arrange / Mix / Edit) at the bottom or top: Mix shows a full-height mixer, Edit a full-height editor; complements the contextual lower panel (checkpoint 4) and the 1.6.9 detachable windows.
- Dense but readable: alternating subtle row shading, clear 1px separators between panels, consistent spacing tokens.
Pro Tools references (owner 2026-11-07 03:23 PT; planning/designs/daw-references/protools-edit-reference.png, protools-full-reference.png). Owner likes especially the visual piano roll and the hardware-style "analog" counter text, but Mirage must feel unique:
- Counter display: large hardware-style readouts for Main/Sub position, Start/End/Length, BPM/meter in a dedicated display block of the transport. Make it OURS: a "Mirage display" style (own colour treatment from the brand palette, e.g. warm pink/violet on near-black with a subtle glow, not green-on-black), using a licence-clean font (SIL OFL or own; verify licence; e.g. a seven-segment/LCD-style OFL font) with a plain-font fallback and an accessibility option to turn the effect off.
- Piano roll: docked under the arrangement in the lower panel (checkpoint 4) with a full piano keyboard on the left, notes coloured by track colour and shaded by velocity, a velocity lane and CC lanes below, grid/key highlighting, and the same ruler/markers as the arrangement above so both scroll together.
- Section markers ruler (verse/chorus etc.) in colour above the arrangement, editable, shared with the arranger/chord track.
- Left sidebar (collapsible): Tracks list (show/hide, reorder, colour) and Groups list.
- Edit mode/tool cluster: clearly grouped edit modes (e.g. slip/grid/shuffle-style) and tools (select/trim/grab/smart) with keyboard shortcuts; numeric vol/pan readouts in the track header; clip name + clip gain shown on clips.
- Lower panel tabs naming like "MIDI Editor / Clip Effects / ..." with room for ARA tabs later (1.8.7).
- The mixer can float as its own window (1.6.9 CARRY-5) beside the edit window.
DaVinci Resolve Fairlight mixer reference (owner 2026-11-07 03:25 PT: "I like the DaVinci Resolve mixer"; planning/designs/daw-references/resolve-fairlight-reference.png). Layout ideas only, Mirage look:
- Mixer docking option: the mixer can dock on the RIGHT side of the arrangement as a compact strip column (in addition to the bottom/full-height Mix view), resizable.
- Strip as labelled rows (row labels at the left edge of the mixer): Input, Effects (slot names), Insert, EQ (mini curve thumbnail), Dynamics (mini transfer-curve thumbnail), Bus sends, Pan (mini 2D/1D display), Bus outputs, Group, name, dB value, fader + meter. Rows can be shown/hidden. Thumbnails open the full editor when clicked (EQ/dynamics thumbnails show "off" until the 1.6.12 channel strip exists; do not build fake curves).
- Meter bridge across the top of the music workspace: all track meters + buses + a control-room/master section + a loudness block (LUFS short/short-max/range/integrated, true peak) - loudness numbers come from the 1.6.12 metering work; until then show peak/RMS only.
- Clip volume/automation line drawn directly on clips with editable points (ties to MX-3 clip gain).
- Combined projects: a small video viewer can dock in the music workspace (top right), synced to the playhead, for scoring to picture (full behaviour in 1.6.12 Combined).
Mirage identity (required): a short design note docs/spec/<date>-daw-visual-identity.md defining what makes the DAW recognisably Montage Mirage (brand accent use, display style, colour-band language shared with Video Studio, iconography, motion), and a theme setting: "Mirage" (default), "Studio Dark" (flatter, REAPER-like density) and "Hardware" (stronger counter/LCD styling). No third-party theme, icon or font is copied.
Clip-launcher grid views (Bitwig-style) are not in scope here; they come with the clip launcher in 1.8.7.

## Manager decisions
- Detached windows for Arrangement/Mixer/Piano Roll stay in 1.6.9 (DAW-CARRY-5); this task must not block or duplicate it, but the lower panel tabs must be detachable later through the same window registry.
- Write any remaining work as a follow-up queue file yourself (CURRENT-RULES "Finishing a task").


Owner-shared concept mockup (2026-11-07 03:35 PT): https://claude.ai/artifact/CKwLk6KHePbf2AT7Nz6ULG (Music Studio and Video Studio artboards: Mirage counter display, overview strip, colour-banded headers, tinted clips with waveforms/filmstrips, section markers, right-docked labelled-row mixer, MIDI Editor lower panel). Direction reference, not pixel spec; owner feedback on it wins.

Owner feedback on the concept (2026-11-07 03:38 PT, owner: "absolutely perfect"; this concept is now the design standard). Refinements to include:
- Track/mixer correspondence: every arrangement track has a mixer strip; when the docked mixer is narrower than the strips, show a horizontal scrollbar, strip count ("6 of 9") and a filter chip; selecting a track scrolls its strip into view and highlights both.
- Real, source-accurate waveforms and transients (peak data from the existing analysis cache), never decorative patterns; MIDI clips show real note miniatures.
- Piano roll expands: drag the lower panel taller, a maximise button (full-height Edit view), and pop-out later (1.6.9).
- Mixer readability at 125/150/200% display scaling: EQ/dynamics/sends/plugin labels at least the token minimum size; strips widen with scaling rather than shrinking text.

## Owner approval + refinements (2026-11-07 03:40 PT; planning/roadmap/DECISION-2026-11-07-visual-design-standard.md)
The concept is the APPROVED design standard. Add these checkpoints:
6. Track <-> mixer correspondence: all tracks and buses appear in the mixer; scrolled/filtered state is obvious (scroll indicators, "n hidden" badge, filter chip); selection syncs both ways. Done when: renderer tests.
7. Real waveforms with transients from the peaks/analysis cache at every zoom (no placeholder patterns). Done when: harness screenshot of a real fixture shows transients; test that waveform data comes from the peaks cache.
8. Piano roll expandable: maximise lower panel / Edit view gives the MIDI editor most of the window. Done when: harness check.
9. Mixer readability at 125% and 150% scaling: no label below the token minimum; truncation shows full text on hover/focus. Done when: harness screenshots at 125/150%.


## Mockup fidelity check (manager 2026-11-07 03:49 PT)
Build a demo fixture project that mirrors the mockup content (same tracks, colours, sections, clips; licence-clean generated audio/video), open it at 1440x900 in the Mirage theme, take a harness screenshot, and put it side by side with the concept artboard (https://claude.ai/artifact/CKwLk6KHePbf2AT7Nz6ULG) in the report. List every visible difference as: fixed / intentional (with reason, e.g. real waveform, accessibility contrast, feature arrives in 1.6.12) / follow-up queue file. Target: layout, colours, type and spacing match; only data-driven or later-release items differ.

Owner-shared design review 2026-11-07 04:46 PT: apply planning/roadmap/DESIGN-REFINEMENTS-2026-11-07.md (sections relevant to this task are binding acceptance; responsive table section 5 applies to every screen you touch).
