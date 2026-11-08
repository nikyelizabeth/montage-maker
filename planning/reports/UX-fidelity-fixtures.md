# UX-fidelity-fixtures / UX-fixtures-side-by-side (1.6.8)
Agent: claude

Real-app screenshots (1440x900, Mirage dark theme, `MM_FLAG_MUSIC_STUDIO=1`, isolated profile from `npm run fixture:demo`) next to the V4 concept PNGs.
Check: `planning/app/checks/ux-fixture-shots.mjs` (run through `planning/hw.ps1 check`). Shots: `planning/app/shots/fixtures/{home,video,combined,music}.png`. Concepts: `planning/designs/concept/{HomeV4,VideoEditorV4,CombinedV4,MainV4}.png` (1440x1000-ish boards; the app window is 1440x900).

Check result: all projects open without a load dialog; Demo Video = 8 library clips + 3 audio rows (Voiceover, Music, Effects); Demo Combined same + music section; studio switch lands on the right studio (`dataset.shellStudio` video / combined / music).

## 1. Home: `fixtures/home.png` vs `HomeV4.png` (owner 3444b)
| # | Difference | Owner |
|---|---|---|
| 1 | Concept: logo lockup, nav tabs (Home/Library/Player/Browser/Documents), search field with live results dropdown, Customize + avatar. App: menu bar + two toolbar rows, Ctrl K button only, Lock. | 3444b |
| 2 | Concept: greeting ("Good evening, Nick"), clock, "Continue where you left off" hero with waveform and Resume. App: plain "Home" heading, no hero. | 3444b |
| 3 | Concept: CREATE row of six studio cards (Music, Combined, Video, Live, Image, Document). App: START has three text cards (New Video, Open Project, New Music Project); Live/Image/Document do not exist as features. | 3444b (Live/Image/Document: no feature, not faked) |
| 4 | Concept: recent project cards with big gradient thumbnails, type chip, favourite star, health and missing-clip badges, sort + Favourites filter. App: compact tiles with an empty dark thumbnail box, file name with `.montage.json`, no type/health/favourite, no sort. The fixture projects have no thumbnails to draw; the tile shows empty boxes. | 3444b |
| 5 | Concept: right rail with running render job (64%), proxies/analysis queue, Templates, What's new, Library usage. App: none of these on Home (Jobs is a tool tile only). Fixture adds no jobs/templates (Manager decision: only for features Home has). | 3444b |
| 6 | Concept: "Today" activity strip and weekly stats. App: none. | 3444b (no data source yet) |
| 7 | App only: TOOLS section (Library, Browser, Convert, Split / Trim, Media Player, Jobs). Not in the concept. | 3444b (decide keep/move) |
| 8 | App shows 6 recents (fixture has 8): the list is capped; concept shows 8 cards. | 3444b |

## 2. Video: `fixtures/video.png` vs `VideoEditorV4.png` (owner 3444c)
The app opens in the Video Studio **Montage wizard, step 1 "Add media"**, not the timeline editor of the concept.
| # | Difference | Owner |
|---|---|---|
| 1 | Concept: single top bar (studio dropdown, Video/Music/Combined, project name, Edit/Color/Export, search). App: menu bar + toolbar row + studio dropdown + Quick/Advanced + Export; a stale tooltip "Switch between Video, Music and Combined Studio" is drawn over the toolbar in the shot (the studio dropdown keeps focus after the switch click). | 3444c |
| 2 | Concept: left library strip (2-column thumbnails, PROXY/MUSIC/AUDIO chips), centre Preview with 16:9/9:16/1:1 reframe overlay and captions, right inspector tabs. App: full-width step panel with an 8-item media grid; Preview is not visible at step 1. | 3444c |
| 3 | Concept: tracks with lane names (Captions, Titles, Footage, Transcript, Voiceover, Music, Effects) and locks/M/S/FX. App: compact timeline at the bottom with Backgrounds / Music(3) / Overlays / Text rows, collapsed, about 100 px high. | 3444c |
| 4 | Concept: mixer with five strips. App: no mixer in this step. | 3444c |
| 5 | Concept: timecode, "Est. export", status bar with proxies/render cache/GPU encoder. App status bar: save state, studio, CPU, disk, shortcuts. | 3444c |
| 6 | Titles: with the fixture's real texts the timeline shows "Text (2)" and a Captions bar (the title row is below the 100 px timeline, off screen). Concept shows Captions/Titles/Transcript as full-height named lanes. | 3444c |
| 7 | PROXY chip on a library clip (concept A004_coast.mov): not shown. The fixture clips are 640x360 so the app creates no proxy; see section 5. | 3444c / fixture |

