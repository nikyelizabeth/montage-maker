# UIREVIEW-UX-player-real-page — independent UI review

Agent: claude-opus
Result: done (review complete; verdict FAIL → one fix task queued)
Reviewed commit: 4e39c802 (UX-player-real-page)

## Verdict: FAIL
OP-2 works: the pill says "● Player ▾", the Player page has its own empty state, the floating player appears on Library after "Add to player queue" and has ✕. But the playing page has visible layout differences from PlayerV3.png (extra title row, duplicate controls, split zoom group, wrapped playlist header), the studio bar and status strip show the wrong context on the Player page, and at 1366x768 the floating player covers the confirmation toast and a Library card. Light and High contrast were never shot. Details below.

## What I read (images opened myself)
- Board: `planning/designs/concept/PlayerV3.png` (1440x900).
- App: `planning/app/shots/player-page-empty-1366x768.png`, `player-page-empty-1440x900.png`, `player-page-playing-1366x768.png`, `player-page-playing-1440x900.png`, `player-page-float-library-1366x768.png`, `player-page-float-library-1440x900.png`.
- Builder report `planning/reports/UX-player-real-page.md`. I did not re-shoot: the shot script `planning/app/checks/ux-player-real-page.mjs` has no theme option (no Light/HC), and `planning/app/` is outside this review's Owns.

## Standing rules
| rule | result |
|---|---|
| Menu row File Edit View Media AI Tools Window Help | OK in all shots |
| One page selector on the left | Pill on the left: OK. But the empty Player page (and Library) also shows the "Video · Music · Music Video" tabs next to it, with **Video** marked current while the page is Player. See D3. |
| Honest UI (no control that does nothing) | Not proven from shots; nothing obviously dead. "Queue" button on the page where the playlist is already open needs checking (D5) |
| Tokens/typography | Mostly OK. Link-style underlined Detach/Actions/Info/Clear and checkbox-like Shuffle/Repeat icons don't match the board's button/text style (D6) |
| All themes | **Untested**: only Mirage shot (D10) |
| Taskbar-safe / work area | OK, no overflow at either size |

## Differences: board PlayerV3.png vs app (playing page) + empty state + floating player
| # | element | board | app | difference | severity |
|---|---|---|---|---|---|
| D1 | Floating player at 1366x768 (Library) | n/a (OP-2: "small floating player") | ~560x380 panel bottom right (about 20% of the window) | Covers the "Added 1 item to the end of the queue" toast (text cut off at "queue"), covers the lower part of the clip1.mp4 card and the Library-folder footer; its playlist shows one clipped row (title and 0:03 cut through). Not "small". At 1440 the toast is clear but the clip area and footer are still covered | **high** |
| D2 | Title row above the viewer (playing page) | none: studio bar, then viewer + playlist | extra row "Untitled video · 1/3 · Detach · Actions · Info · ✕" under the studio bar | Extra row that repeats the title already centred in the studio bar; costs ~38 px of picture height at 1366 | **medium** |
| D3 | Studio bar on the Player page | "● Player studio ▾", item title + Saved, Compare A/B, Share | Empty: Video/Music/Music Video tabs with **Video** active, project title "Demo Video", undo/redo, AI. Playing: item title, Compare A/B, no tabs, no undo/redo, **no AI** | The bar changes completely between empty and playing; when empty it says the current studio is Video and shows the project "Demo Video" while the card says "No project is created"; when playing the AI button disappears | **medium** |
| D4 | Status strip (bottom) | "Saved · autosave on │ Cut v3 · 3:24 · 3 comments open" (item context) | "Saved (autosave on) · Video Studio · Demo Video" on both Player states | Shows the studio/project context, not the Player/item | **medium** |
| D5 | Duplicate controls (playing page) | one Compare A/B (bar); one Repeat (playlist header); no Queue button | Compare A/B in the bar **and** "Compare" in the transport row; Repeat in the playlist header **and** a blue loop toggle in the transport; a "☰ Queue" button although the playlist is already shown | Same command in two places on one screen (one command = one on-screen control) | **medium** |
| D6 | Playlist header | "Playlist 6 items · 9:42 ……… Shuffle · Repeat", one line, plain text | "Playlist 3 / items" wraps onto two lines; Shuffle/Repeat with blue checkbox-like icons; underlined "Clear" link + ✕ | Wrapped header, different control style | **medium** |
| D7 | Transport second row | single transport row: ⏮ ▶ ⏭ · timecode/duration · A–B loop · 1.0× · Subtitles · Frame step · Volume | two rows; at 1440 "Fit –" ends row 1 and "100% +" starts row 2 (zoom group split, orphan "–"); at 1366 "Fit – 100% +" on row 2 | Zoom group split across rows at 1440; second row not on the board | **medium** |
| D8 | Timecode block | "00:00:36:20 / 00:01:20:00" | "0:02 / 0:03" plus an underlined "00:00:02:10" next to it | Two time readouts; board format differs | low |
| D9 | Playlist rows | only the current row has the pink left bar; every row shows a right-aligned mono duration | all three rows have a pink left bar; only the current row shows a duration | Current-row cue is weaker; durations missing | low |
| D10 | Themes | — | only Mirage shot (no Light / High contrast shot of any state) | All-themes rule not evidenced | **medium** (untested) |
| D11 | Pill dot | pink accent dot | grey dot | colour | low |
| D12 | Empty state card | no board; ux-guidelines + Home/Library card look | centred card "Media Player", Open file… (primary), From Library…, RECENT + "Nothing played yet in this session." | Matches the card look and tokens. The "Switch studio or page" tooltip shows in both empty shots (focus left on the pill after the menu): only a harness artefact, but re-shoot without it | low |
| D13 | Playlist panel at 1440 | filled by comments + loudness panels (MISSING) | large empty area under three rows, "Info ▸" at the bottom | Wasted space (follows from the MISSING panels) | low |

