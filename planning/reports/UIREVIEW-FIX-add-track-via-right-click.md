# UIREVIEW-FIX-add-track-via-right-click

Agent: Claude
Reviewer: independent (did not build this screen). No concept board (bug fix); target = owner rules in the parent task.
Evidence read (all four Read as images): `planning/reports/FIX-add-track-via-right-click/{music-tracks-no-inline-add-1366, music-after-right-click-add-1366, music-empty-hint-1366, musicvideo-tracks-no-inline-add-1366}.png`, plus parent report. I did not re-run the harness (review task; no product changes).

## Verdict: FAIL (2 medium, 3 low)

## Difference table

| Element | Expected (owner) | App | Difference | Severity |
|---|---|---|---|---|
| Music track list, in-list add controls | none between/under lanes | None in Music lanes (Audio 1-4 only). Toolbar green "+ Add track" kept | none | OK |
| Empty-project hint | "Right-click to add a track" visible | `music-empty-hint-1366.png`: empty Music lane is blank. No hint text is visible anywhere in the arrangement. The parent harness reported PASS on the hint, but the screenshot does not show it | Hint not visible to the user (clipped, wrong colour, or rendered off-screen). The only visible cue is the toolbar button and the bottom "Start your song / Add audio..." strip | **medium** |
| Right-click "Add track ▸" menu | Menu lists Audio / MIDI-Instrument / Drum-Pads / Bus / Return | **No shot of the open context menu or submenu exists.** Labels, order, 1366 placement, keyboard/focus cannot be verified | MISSING evidence for the main feature of this fix | **medium** |
| Insert position | new track directly below the right-clicked track | `music-after-right-click-add-1366`: "Audio 5" sits directly below Audio 1, mixer order matches | none | OK |
| Music Video: in-list add controls | no in-list Add audio / add-track buttons | Video group still shows a text row "+ Add track" under B-roll 2 and a "+" in the "Video · 4" group header. Music lane is mostly cut off at 1366 so its list was not actually shown | Remaining in-list add affordance contradicts the rule ("no add-track buttons in the list"). If video tracks are deliberately exempt, that decision is not recorded; either way the shot does not prove the Music lanes are clean | **medium → listed as one fix** |
| Discoverability of right-click | next step obvious | Only the empty-state hint (invisible, see above) tells a user right-click exists. With 4 tracks nothing hints at it; the toolbar "+ Add track" covers the need | Acceptable once the toolbar button stays | low |
| Duplicate access points | one command = one registry implementation | Mixer panel still has "Add group" / "Add return" buttons, the toolbar "+ Add track", and the right-click menu add Bus/Return | Several access points to one command is allowed; not verified that the right-click menu uses the registry entries rather than its own handlers | low |
| Empty song "Add audio..." strip | import stays available | Present at bottom of both Music shots, even when tracks exist (`music-tracks-no-inline-add-1366`) | Strip says "Start your song" while the song already has 4 tracks. Wording issue only (not the owner's complaint) | low |
| Menu row / naming / honesty | menu row present; "Music Video" name; no fake UI | Menu row File Edit View Media AI Tools Window Help present; "Music Video" used; no mock controls | none | OK |
| Keyboard / focus | menu reachable by keyboard, Esc closes | Not shown, not tested in evidence (only code claim: Esc / outside / 8 s idle) | MISSING evidence | low |

## MISSING (with reason)
- Open Add track ▸ menu shot: the parent harness never screenshotted it.
- Music Video music-lane shot with its list visible: shot cropped at the timeline bottom.
- Empty hint visible in a theme: only Mirage shot; hint absent even there. Other themes not checked (all-themes gate applies when the hint is fixed).

## Follow-up
One fix task: `planning/queue-b/3481a12b21a-FIX-UIREVIEW-FIX-add-track-via-right-click.md`. A new review `3481a12b21b-UIREVIEW-FIX-UIREVIEW-FIX-add-track-via-right-click` must follow it (review-loop cap: this is the one allowed fix round, so further differences go to queue-hold).

Result: done (review complete, verdict FAIL). Manager SIGNOFF pending.