## 3. Combined: `fixtures/combined.png` vs `CombinedV4.png` (owner 3444e)
| # | Difference | Owner |
|---|---|---|
| 1 | **Combined Studio shows the same Video wizard page as Video Studio** (step 1, 8 clips). No song sections ruler, no beat markers, no song/vox/drums/bass lanes, no "Combined" transport (bar|beat, tempo). The fixture does carry the music section (Demo Combined has a 20-bar song), so this is missing UI, not missing data. | 3444e |
| 2 | Concept: media/song/effects/titles tabs on the left, inspector "Snap cuts to music" (Off/Beat/Bar/Section). App: none. | 3444e |
| 3 | Concept: coverage + suggested cuts card, "Preview suggested cut". App: none. | 3444e |
| 4 | Same top-bar, tooltip and status-bar differences as Video (section 2, rows 1 and 5). | 3444c/e |

## 4. Music: `fixtures/music.png` vs `MainV4.png` (owner 3444d)
| # | Difference | Owner |
|---|---|---|
| 1 | Concept: big transport with bar|beat counter, time, start/end/length, BPM readout, "Bounce in place", Slip/Shuffle/Smart tool. App: small transport row (play/stop/Record MIDI, 0:00:00), status line "Audio: ready, 48 kHz", "120 bpm 4/4", "Open device setup…". | 3444d |
| 2 | Concept: arrange area with section ruler (Intro/Verse/Chorus/Outro), chord lane, lyrics, take lanes, automation, MIDI clips. App: arrangement shows only Drum Bus, Kick, Snare rows before the mixer cuts in (the arrangement panel is ~170 px high at 900 px). Sections (Intro..Outro) are not drawn on the ruler; the Overview strip shows coloured track bars. Bass, Guitar, Vox, Prophet rows are off screen. | 3444d |
| 3 | Concept: docked right mixer with insert slots, sends, pan, meters, colour-coded labels. App: mixer strips at the bottom with Details/Hide/Pin/Note/Trim buttons, "Pan law" control; strips clip at the right edge ("Hi", "Tr", "De" fragments next to the Master strip). | 3444d |
| 5 | Concept: bottom MIDI editor / Clip Effects / Sampler / Song tabs. App: none visible; the mixer fills the lower half. | 3444d |
| 6 | Concept shows no scrollbars; app shows a vertical scrollbar at the right edge and a horizontal bar above the status bar. | 3444d |
| 7 | **Finding:** a role=alert "engine not ready" (39 x 699 px) is in the DOM and counted visible (check detail above) next to the Master strip while the screenshot shows "Audio: ready". It looks like the master strip's error text squeezed into a very narrow box. Worth a look under 3444d. | 3444d |
| 8 | Concept dense toolbars use small controls; app buttons ("Loop in/out/off", "Fold recorded notes to scale", "Fader top +6 dB", "Narrow strips") are large text buttons. | 3444d |

## 5. Fixture gaps (checkpoint 3)
- Demo Video: **8 library clips and three audio rows (Voiceover, Music, Effects) verified in the app** (`media 8, audio 3`; screenshot shows 8 clips and Voiceover/Music/Effects bars).
- Titles: the fixture had no texts. `scripts/fixture-demo.mjs` now writes real `TextScript`s (title "Summer Road Trip", a 3-block caption script) using the app's own `TITLE_STYLE`, `SUBTITLE_STYLE` and `TEXT_PLACEMENTS`. Test `fixtureDemo.test.ts` covers it. In the app the timeline now says "Text (2)" with a Captions bar (re-shot after the change).
- Proxy badge: **not added.** Proxies are produced by the app's proxy job for heavy media; the demo clips are 640x360 H.264 and the app generates none. Forcing one would need a fake or a changed threshold, which the task forbids. Deferred: a larger source clip (a real 4K generated clip) would trigger the app's own proxy path; add when 3444c needs the PROXY chip to compare. Not done here because it makes the fixture much larger and slower.

Result: done (Agent: claude)
