# UIREVIEW-FIX-UX-player-real-page-review (final review, loop cap)

Agent: claude-opus
Result: done
Verdict: **PASS** (no high differences; three medium items go to visual polish v5, no new fix task, as the loop cap requires)

Board: planning/designs/concept/PlayerV3.png. Empty state judged against docs/spec/ux-guidelines.md and the Home/Library card look.
Images read (all of them, as images): the board; all 18 app shots planning/app/shots/player-page-{empty,playing,float-library}-{,light-,hc-}{1366x768,1440x900}.png; side-by-side planning/reports/fidelity/player-page-fix-playing-1366x768.png. I did not re-shoot. The builder's shots are from the current build, and the review changes no product code.

## Journey status
Player journey (empty page → From Library / Open file → playing page with queue → Add to queue on Library floats → Open Player) is shown in every theme at both sizes. Nothing in it is broken. Remaining items are polish.

## Standing rules
| rule | result |
|---|---|
| Menu row (File Edit View Media AI Tools Window Help) on every screen | present in all 18 shots |
| One page selector on the left | "Player" pill on the left; no studio tabs on the Player page; the Library keeps pill + Video/Music/Music Video tabs (studio tabs, not a second page selector) |
| Honest UI | no fake Search/Share/comments/loudness. Subtitles is hidden when the clip has no tracks, and the bar shows no "Saved" |
| Tokens / brand | A1 mark + MONTAGE MIRAGE wordmark; pill dot uses the accent; AI button uses the brand style |
| All themes readable | Mirage, Light, HC: text, timecode, playlist rows, the current-row bar and focus/borders all readable. HC borders are clear |
| Taskbar-safe | float stays inside the window at 1366 and 1440; the toast is above it and fully visible |

## Difference table (board vs app)
| element | board | app | difference | severity |
|---|---|---|---|---|
| Studio bar | pill · title · Saved · Search · Compare A/B · Share review link | pill · title · Compare A/B · AI (empty: pill · "Media Player" · AI) | Search lives in the menu row (Ctrl K). Share and "Saved" are deliberately omitted (manager decisions). Compare is a plain text button, while the board shows it bordered | low |
| Title row | none | none | matches (D2 fixed) | — |
| Viewer | inset picture with margin, info overlay, A/B labels, level meters | picture fills the viewer edge to edge (letterboxed in black at 1440); no info overlay or meters | inset margin and overlay/meters not built (Info card in the playlist instead) | low |
| Section/marker strip + waveform | shown | plain scrub bar | MISSING (no backing feature) | accepted |
| Transport row | one row: ⏮ ▶ ⏭ · TC/DUR · A–B loop · 1.0× · Subtitles · Frame step · Volume | same single row + volume icon + "⋯" | matches. The pause button is a pill, not a rounded square. Both timecode readouts are accent pink (on the board, duration is lilac) | low |
| Playlist header | "Playlist 6 items · 9:42 … Shuffle · Repeat" | "Playlist 3 items · 0:09 … Shuffle · Repeat · Clear" + 2/3 · Actions · ✕ row above | matches (Clear added; position/Actions/close row on top of the panel) | low |
| Playlist rows | thumbnail · **distinct title** · type line · length; accent bar on the current row | thumbnail · **"Untitled video" on every row** · type line · 0:03; accent bar on the current row only; row number + remove ✕ | All three rows are titled "Untitled video", so the items can't be told apart. Cause: the Library copies use content-hash file names, and `displayTitle` (src/shared/player.ts:33) replaces them with the kind name when the Library title isn't passed in. The Library cards say clip1–clip4.mp4. | **medium** |
| Comment card, loudness panel | shown | empty space under the rows (large at 1440) | MISSING (no backing feature) | accepted |
| Info | Info block at the bottom of the panel | "ⓘ Info ▸" toggle at the bottom of the panel | equivalent; folded | low |
| Status strip | Saved · item context · CPU · Ctrl K · shortcuts | "Saved (autosave on) · Player · Untitled video · 3 in queue · CPU · Disk · Ctrl+K · Shortcuts" | matches (D4). "Saved (autosave on)" refers to the open project, not the Player | low |
| Floating player picture (Library) | small float | picture is left-aligned with a ~30–35 px empty strip on its right, in all themes at both sizes | picture not centred and doesn't fill the float's width | **medium** |
| Floating player footprint (Library) | small, covers nothing important | 340 px float, bottom right; toast fully visible; no card covered | at 1366 it covers the Library-folder footer's "change" link (only "c" visible); at 1440 the link is half covered | **medium** |
| Floating player title | item name | "Untitled video" (Mirage, item started with Play) vs "clip4.mp4" (Light/HC, item added with Add to queue) | same naming problem as the playlist rows: the title depends on how the item was started | (counted in the playlist-rows row) |
| Empty state | no board | centred card "Media Player" · one line · Open file… (primary) · From Library… · RECENT | follows the Home/Library card look: one primary action, the next step is obvious | — |

### MISSING (with reasons)
| item | reason | accepted |
|---|---|---|
| Search box in the bar | Ctrl K command search lives in the menu row on every screen (OP-1) | yes |
| Share review link | no backing feature | yes |
| Section/marker strip, waveform | no backing feature in the Player | yes |
| Comment card | no backing feature | yes |
| Platform loudness panel | no backing feature (loudness measurement not wired into the Player) | yes |
| "Saved" next to the title | the Player saves nothing (manager decision, honest UI) | yes |
| Subtitles: English | shown only when the clip has subtitle tracks; the demo clips have none | yes (not verified visually; the builder's harness covers it) |
| Info overlay on picture, level meters | not built; the Info card in the playlist replaces the overlay | yes, low |

## UX check (owner philosophy)
| check | finding | severity |
|---|---|---|
| Duplicate controls on one screen | none on the page: Compare only in the bar; Shuffle/Repeat/Clear only in the playlist header; Stop/Marks/Loop/Normalize/Zoom/Fullscreen/Detach only in "⋯". Ctrl K appears in the menu row and the status strip (app-wide, not this task) | low |
| Look-alike buttons, different behaviour | "⋯ Actions" (playlist) and "⋯" (transport) look alike but act on different things (queue vs. playback). The labels tell them apart | low |
| Priority tier | primary (play, time, loop, speed, frame step, volume) visible; secondary in "⋯"; Info folded. Right tiers | — |
| Labels/icons/tooltips | the "Untitled video" names hide which item is which (see the medium item above). Other labels are clear | medium (counted above) |
| Registry/shortcut/menu/Ctrl K | moved controls keep their keys and Media menu entries (builder: commandOrganisation updated; reachability tests 82/82 in the builder's report). I did not re-run them | — |
| Next step obvious | empty: Open file… / From Library…; float: Open Player | — |
| Clutter vs wasted space | at 1440 the playlist panel is ~60% empty below 3 rows (accepted: panels missing) | low |
| 1366x768 usability | single transport row fits; viewer large; float fits but covers the footer link | medium (counted above) |
| Keyboard/focus | no focus ring in the shots (focus was moved off the pill on purpose, D12). Not re-walked | untested here |
| All themes readable | yes (Mirage, Light, HC) | — |

## Not done / follow-ups
- No new fix task (review-loop cap). Medium items written to planning/queue-hold/3511a3-POLISH-player-page-v5.md.
- Manager writes the SIGNOFF line.