## MISSING (not failures: stated backing feature is missing)
| element | builder's reason | accepted? |
|---|---|---|
| Search box + "Share review link" in the bar | Search = menu-row Ctrl K; no review-link backend | yes |
| Section/marker strip over the waveform | no backing feature (earlier player fidelity tasks) | yes |
| Comment card (Reply/Resolve) | no backing feature | yes |
| Platform loudness check panel | no backing feature | yes |
| "Subtitles: English" transport button | **not listed by the builder** | open: fix task must state the reason or add it if subtitle tracks are supported |

## UX check (owner philosophy 2026-11-08)
| check | finding | severity |
|---|---|---|
| Duplicate controls on one screen | Compare (bar + transport), Repeat (playlist + transport), title (bar + title row), two timecode readouts | medium |
| Look-alike buttons, different behaviour | "Compare A/B" (bar) vs "Compare" (transport): same name, unclear if same command | medium |
| Wrong priority tier | Zoom (Fit/–/100%/+) and In/Out/Norm are Secondary/Advanced in a playback page but sit in the always-visible transport; Detach/Actions/Info row is Secondary but is a full-width row | medium |
| Unclear labels/icons/tooltips | "Norm" (normalise? normal speed?) unexplained; "Queue" on a page that already shows the queue; blue checkbox-like Shuffle/Repeat read as checkboxes | medium |
| Registry / Ctrl K / menu | Builder: player.open in registry with shortLabel "Player", menus/Ctrl K "Media Player". Not verified for Detach/Actions/Info/Clear/Queue from shots | low (verify in fix) |
| Next step obvious | Empty state: yes (Open file… primary, From Library…). Playing: yes | OK |
| Clutter vs wasted space | Transport crowded on two rows while the playlist panel is mostly empty | low |
| Small window 1366x768 | Player page fits; floating player covers toast + card on Library (D1) | high (D1) |
| Keyboard/focus | Focus ring visible on the pill; tooltip lingers after the menu closes (D12) | low |
| OP-2 behaviour | Pill "● Player ▾": yes. Float only on Library after Add to queue: yes (shot). Jobs/Home no float: harness PASS per builder, no shot. ✕ present on the float | OK |

## Pre-existing, outside this task (for the manager)
- The "Video · Music · Music Video" tabs next to the pill appear on Library too; they look like a second studio selector beside the left pill (owner rule 2026-11-08 23:09). Only their Player-page state is in the fix task (D3).

## Follow-up
- Queued `planning/queue/3511a1-FIX-UX-player-real-page-review.md` (Opus, Lane A), then a final review `3511a2-UIREVIEW-...` (review-loop cap: one fix round).
