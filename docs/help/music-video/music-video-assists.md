# Song energy, suggested cuts, coverage, hits and takes

Four helpers in the **Music Video** studio show where the song lifts, where a cut would land well, which parts of the song still have no footage, and where its hits are (with a one-step way to put a short effect on each). They sit on the video tracks of the Music Video timeline (Advanced view) and line up with the clips, the song lanes and the playhead.

Turn each one on or off in the bar under the timeline (next to **Mixer**): **Energy**, **Cuts** (with how many: **Few**, **Some** or **Many**), **Coverage**, **Hits** and **Takes** (see [Multicam takes](#multicam-takes)). The same bar shows a summary, for example *2 suggested cuts · Coverage 80% · 2 gaps*. Switching a helper off or dismissing a suggestion never changes the project.

![Music Video timeline with the energy curve, two suggested cuts and a Needs footage gap](images/music-video-assists.png)

## Song energy
A soft curve along the bottom of the video tracks shows how loud the song is over time (all audible song tracks together; muted and inactive tracks are left out). It is drawn from the song's waveform, so it appears as soon as the song lanes have loaded. Use it to see where the chorus or a drop starts.

## Suggested cuts
Dashed lines with a **✂** mark show where a cut would fit:
- at each **section change** (always), and
- on **strong hits**: beats where the song gets clearly louder.

Suggestions sit on the song's beats (the tooltip gives the bar number), keep a minimum distance apart, and are never shown where a cut already exists. **Few** keeps them about two bars apart and only the biggest hits; **Many** allows one per beat.

Click a **✂** to open the suggestion card:
| Button | Key | What it does |
|---|---|---|
| **Preview** | | Moves the playhead to one second before the cut so you can play into it. |
| **Accept** | **Tab** | Splits the clips at that point, the same as **Split** (Ctrl+Z undoes it in one step). |
| **Dismiss** | **Esc** | Hides this suggestion for the rest of the session. **Show dismissed** in the bar brings them back. |

Tab and Esc act only while the card is open; elsewhere Tab moves between controls as usual. A suggestion over a part with no footage cannot be accepted: the bar says *No footage at … to cut*; add footage there first.

![Suggestion card with Preview, Accept (Tab) and Dismiss (Esc)](images/music-video-assists-card.png)

## Coverage
A strip along the top of the video tracks shows each song section with the share of it that has footage (for example *Chorus 78%*). Parts of a section with no footage, or only black filler, are hatched and labelled **Needs footage**.

Sections are the named range markers of the project (the same sections as the section strip). Without them, named song markers are used as section starts; without those, the whole song is one section.

## Hits and hit effects
**Hits** in the bar shows a lane of small marks along the top of the video tracks, one at each hit of the song: a kick, a snare or any accent where the song suddenly gets louder. A taller mark is a bigger hit; the tooltip gives the time, bar and beat.

While the lane shows, a small toolbar at the bottom right of the video tracks sets what **Apply** does:
| Setting | Choices |
|---|---|
| Hits to find | **Strong only**, **Normal**, **Every hit** |
| Effect | **Zoom** (a short punch-in), **Flash** (a short flash to white), **Swell** (the picture gently swells) |
| Where | **Whole song**, or one song section |

Click a mark to switch that hit off (it shows as an outline) and again to switch it back on; **All on** switches every hit back on. **Apply (n)** puts the effect on the picture at each hit that is on, in the chosen part of the song: the clips are split at the hit and the effect plays on the join, centred on the hit, so it lands on the beat. Ctrl+Z undoes the whole Apply in one step. A hit over black filler or no footage is skipped (the bar says how many).

The effects are the ordinary **Pulse zoom**, **Fade through colour** (white) and **Breathe** transitions, shortened to fit the tempo (never longer than half a beat), so you can change or remove any of them later in the clip's **Transition** settings. They never move a clip, so the picture stays in time with the song.

![Hits lane with six hits and the hit effects toolbar](images/music-video-hits.png)

## Multicam takes
Filmed the performance more than once, or from several cameras, each time playing along to the song? **Takes** in the bar lines those videos up with the song and lets you cut between them on the beat.

1. Press **Takes**. A toolbar appears at the bottom left of the video tracks.
2. Pick each video under **Add take…** (videos with sound only, up to 9). Each take gets a numbered angle button.
3. Press **Sync**. Each take is lined up with the song by its sound. The dot on its button shows the result: filled = a clear match, outlined = unsure (play it to check), grey = not synced or no sound. The tooltip says where the take starts against the song.
4. Press **Build angles** (one undo step). On an empty video track the first take is laid down in sync with the song. Every other take that covers a clip is stacked behind it as an [alternate](../video/clip-alternates.md), in sync.
5. Move the playhead (or play) and press an angle button, or its number key **1**–**9** while the toolbar has focus. The picture cuts to that take from there, in sync. **Switch** sets where the cut lands: **On the beat**, **On the bar** or **At the frame**. Each switch is one undo step.

If a take stops before the clip does, the cut lasts until the take ends and the clip carries on as before. A take that is not rolling at the playhead can't be switched to there. To change a cut later, use the clip's **Alternates** (Alt+] / Alt+[) or switch again; **×** removes a take from the list without touching the timeline.

![Multicam takes toolbar with two synced takes after a switch to angle 2](images/music-video-takes.png)

## Ctrl K
Every helper is also in **Ctrl K** while the Music Video timeline shows. Type its name:

| Ctrl K | Does |
|---|---|
| Show song energy / Show suggested cuts / Show footage coverage / Show song hits | The bar toggles: each run switches it on or off (the bar button shows which are on) |
| Next suggested cut | Opens the next suggestion (switches Cuts on) and moves the playhead just before it |
| Accept suggested cut / Dismiss suggested cut | The open suggestion's Accept and Dismiss |
| Apply hit effects | The hits toolbar's Apply (Hits on) |
| Sync takes to the song / Build angles | The takes toolbar's buttons (Takes on) |
| Switch to angle 1 … Switch to angle 9 | The angle buttons (Takes on) |

While **Hits** or **Takes** is off, their commands show in Ctrl K as not available. When something else is missing (no suggestion open, no takes added, takes not synced) the note in the bar says why. There are no default keys: assign your own in the shortcut settings. Keys 1–9 still switch angles while the takes toolbar has focus. These commands are not available to local automation; the helpers only act when you ask.

## What is not included yet
- The helpers are view settings for this session; they are not saved with the project (hits you switched off and the takes list included). Applied hit effects, built angles and switches are ordinary edits and are saved.
- The energy curve, the hits and the take sync use the waveform level, not a full loudness or beat analysis. There is no manual nudge for a take that synced slightly off yet; songs with a very steady, repetitive beat can give an unsure match.
- Takes play at normal speed only; clips with changed speed, reverse or freeze are skipped.

## Privacy
The helpers use only the song waveform the timeline already shows and the takes' own sound outline (the same one the timeline draws). Nothing is uploaded or written to disk, protected projects included.
