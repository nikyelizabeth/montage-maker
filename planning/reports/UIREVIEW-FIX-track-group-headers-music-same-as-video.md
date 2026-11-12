# UIREVIEW-FIX-track-group-headers-music-same-as-video

Agent: claude-opus
Lane: A
Result: done
Verdict: **PASS** (no high/medium differences; manager SIGNOFF pending)

Reviewed independently. Read the Mirage 1366 shots: musicvideo all-expanded, video-collapsed, music-collapsed, subgroup-collapsed, all-collapsed; music all-expanded. No concept board (bug fix). Light shots were not re-read; the Mirage shots show the structure.

## Difference table

| Element | Expected (owner) | App | Difference | Severity |
| --- | --- | --- | --- | --- |
| Music Video: "Video · 4" vs "Music · 4" vs "Audio · 2" headers | Same height, weight, chevron, thin line | Same thin ~14px row, bold small left title, small chevron, hairline; visually identical | none | - |
| Music Video sub-groups (Audio / MIDI / Drums) | Same as Video header | Same size and weight. Visible together in the subgroup-collapsed and video-collapsed shots | none | - |
| Music (standalone) headers | Same as Video | "Music · 4", "Audio · 2", "MIDI / Instruments · 1", "Drums / Pads · 1" are the same 14px row style | none | - |
| Multi-purpose groups visible | Audio, MIDI and Drums all shown | Shown in music and musicvideo shots | none | - |
| Collapse states distinguishable | Collapsed vs expanded clear | Chevron changes (▸ / ▾) and the body disappears. Music collapsed shows only "▸ Music · 4"; Audio collapsed shows "▸ Audio · 2" with MIDI/Drums still open | Chevron is about 5px, so the cue is subtle. The body disappearing is the clearer signal | low |
| Video-collapsed / music-collapsed shots show the Video header | The collapsed Video header visible in the video-collapsed shot | Timeline is scrolled so the Video header is off-screen; the shot proves Music/Audio/MIDI/Drums but not the Video chevron state | Evidence gap only. The product behaviour is covered by the harness 36/36 | low |
| Hierarchy Music vs purpose sub-group | Optional visual nesting | Music and Audio headers have the same weight and no indent | Parent/child relation is not obvious | low |
| 1366 usability (Music Video all-expanded) | Both sections usable | Video tracks fill the panel; Music and Audio headers are squeezed into the bottom ~30px and need a scroll to reach tracks | Panel height issue, not the header fix | low |
| Duplicate controls / registry | One implementation | One `TrackGroupHeader` component. No duplicate on-screen controls seen | none | - |
| Keyboard / focus | Header toggle focusable | Not visible in static shots; the fix report says the toggles are buttons. Not verified by this review | not verified | low |

## MISSING (with reasons)

- Light-theme and other-theme shots were not re-read. The Mirage shots show identical structure. All-themes gate: the other themes are not checked here and are not covered by this task's targets (header geometry only).
- Keyboard focus ring on the headers: not shown in static shots.

## Fix task

Not needed. There are no high or medium differences, so no `3481a011a` fix task and no follow-up review. The low items (subtle chevron, parent/child hierarchy, Video-collapsed evidence shot) can go to visual polish v5.

## Checks

Read-only review; no commands run, no code changed. The test numbers are those in the FIX report (typecheck ok, trackGroupHeaders/trackGroups 10/10, harness ux-track-groups 36/36); I did not re-run them.
